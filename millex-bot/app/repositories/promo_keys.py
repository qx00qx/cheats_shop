from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
import json
import re

from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Key


@dataclass
class KeyStats:
    total: int
    free: int
    used: int


async def add_key(
    session: AsyncSession,
    *,
    item_alias: str,
    tariff_label: str,
    key_value: str,
    added_by_tg_id: int | None = None,
    item_id: int | None = None,
) -> Key:
    item_alias = item_alias.strip()
    tariff_label = tariff_label.strip()
    key_value = key_value.strip()
    tariffs = await list_item_tariffs(session, item_alias)
    if not tariffs:
        raise ValueError("ITEM_OR_TARIFF_NOT_FOUND")
    if tariff_label not in tariffs:
        raise ValueError("TARIFF_NOT_FOUND")

    exists = await session.scalar(
        select(Key).where(Key.key_value == key_value)
    )
    if exists:
        raise ValueError("DUPLICATE_KEY")

    obj = Key(
        item_alias=item_alias,
        item_id=item_id,
        tariff_label=tariff_label,
        key_value=key_value,
        status="free",
        added_by_tg_id=added_by_tg_id,
    )
    session.add(obj)
    await session.commit()
    await session.refresh(obj)
    return obj


async def add_promo_key(
    session: AsyncSession,
    *,
    item_alias: str,
    tariff_label: str,
    key_value: str,
    added_by_tg_id: int | None = None,
    item_id: int | None = None,
) -> Key:
    return await add_key(
        session,
        item_alias=item_alias,
        tariff_label=tariff_label,
        key_value=key_value,
        added_by_tg_id=added_by_tg_id,
        item_id=item_id,
    )


async def list_item_tariffs(
    session: AsyncSession,
    item_alias: str,
) -> list[str]:
    row = (
        await session.execute(
            text(
                "SELECT tabs, prices FROM items "
                "WHERE alias = :item_alias LIMIT 1"
            ),
            {"item_alias": item_alias.strip()},
        )
    ).first()
    if row is None:
        return []

    def as_list(value):
        if isinstance(value, list):
            return value
        if not value:
            return []
        try:
            parsed = json.loads(value)
        except (TypeError, json.JSONDecodeError):
            return []
        return parsed if isinstance(parsed, list) else []

    tabs = as_list(row.tabs)
    prices = as_list(row.prices)
    tariffs = []
    for index, raw_price in enumerate(prices):
        match = re.search(
            r"\d+(?:[.,]\d+)?",
            str(raw_price).split(";", 1)[0].split("|", 1)[0].strip(),
        )
        if not match:
            continue
        try:
            if Decimal(match.group().replace(",", ".")) <= 0:
                continue
        except InvalidOperation:
            continue

        title = str(tabs[index]).strip() if index < len(tabs) else ""
        tariffs.append(title or f"Тариф {index + 1}")

    return list(dict.fromkeys(tariffs))


async def get_keys_stats(session: AsyncSession) -> KeyStats:
    total = await session.scalar(select(func.count(Key.id))) or 0
    free = await session.scalar(
        select(func.count(Key.id)).where(Key.status == "free")
    ) or 0
    used = await session.scalar(
        select(func.count(Key.id)).where(Key.status == "used")
    ) or 0

    return KeyStats(total=total, free=free, used=used)


async def list_recent_keys(
    session: AsyncSession,
    *,
    limit: int = 10,
) -> list[Key]:
    result = await session.execute(
        select(Key).order_by(Key.id.desc()).limit(limit)
    )
    return list(result.scalars().all())

async def get_free_key_by_alias(
    session: AsyncSession,
    item_alias: str,
    tariff_label: str,
):
    if not tariff_label or not tariff_label.strip():
        return None
    stmt = (
        select(Key)
        .where(
            Key.item_alias == item_alias,
            Key.tariff_label == tariff_label.strip(),
            Key.status == "free"
        )
        .order_by(Key.id.asc())
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    res = await session.execute(stmt)
    return res.scalar_one_or_none()


async def reserve_free_key(
    session: AsyncSession,
    *,
    item_alias: str,
    tariff_label: str,
    used_by_tg_id: int | None = None,
) -> Key | None:
    if not tariff_label or not tariff_label.strip():
        return None

    async with session.begin():
        result = await session.execute(
            select(Key)
            .where(
                Key.item_alias == item_alias,
                Key.tariff_label == tariff_label.strip(),
                Key.status == "free",
            )
            .order_by(Key.id.asc())
            .with_for_update(skip_locked=True)
            .limit(1)
        )

        key = result.scalars().first()
        if key is None:
            return None

        key.status = "used"
        key.used_by_tg_id = used_by_tg_id
        key.used_at = datetime.now(timezone.utc)

    return key

    