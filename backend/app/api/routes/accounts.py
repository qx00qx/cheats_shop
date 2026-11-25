import base64
import binascii
import hashlib
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import PurePosixPath
from typing import Any
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database import get_db
from app.models import BalanceAudit, BotOrder, User
from app.services.nfa import NfaConfigurationError, nfa
from app.services.user_discount import (
    effective_user_discount_percent,
    record_successful_purchase,
)
from app.services.referrals import award_referral_commission
from app.services.cheat_promotion import (
    discounted_cheat_price,
    effective_cheat_discount_percent,
    get_promotion_start,
    promotion_window,
    CHEAT_PROMOTION_DISCOUNT_PERCENT,
    is_cheat_promotion_active,
)

router = APIRouter(prefix="/api/accounts", tags=["accounts"])


def _account_metadata(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str):
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            return {}
        return parsed if isinstance(parsed, dict) else {}
    return {}


def _game_for_account(account_type: str, metadata: dict[str, Any]) -> tuple[str, str]:
    game = str(
        metadata.get("game")
        or metadata.get("game_name")
        or metadata.get("category")
        or ""
    ).strip()
    if game:
        normalized_game = game.lower().replace(" ", "-")
        normalized_game = normalized_game.replace("_", "-")
        return normalized_game, game

    prefix_map = {
        "battlefield_6": ("battlefield-6", "Battlefield 6"),
        "battlefield6": ("battlefield-6", "Battlefield 6"),
        "bf6": ("battlefield-6", "Battlefield 6"),
        "escape_from_tarkov": ("escape-from-tarkov", "Escape from Tarkov"),
        "eft": ("escape-from-tarkov", "Escape from Tarkov"),
        "gta5": ("gta5", "GTA 5"),
        "gta_5": ("gta5", "GTA 5"),
        "cs2": ("cs2", "CS2"),
        "cs_2": ("cs2", "CS2"),
        "counter_strike_2": ("cs2", "CS2"),
        "dayz": ("dayz", "DayZ"),
        "rust": ("rust", "Rust"),
        "valorant": ("valorant", "Valorant"),
        "val": ("valorant", "Valorant"),
    }
    normalized_type = account_type.lower()
    for prefix, result in prefix_map.items():
        if normalized_type == prefix or normalized_type.startswith(f"{prefix}_"):
            return result
    return "", ""


def _stock_count(metadata: dict[str, Any]) -> int:
    try:
        return max(0, int(metadata.get("stock", 0)))
    except (TypeError, ValueError):
        return 0


def _provider_stock_count(value: Any) -> int:
    if isinstance(value, dict):
        value = value.get("stock", value.get("count", value.get("available", 0)))
    try:
        return max(0, int(value))
    except (TypeError, ValueError):
        return 0


def _provider_stock_title(account_type: str, value: Any) -> str:
    if isinstance(value, dict):
        for key in ("title", "name", "label"):
            title = str(value.get(key) or "").strip()
            if title:
                return title
    _, game_name = _game_for_account(account_type, {})
    return f"{game_name} — Аккаунт" if game_name else account_type


def _provider_stock_price(value: Any) -> float:
    if not isinstance(value, dict):
        return 0
    for key in ("price", "price_rub", "amount"):
        try:
            return max(0, float(value[key]))
        except (KeyError, TypeError, ValueError):
            continue
    return 0


def _dynamic_account_id(account_type: str) -> int:
    digest = hashlib.sha256(account_type.encode("utf-8")).digest()
    return 1_000_000_000 + int.from_bytes(digest[:4], "big") % 1_000_000_000


def _catalog_item(row: Any) -> dict[str, Any]:
    metadata = _account_metadata(row["meta_data"])
    game_key, game_name = _game_for_account(str(row["type"] or ""), metadata)
    stock = _stock_count(metadata)
    return {
        "id": int(row["id"]),
        "title": str(row["title"] or row["type"] or "Аккаунт"),
        "type": str(row["type"] or ""),
        "price": float(row["price"] or 0),
        "stock": stock,
        "in_stock": stock > 0,
        "game_key": game_key,
        "game_name": game_name,
    }


def _account_promotion_fields(db: Session) -> dict[str, Any]:
    starts_at = get_promotion_start(db)
    _, ends_at = promotion_window(starts_at)
    return {
        "promo_discount_percent": (
            CHEAT_PROMOTION_DISCOUNT_PERCENT
            if is_cheat_promotion_active(starts_at)
            else 0
        ),
        "promo_expires_at": ends_at.isoformat(),
    }


@router.get("/purchases/{order_id}/download")
def download_account_purchase(
    order_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    order = (
        db.query(BotOrder)
        .filter(
            BotOrder.external_order_id == order_id,
            BotOrder.site_user_id == user.id,
            BotOrder.delivery_file.is_not(None),
            BotOrder.status == "completed",
        )
        .first()
    )
    if order is None or not order.delivery_file:
        raise HTTPException(404, "Файл заказа не найден")

    filename = PurePosixPath(
        str(order.delivery_filename or "steam-account.exe").replace("\\", "/")
    ).name
    if not filename.lower().endswith(".exe"):
        filename = "steam-account.exe"
    return Response(
        content=order.delivery_file,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(filename)}",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("")
async def get_accounts(
    game: str | None = Query(default=None),
    q: str | None = Query(default=None),
    sort: str = Query(default="default"),
    db: Session = Depends(get_db),
):
    rows = db.execute(text("""
        SELECT
            id,
            name AS title,
            alias AS type,
            price,
            meta_data
        FROM accounts
        WHERE COALESCE(vis, 1) = 1
    """)).mappings().all()
    promotion_fields = _account_promotion_fields(db)
    try:
        live_stock = await nfa.get_stock()
    except NfaConfigurationError as exc:
        if not rows:
            raise HTTPException(503, str(exc)) from exc
        live_stock = {}
    except RuntimeError as exc:
        if not rows:
            raise HTTPException(502, str(exc)) from exc
        live_stock = {}

    db_by_type = {
        str(row["type"] or "").strip(): dict(row)
        for row in rows
        if str(row["type"] or "").strip()
    }
    accounts = []
    for account_type, stock_value in live_stock.items():
        account_type = str(account_type).strip()
        if not account_type:
            continue
        row = db_by_type.get(account_type)
        if row is None:
            row = {
                "id": _dynamic_account_id(account_type),
                "title": _provider_stock_title(account_type, stock_value),
                "type": account_type,
                "price": _provider_stock_price(stock_value),
                "meta_data": json.dumps({}, ensure_ascii=False),
            }
        metadata = _account_metadata(row["meta_data"])
        metadata["stock"] = _provider_stock_count(stock_value)
        if isinstance(stock_value, dict):
            for key in ("game", "game_name", "category"):
                value = stock_value.get(key)
                if value is not None and str(value).strip():
                    metadata[key] = str(value).strip()
        row_dict = dict(row)
        row_dict["meta_data"] = json.dumps(metadata, ensure_ascii=False)
        accounts.append({**_catalog_item(row_dict), **promotion_fields})

    for row in rows:
        account_type = str(row["type"] or "").strip()
        if account_type in live_stock:
            continue
        metadata = _account_metadata(row["meta_data"])
        metadata["stock"] = 0
        row_dict = dict(row)
        row_dict["meta_data"] = json.dumps(metadata, ensure_ascii=False)
        accounts.append({**_catalog_item(row_dict), **promotion_fields})

    if game:
        game_filter = game.strip().lower()
        accounts = [
            account for account in accounts
            if game_filter in {
                account["game_key"].lower(),
                account["game_name"].lower(),
                account["type"].lower(),
            }
            or account["game_name"].lower().startswith(game_filter)
        ]
    if q:
        query = q.strip().lower()
        accounts = [
            account for account in accounts
            if query in account["title"].lower()
            or query in account["type"].lower()
            or query in account["game_name"].lower()
        ]

    if sort == "price_asc":
        accounts.sort(key=lambda account: (account["price"], -account["id"]))
    elif sort == "price_desc":
        accounts.sort(key=lambda account: (-account["price"], -account["id"]))
    elif sort == "stock":
        accounts.sort(key=lambda account: (-account["stock"], -account["price"]))
    else:
        accounts.sort(key=lambda account: (not account["in_stock"], account["title"].lower()))
    return accounts


@router.post("/{account_id}/purchase")
async def purchase_account(
    account_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    account_row = db.execute(text("""
        SELECT id, name, alias, price, meta_data
        FROM accounts
        WHERE id = :account_id AND COALESCE(vis, 1) = 1
        FOR UPDATE
    """), {"account_id": account_id}).mappings().first()
    if not account_row:
        try:
            live_stock = await nfa.get_stock()
        except (NfaConfigurationError, RuntimeError):
            live_stock = {}
        account_type = next(
            (
                str(type_name).strip()
                for type_name in live_stock
                if _dynamic_account_id(str(type_name).strip()) == account_id
            ),
            None,
        )
        if account_type is None:
            raise HTTPException(404, "Аккаунт не найден")
        stock_value = live_stock[account_type]
        account_row = {
            "id": account_id,
            "name": _provider_stock_title(account_type, stock_value),
            "alias": account_type,
            "price": _provider_stock_price(stock_value),
            "meta_data": json.dumps({
                "stock": _provider_stock_count(stock_value),
            }, ensure_ascii=False),
        }

    metadata = _account_metadata(account_row["meta_data"])
    if _stock_count(metadata) <= 0:
        raise HTTPException(409, "Аккаунт закончился")

    account_type = str(account_row["alias"] or "").strip()
    if not account_type:
        raise HTTPException(409, "Для аккаунта не задан тип выдачи")

    try:
        live_stock = await nfa.get_stock()
        live_count = _provider_stock_count(live_stock.get(account_type))
        if live_count <= 0:
            raise HTTPException(409, "Аккаунт закончился")
    except HTTPException:
        raise
    except (NfaConfigurationError, RuntimeError):
        pass

    locked_user = (
        db.query(User)
        .filter(User.id == user.id)
        .with_for_update()
        .first()
    )
    if not locked_user:
        raise HTTPException(401, "Пользователь не найден")

    discount_percent = effective_user_discount_percent(
        locked_user,
        effective_cheat_discount_percent(
            locked_user.discount_percent,
            starts_at=get_promotion_start(db),
        ),
    )
    price = discounted_cheat_price(
        Decimal(str(account_row["price"] or 0)),
        discount_percent,
    )
    old_balance = Decimal(str(locked_user.balance or 0))
    if price <= 0:
        raise HTTPException(409, "Некорректная цена аккаунта")
    if old_balance < price:
        raise HTTPException(400, "Недостаточно средств на балансе")

    try:
        delivery = await nfa.activate_direct(account_type)
    except NfaConfigurationError as exc:
        raise HTTPException(503, str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(502, str(exc)) from exc
    if delivery.get("status") != "success":
        raise HTTPException(
            502,
            str(delivery.get("message") or "Поставщик не смог выдать аккаунт"),
        )

    encoded_exe = delivery.get("exe_base64")
    if not isinstance(encoded_exe, str) or not encoded_exe:
        raise HTTPException(502, "Поставщик не вернул файл аккаунта")
    if len(encoded_exe) > 35 * 1024 * 1024:
        raise HTTPException(502, "Размер файла аккаунта недопустим")
    try:
        exe_file = base64.b64decode(encoded_exe, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise HTTPException(502, "Поставщик вернул некорректный файл аккаунта") from exc
    if not exe_file or len(exe_file) > 25 * 1024 * 1024:
        raise HTTPException(502, "Размер файла аккаунта недопустим")
    supplied_filename = delivery.get("exe_filename")
    filename = PurePosixPath(
        str(supplied_filename or "steam-account.exe").replace("\\", "/")
    ).name
    if not filename.lower().endswith(".exe"):
        filename = "steam-account.exe"

    order_id = int(db.execute(text(
        "SELECT nextval(pg_get_serial_sequence('bot_orders', 'id'))"
    )).scalar_one())
    new_balance = old_balance - price
    cashback = (price * Decimal("0.05")).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )
    balance_after_payment = new_balance + cashback
    locked_user.balance = str(balance_after_payment)
    record_successful_purchase(locked_user, price)

    db.add(BalanceAudit.for_balance_change(
        user_id=locked_user.id,
        old_balance=old_balance,
        new_balance=new_balance,
        ctx=f"ACCOUNT_ORDER #{order_id} balance",
    ))
    if cashback:
        db.add(BalanceAudit.for_balance_change(
            user_id=locked_user.id,
            old_balance=new_balance,
            new_balance=balance_after_payment,
            ctx=f"ACCOUNT_ORDER #{order_id}:CASHBACK",
        ))

    bot_order = BotOrder(
        id=order_id,
        external_order_id=order_id,
        item_alias=account_type,
        payment="Баланс",
        game=str(metadata.get("game") or "") or None,
        product=str(account_row["name"] or account_type),
        period="Аккаунт",
        amount=price,
        email=locked_user.email,
        site_user_id=locked_user.id,
        status="completed",
        key_value="Файл аккаунта доступен для скачивания в истории покупок",
        delivery_file=exe_file,
        delivery_filename=filename,
    )
    db.add(bot_order)
    award_referral_commission(
        db,
        buyer=locked_user,
        sale_amount=price,
        source_type="bot_order",
        source_id=order_id,
    )
    metadata["stock"] = max(0, _stock_count(metadata) - 1)
    db.execute(
        text("UPDATE accounts SET meta_data = :metadata WHERE id = :account_id"),
        {
            "metadata": json.dumps(metadata, ensure_ascii=False),
            "account_id": account_id,
        },
    )
    db.commit()
    return {
        "order_id": order_id,
        "amount": float(price),
        "delivery": None,
        "message": "Файл сохранён в заказе и доступен для скачивания из истории покупок",
        "status": "completed",
    }
