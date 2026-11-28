import logging
import re
from html import escape
from urllib.parse import urlsplit

from aiogram import Router, F
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message, ReplyParameters

from app.db import SessionMaker
from app.callbacks.instruction import InstructionCb
from app.callbacks.order import OrderCb
from app.config import settings
from app.states.order import OrderSG
from app.repositories.orders import (
    attach_manual_key_to_order,
    get_missing_instruction_aliases,
    get_order_by_id,
    assign_key_to_order,
    save_instruction_link_and_release_orders,
    set_order_status,
)
from app.repositories.promo_keys import get_free_key_by_alias

router = Router()
logger = logging.getLogger(__name__)

INSTRUCTION_HOSTS = {
    "millex.market",
    "www.millex.market",
    "millex.xyz",
    "www.millex.xyz",
}


def normalize_instruction_link(value: str) -> str:
    candidate = value.strip()
    if not candidate or len(candidate) > 1000:
        raise ValueError("Укажи ссылку на статью блога MILLEX.")

    if candidate.startswith("/") and not candidate.startswith("//"):
        parsed = urlsplit(candidate)
    elif candidate.startswith(("http://", "https://")):
        parsed = urlsplit(candidate)
        if parsed.hostname not in INSTRUCTION_HOSTS:
            raise ValueError("Ссылка должна вести на сайт MILLEX.")
    else:
        parsed = urlsplit(f"/{candidate.lstrip('/')}")

    match = re.fullmatch(r"/blogs?/([a-zA-Z0-9_-]+)/?", parsed.path)
    if not match or parsed.query or parsed.fragment:
        raise ValueError("Формат ссылки: https://millex.market/blog/alias")
    return f"/blog/{match.group(1)}"


@router.callback_query(InstructionCb.filter())
async def on_instruction_link_request(
    callback: CallbackQuery,
    callback_data: InstructionCb,
    state: FSMContext,
):
    if callback.from_user.id not in settings.admin_id_set:
        await callback.answer("Доступ только для администраторов.", show_alert=True)
        return
    if not isinstance(callback.message, Message):
        await callback.answer("Сообщение недоступно.", show_alert=True)
        return

    try:
        async with SessionMaker() as session:
            aliases = await get_missing_instruction_aliases(
                session,
                source=callback_data.source,
                order_id=callback_data.order_id,
            )
    except Exception:
        logger.exception(
            "Failed to get missing instruction aliases: source=%s order_id=%s",
            callback_data.source,
            callback_data.order_id,
        )
        await callback.answer("Не удалось загрузить заказ.", show_alert=True)
        return

    if not aliases:
        await callback.answer(
            "У этого заказа больше нет товаров без инструкции.",
            show_alert=True,
        )
        return

    await state.update_data(
        instruction_source=callback_data.source,
        instruction_order_id=callback_data.order_id,
        instruction_aliases=aliases,
    )
    await state.set_state(OrderSG.wait_instruction_link)

    if len(aliases) == 1:
        prompt = (
            f"Отправь ссылку на статью блога для товара "
            f"<code>{escape(aliases[0])}</code> ответом на это сообщение."
        )
    else:
        alias_list = "\n".join(
            f"• <code>{escape(alias)}</code>" for alias in aliases
        )
        prompt = (
            "В заказе несколько товаров без инструкции:\n"
            f"{alias_list}\n\n"
            "Отправь ответом одну строку в формате:\n"
            "<code>alias | https://millex.market/blog/alias</code>"
        )

    await callback.message.answer(
        prompt,
        reply_parameters=ReplyParameters(message_id=callback.message.message_id),
        parse_mode="HTML",
    )
    await callback.answer()


@router.message(OrderSG.wait_instruction_link)
async def on_instruction_link_input(message: Message, state: FSMContext):
    if message.from_user.id not in settings.admin_id_set:
        await state.clear()
        await message.answer("Доступ только для администраторов.")
        return

    data = await state.get_data()
    aliases = data.get("instruction_aliases", [])
    value = (message.text or "").strip()
    if not value:
        await message.answer("Отправь ссылку обычным текстовым сообщением.")
        return

    if len(aliases) == 1:
        item_alias = aliases[0]
        raw_link = value
    else:
        if "|" not in value:
            await message.answer("Формат: <code>alias | ссылка</code>")
            return
        item_alias, raw_link = (part.strip() for part in value.split("|", 1))
        if item_alias not in aliases:
            await message.answer("Этот alias не относится к заказу.")
            return

    try:
        instruction_link = normalize_instruction_link(raw_link)
    except ValueError as exc:
        await message.answer(str(exc))
        return

    try:
        async with SessionMaker() as session:
            await save_instruction_link_and_release_orders(
                session,
                item_alias=item_alias,
                instruction_link=instruction_link,
            )
    except ValueError as exc:
        if str(exc) == "ITEM_NOT_FOUND":
            await message.answer("Товар не найден в каталоге.")
            await state.clear()
            return
        logger.exception("Unexpected instruction-link validation error")
        await message.answer("Не удалось сохранить ссылку. Попробуй ещё раз.")
        return
    except Exception:
        logger.exception(
            "Failed to save instruction link for item_alias=%s",
            item_alias,
        )
        await message.answer(
            "Не удалось сохранить ссылку. Проверь логи бота и попробуй ещё раз."
        )
        return

    await message.answer(
        f"✅ Ссылка сохранена для <code>{escape(item_alias)}</code>. "
        "Ожидающие заказы готовы к автоматической отправке ключа и инструкции.",
        parse_mode="HTML",
    )
    await state.clear()


@router.callback_query(OrderCb.filter(F.action == "manual"))
async def on_manual_key(
    callback: CallbackQuery,
    callback_data: OrderCb,
    state: FSMContext,
):
    await callback.answer()
    logger.info(
        "Manual-key callback received: bot_order_id=%s telegram_user_id=%s",
        callback_data.order_id,
        callback.from_user.id,
    )

    try:
        async with SessionMaker() as session:
            order = await get_order_by_id(session, callback_data.order_id)
    except Exception:
        logger.exception("Failed to load bot order %s", callback_data.order_id)
        if callback.message:
            await callback.message.answer("Не удалось загрузить заказ. Проверь логи бота.")
        return

    if not order:
        if callback.message:
            await callback.message.answer("Заказ не найден в очереди бота.")
        return

    await state.update_data(order_id=callback_data.order_id)
    await state.set_state(OrderSG.wait_manual_key)

    if callback.message:
        await callback.message.answer(
            f"Отправь ключ для заказа сайта #{order.external_order_id}"
        )


@router.message(OrderSG.wait_manual_key)
async def on_manual_key_input(
    message: Message,
    state: FSMContext,
):
    key_value = (message.text or "").strip()
    if not key_value:
        await message.answer("Отправь ключ обычным текстовым сообщением.")
        return
    data = await state.get_data()
    order_id = data["order_id"]

    try:
        async with SessionMaker() as session:
            order = await attach_manual_key_to_order(
                session=session,
                order_id=order_id,
                key_value=key_value,
                added_by_tg_id=message.from_user.id,
            )
    except ValueError:
        await message.answer(
            "Не удалось выдать ключ: заказ отсутствует или уже обработан."
        )
        await state.clear()
        return
    except Exception:
        logger.exception("Failed to save key for order %s", order_id)
        await message.answer(
            "Не удалось записать ключ. Заказ не подтверждён; проверь логи бота."
        )
        return

    await message.answer(
        f"✅ Ключ для заказа сайта #{order.external_order_id} добавлен."
    )
    await state.clear()


@router.callback_query(OrderCb.filter(F.action == "stock"))
async def on_try_stock(
    callback: CallbackQuery,
    callback_data: OrderCb,
):
    async with SessionMaker() as session:
        order = await get_order_by_id(session, callback_data.order_id)
        if not order:
            await callback.message.answer("Заказ не найден.")
            await callback.answer()
            return

        key = await get_free_key_by_alias(
            session,
            order.item_alias,
            order.period or "",
        )
        if not key:
            await callback.message.answer("Свободных ключей нет.")
            await callback.answer()
            return

        order = await assign_key_to_order(session, order_id=order.id, key_id=key.id)

    await callback.message.answer(
        f"✅ Ключ найден и привязан к заказу сайта #{order.external_order_id}\n"
        f"<code>{key.key_value}</code>",
        parse_mode="HTML"
    )
    await callback.answer()


@router.callback_query(OrderCb.filter(F.action == "reject"))
async def on_reject(
    callback: CallbackQuery,
    callback_data: OrderCb,
):
    async with SessionMaker() as session:
        await set_order_status(session, callback_data.order_id, "rejected")

    await callback.message.answer(
        f"❌ Заказ #{callback_data.order_id} отклонён."
    )
    await callback.answer()