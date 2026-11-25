import asyncio
import json
import logging
from html import escape

from aiogram import Bot, Router
from aiogram.filters import Command
from aiogram.filters.command import CommandObject
from aiogram.types import Message
from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.config import settings


router = Router()
logger = logging.getLogger(__name__)
LOG_LIST_KEY = "millex:server_logs"
ALERT_LIST_KEY = "millex:server_alerts"
ALERT_QUEUE_KEY = "millex:server_alerts:queue"
ALERT_PROCESSING_KEY = "millex:server_alerts:processing"
DEFAULT_LOG_LIMIT = 10
MAX_LOG_LIMIT = 20
MAX_MESSAGE_LENGTH = 3500


def _is_admin(message: Message) -> bool:
    return bool(message.from_user and message.from_user.id in settings.admin_id_set)


def _limit_from_args(command: CommandObject) -> int:
    if not command.args:
        return DEFAULT_LOG_LIMIT
    try:
        limit = int(command.args.strip())
    except ValueError:
        return DEFAULT_LOG_LIMIT
    return max(1, min(limit, MAX_LOG_LIMIT))


def _format_log_entry(raw: str) -> str:
    try:
        entry = json.loads(raw)
    except (TypeError, json.JSONDecodeError):
        return "<b>Повреждённая запись</b>"
    if not isinstance(entry, dict):
        return "<b>Повреждённая запись</b>"

    timestamp = str(entry.get("timestamp", ""))[:19].replace("T", " ")
    level = escape(str(entry.get("level", "UNKNOWN"))[:16])
    logger_name = escape(str(entry.get("logger", "unknown"))[:100])
    message = escape(str(entry.get("message", ""))[:600])
    return f"<b>{timestamp} {level} {logger_name}</b>\n<code>{message}</code>"


async def _show_logs(
    message: Message,
    command: CommandObject,
    redis_client: Redis,
    *,
    errors_only: bool,
) -> None:
    if not _is_admin(message):
        await message.answer("Команда доступна только администраторам.")
        return

    key = ALERT_LIST_KEY if errors_only else LOG_LIST_KEY
    title = "Последние ошибки" if errors_only else "Последние логи сервера"
    limit = _limit_from_args(command)
    try:
        entries = await redis_client.lrange(key, 0, limit - 1)
    except RedisError:
        logger.exception("Unable to read server logs from Redis")
        await message.answer("Хранилище логов временно недоступно.")
        return

    if not entries:
        await message.answer(f"{title}: записей пока нет.")
        return

    blocks = [_format_log_entry(entry) for entry in entries]
    current = f"<b>{title}</b> ({len(entries)})\n\n"
    for block in blocks:
        if len(current) + len(block) + 2 > MAX_MESSAGE_LENGTH:
            await message.answer(current, parse_mode="HTML")
            current = ""
        current += block + "\n\n"
    if current:
        await message.answer(current, parse_mode="HTML")


@router.message(Command("logs"))
async def show_server_logs(
    message: Message,
    command: CommandObject,
) -> None:
    redis_client = Redis.from_url(settings.redis_url, decode_responses=True)
    try:
        await _show_logs(message, command, redis_client, errors_only=False)
    finally:
        await redis_client.aclose()


@router.message(Command("errors"))
async def show_server_errors(
    message: Message,
    command: CommandObject,
) -> None:
    redis_client = Redis.from_url(settings.redis_url, decode_responses=True)
    try:
        await _show_logs(message, command, redis_client, errors_only=True)
    finally:
        await redis_client.aclose()


async def server_error_alert_worker(bot: Bot) -> None:
    redis_client = Redis.from_url(settings.redis_url, decode_responses=True)
    try:
        while True:
            try:
                payload = await redis_client.lindex(ALERT_PROCESSING_KEY, 0)
                if payload is None:
                    payload = await redis_client.brpoplpush(
                        ALERT_QUEUE_KEY,
                        ALERT_PROCESSING_KEY,
                        timeout=1,
                    )
                if payload is None:
                    continue

                admin_ids = settings.admin_id_set
                if not admin_ids:
                    logger.error("Cannot deliver server error alert: no admin IDs configured")
                    await asyncio.sleep(30)
                    continue

                text = (
                    "⚠️ <b>Ошибка сервера MILLEX</b>\n\n"
                    f"{_format_log_entry(payload)}"
                )
                try:
                    for admin_id in admin_ids:
                        await bot.send_message(
                            admin_id,
                            text,
                            parse_mode="HTML",
                        )
                except Exception:
                    logger.exception("Failed to deliver server error alert to Telegram")
                    await asyncio.sleep(5)
                    continue

                await redis_client.lrem(ALERT_PROCESSING_KEY, 1, payload)
            except RedisError:
                logger.exception("Server error alert worker Redis operation failed")
                await asyncio.sleep(5)
    finally:
        await redis_client.aclose()
