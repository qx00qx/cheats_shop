from datetime import datetime, timezone

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Key, Order


async def _has_instruction_link(session: AsyncSession, item_alias: str) -> bool:
    instruction_link = await session.scalar(
        text("""
            SELECT NULLIF(BTRIM(instruction_link), '')
            FROM items
            WHERE alias = :item_alias
            LIMIT 1
        """),
        {"item_alias": item_alias},
    )
    return bool(instruction_link)


async def get_order_by_id(session: AsyncSession, order_id: int) -> Order | None:
    return await session.get(Order, order_id)


async def list_pending_order_notifications(
    session: AsyncSession,
    *,
    limit: int = 25,
) -> list[Order]:
    result = await session.execute(
        select(Order)
        .where(Order.status == "new", Order.notification_sent_at.is_(None))
        .order_by(Order.id)
        .limit(limit)
    )
    return list(result.scalars().all())


async def mark_order_notification_sent(session: AsyncSession, order_id: int) -> None:
    order = await session.get(Order, order_id)
    if order:
        order.notification_sent_at = datetime.now(timezone.utc)
        await session.commit()


async def list_pending_instruction_notifications(
    session: AsyncSession,
    *,
    limit: int = 25,
) -> list[dict]:
    bot_orders = await session.execute(
        text("""
            SELECT 'catalog' AS source, bot_orders.id, bot_orders.external_order_id,
                   bot_orders.item_alias, bot_orders.product
            FROM bot_orders
            LEFT JOIN items ON items.alias = bot_orders.item_alias
            WHERE bot_orders.status IN ('awaiting_instruction', 'completed')
              AND bot_orders.key_value IS NOT NULL
              AND bot_orders.instruction_notification_sent_at IS NULL
              AND NULLIF(BTRIM(items.instruction_link), '') IS NULL
            ORDER BY bot_orders.id
            LIMIT :limit
        """),
        {"limit": limit},
    )
    store_orders = await session.execute(
        text("""
            SELECT 'store' AS source, o.id, o.id AS external_order_id,
                   string_agg(DISTINCT p.slug, ', ' ORDER BY p.slug) AS item_alias,
                   string_agg(DISTINCT p.title, ', ' ORDER BY p.title) AS product
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            JOIN products p ON p.id = oi.product_id
            WHERE o.status IN ('awaiting_instruction', 'completed')
              AND o.key_value IS NOT NULL
              AND o.instruction_notification_sent_at IS NULL
              AND EXISTS (
                  SELECT 1
                  FROM order_items missing_oi
                  JOIN products missing_p ON missing_p.id = missing_oi.product_id
                  LEFT JOIN items missing_i ON missing_i.alias = missing_p.slug
                  WHERE missing_oi.order_id = o.id
                    AND NULLIF(BTRIM(missing_i.instruction_link), '') IS NULL
              )
              AND NOT EXISTS (
                  SELECT 1 FROM bot_orders b
                  WHERE b.source_order_id = o.id
                    AND b.status = 'awaiting_instruction'
              )
            GROUP BY o.id
            ORDER BY o.id
            LIMIT :limit
        """),
        {"limit": limit},
    )
    return [dict(row) for row in bot_orders.mappings()] + [
        dict(row) for row in store_orders.mappings()
    ]


async def mark_instruction_notification_sent(
    session: AsyncSession,
    *,
    source: str,
    order_id: int,
) -> None:
    if source == "catalog":
        await session.execute(
            text("""
                UPDATE bot_orders
                SET instruction_notification_sent_at = now()
                WHERE id = :id
                  AND instruction_notification_sent_at IS NULL
            """),
            {"id": order_id},
        )
    elif source == "store":
        await session.execute(
            text("""
                UPDATE orders
                SET instruction_notification_sent_at = now()
                WHERE id = :id
                  AND instruction_notification_sent_at IS NULL
            """),
            {"id": order_id},
        )
    else:
        raise ValueError(f"Unknown instruction notification source: {source}")
    await session.commit()


async def get_missing_instruction_aliases(
    session: AsyncSession,
    *,
    source: str,
    order_id: int,
) -> list[str]:
    if source == "catalog":
        result = await session.execute(
            text("""
                SELECT bot_orders.item_alias
                FROM bot_orders
                LEFT JOIN items ON items.alias = bot_orders.item_alias
                WHERE bot_orders.id = :id
                  AND bot_orders.status IN ('awaiting_instruction', 'completed')
                  AND bot_orders.key_value IS NOT NULL
                  AND NULLIF(BTRIM(items.instruction_link), '') IS NULL
            """),
            {"id": order_id},
        )
    elif source == "store":
        result = await session.execute(
            text("""
                SELECT DISTINCT p.slug
                FROM orders o
                JOIN order_items oi ON oi.order_id = o.id
                JOIN products p ON p.id = oi.product_id
                LEFT JOIN items ON items.alias = p.slug
                WHERE o.id = :id
                  AND o.status IN ('awaiting_instruction', 'completed')
                  AND o.key_value IS NOT NULL
                  AND NULLIF(BTRIM(items.instruction_link), '') IS NULL
                ORDER BY p.slug
            """),
            {"id": order_id},
        )
    else:
        raise ValueError(f"Unknown instruction notification source: {source}")

    return [alias for alias in result.scalars().all() if alias]


async def save_instruction_link_and_release_orders(
    session: AsyncSession,
    *,
    item_alias: str,
    instruction_link: str,
) -> None:
    updated_alias = await session.scalar(
        text("""
            UPDATE items
            SET instruction_link = :instruction_link
            WHERE alias = :item_alias
            RETURNING alias
        """),
        {"item_alias": item_alias, "instruction_link": instruction_link},
    )
    if updated_alias is None:
        raise ValueError("ITEM_NOT_FOUND")

    await session.execute(
        text("""
            UPDATE bot_orders
            SET status = 'completed',
                updated_at = now()
            WHERE item_alias = :item_alias
              AND status = 'awaiting_instruction'
              AND key_value IS NOT NULL
        """),
        {"item_alias": item_alias},
    )
    await session.execute(
        text("""
            UPDATE orders o
            SET status = 'completed',
                completed_at = now(),
                key_id = (
                    SELECT oi.key_id
                    FROM order_items oi
                    WHERE oi.order_id = o.id
                      AND oi.key_id IS NOT NULL
                    ORDER BY oi.id
                    LIMIT 1
                ),
                key_value = (
                    SELECT string_agg(oi.key_value, E'\\n\\n' ORDER BY oi.id)
                    FROM order_items oi
                    WHERE oi.order_id = o.id
                      AND oi.key_value IS NOT NULL
                )
            WHERE o.status = 'awaiting_instruction'
              AND o.key_value IS NOT NULL
              AND NOT EXISTS (
                  SELECT 1
                  FROM order_items oi
                  JOIN products p ON p.id = oi.product_id
                  LEFT JOIN items i ON i.alias = p.slug
                  WHERE oi.order_id = o.id
                    AND (
                        oi.delivered_qty < oi.qty
                        OR NULLIF(BTRIM(i.instruction_link), '') IS NULL
                    )
              )
        """)
    )
    await session.commit()


async def list_pending_guest_payment_notifications(
    session: AsyncSession,
    *,
    limit: int = 25,
) -> list[dict]:
    result = await session.execute(
        text("""
            SELECT id, external_order_id, payment, game, product, period,
                   amount, email, platega_tx_id
            FROM bot_orders
            WHERE status = 'pending_payment'
              AND site_user_id IS NULL
              AND platega_tx_id IS NOT NULL
              AND guest_payment_notification_sent_at IS NULL
            ORDER BY id
            LIMIT :limit
            FOR UPDATE SKIP LOCKED
        """),
        {"limit": limit},
    )
    return [dict(row) for row in result.mappings()]


async def mark_guest_payment_notification_sent(
    session: AsyncSession,
    order_id: int,
) -> None:
    await session.execute(
        text("""
            UPDATE bot_orders
            SET guest_payment_notification_sent_at = now()
            WHERE id = :id AND guest_payment_notification_sent_at IS NULL
        """),
        {"id": order_id},
    )
    await session.commit()


async def list_pending_topup_notifications(
    session: AsyncSession,
    *,
    limit: int = 25,
) -> list[dict]:
    result = await session.execute(
        text("""
            SELECT b.id, b.transaction_id, b.user_id,
                   b.amount, b.currency, u.email
            FROM balance_topups AS b
            LEFT JOIN users AS u ON u.id = b.user_id
            WHERE b.status = 'confirmed'
              AND b.notification_sent_at IS NULL
            ORDER BY b.id
            LIMIT :limit
            FOR UPDATE OF b SKIP LOCKED
        """),
        {"limit": limit},
    )
    return [dict(row) for row in result.mappings()]


async def list_pending_topup_request_notifications(
    session: AsyncSession,
    *,
    limit: int = 25,
) -> list[dict]:
    result = await session.execute(
        text("""
            SELECT b.id, b.user_id, b.amount, b.currency, u.email, u.username
            FROM balance_topups AS b
            JOIN users AS u ON u.id = b.user_id
            WHERE b.request_notification_sent_at IS NULL
            ORDER BY b.id
            LIMIT :limit
            FOR UPDATE OF b SKIP LOCKED
        """),
        {"limit": limit},
    )
    return [dict(row) for row in result.mappings()]


async def mark_topup_request_notification_sent(
    session: AsyncSession,
    topup_id: int,
) -> None:
    await session.execute(
        text("""
            UPDATE balance_topups
            SET request_notification_sent_at = now()
            WHERE id = :id AND request_notification_sent_at IS NULL
        """),
        {"id": topup_id},
    )
    await session.commit()


async def mark_topup_notification_sent(
    session: AsyncSession,
    topup_id: int,
) -> None:
    await session.execute(
        text("""
            UPDATE balance_topups
            SET notification_sent_at = now()
            WHERE id = :id AND notification_sent_at IS NULL
        """),
        {"id": topup_id},
    )
    await session.commit()


async def _sync_site_order_key(
    session: AsyncSession,
    *,
    order: Order,
) -> None:
    if order.source_order_id and order.source_order_item_id:
        await session.execute(
            text("""
                UPDATE order_items
                SET key_id = COALESCE(key_id, :key_id),
                    key_value = concat_ws(E'\\n', NULLIF(key_value, ''), :key_value),
                    delivered_qty = delivered_qty + 1
                WHERE id = :item_id AND order_id = :order_id
            """),
            {
                "key_id": order.key_id,
                "key_value": order.key_value,
                "item_id": order.source_order_item_id,
                "order_id": order.source_order_id,
            },
        )
        incomplete_items = await session.scalar(
            text("""
                SELECT count(*)
                FROM order_items
                WHERE order_id = :order_id AND delivered_qty < qty
            """),
            {"order_id": order.source_order_id},
        )
        if incomplete_items == 0:
            missing_instruction = await session.scalar(
                text("""
                    SELECT EXISTS (
                        SELECT 1
                        FROM order_items oi
                        JOIN products p ON p.id = oi.product_id
                        LEFT JOIN items i ON i.alias = p.slug
                        WHERE oi.order_id = :order_id
                          AND NULLIF(BTRIM(i.instruction_link), '') IS NULL
                    )
                """),
                {"order_id": order.source_order_id},
            )
            await session.execute(
                text("""
                    UPDATE orders
                    SET status = :status,
                        key_id = (
                            SELECT key_id FROM order_items
                            WHERE order_id = :order_id AND key_id IS NOT NULL
                            ORDER BY id LIMIT 1
                        ),
                        key_value = (
                            SELECT string_agg(key_value, E'\\n\\n' ORDER BY id)
                            FROM order_items
                            WHERE order_id = :order_id
                        ),
                        completed_at = now()
                    WHERE id = :order_id
                """),
                {
                    "order_id": order.source_order_id,
                    "status": "awaiting_instruction" if missing_instruction else "completed",
                },
            )


async def attach_manual_key_to_order(
    session: AsyncSession,
    *,
    order_id: int,
    key_value: str,
    added_by_tg_id: int | None = None,
) -> Order:
    order = await session.scalar(
        select(Order).where(Order.id == order_id).with_for_update()
    )
    if not order:
        raise ValueError("ORDER_NOT_FOUND")
    if order.status != "new":
        raise ValueError("ORDER_ALREADY_PROCESSED")

    order.key_value = key_value.strip()
    order.status = (
        "completed"
        if await _has_instruction_link(session, order.item_alias)
        else "awaiting_instruction"
    )
    order.updated_at = datetime.now(timezone.utc)
    await _sync_site_order_key(session, order=order)
    await session.commit()
    return order


async def assign_key_to_order(
    session: AsyncSession,
    *,
    order_id: int,
    key_id: int,
) -> Order:
    order = await session.scalar(
        select(Order).where(Order.id == order_id).with_for_update()
    )
    key = await session.scalar(
        select(Key).where(Key.id == key_id).with_for_update()
    )
    if not order or not key:
        raise ValueError("ORDER_OR_KEY_NOT_FOUND")
    if order.status != "new" or key.status != "free":
        raise ValueError("ORDER_OR_KEY_ALREADY_PROCESSED")
    if (
        not order.period
        or order.item_alias != key.item_alias
        or order.period != key.tariff_label
    ):
        raise ValueError("KEY_ITEM_MISMATCH")

    now = datetime.now(timezone.utc)
    key.status = "used"
    key.used_at = now
    order.key_id = key.id
    order.key_value = key.key_value
    order.status = (
        "completed"
        if await _has_instruction_link(session, order.item_alias)
        else "awaiting_instruction"
    )
    order.updated_at = now

    await _sync_site_order_key(session, order=order)
    await session.commit()
    return order


async def set_order_status(
    session: AsyncSession,
    order_id: int,
    status: str,
) -> None:
    order = await session.get(Order, order_id)
    if not order:
        raise ValueError("ORDER_NOT_FOUND")
    order.status = status
    order.updated_at = datetime.now(timezone.utc)
    await session.commit()