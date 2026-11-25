import asyncio
import json
from types import SimpleNamespace

from aiogram.filters.command import CommandObject

from app.config import settings
from app.routers import server_logs
from app.routers.server_logs import _format_log_entry, _show_logs


class FakeMessage:
    def __init__(self, user_id):
        self.from_user = SimpleNamespace(id=user_id)
        self.answers = []

    async def answer(self, text, **kwargs):
        self.answers.append((text, kwargs))


class FakeRedis:
    def __init__(self, entries):
        self.entries = entries
        self.request = None

    async def lrange(self, key, start, end):
        self.request = (key, start, end)
        return self.entries


class FakeAlertRedis:
    def __init__(self, payload):
        self.payload = payload
        self.processing = []
        self.removed = []
        self.queued = False

    async def lindex(self, _key, index):
        return self.processing[index] if len(self.processing) > index else None

    async def brpoplpush(self, source, destination, timeout):
        assert source == server_logs.ALERT_QUEUE_KEY
        assert destination == server_logs.ALERT_PROCESSING_KEY
        assert timeout == 1
        await asyncio.sleep(0)
        if self.queued:
            return None
        self.queued = True
        self.processing.insert(0, self.payload)
        return self.payload

    async def lrem(self, key, count, value):
        self.removed.append((key, count, value))
        self.processing.remove(value)

    async def aclose(self):
        pass


class FakeAlertBot:
    def __init__(self):
        self.messages = []
        self.sent = asyncio.Event()

    async def send_message(self, chat_id, text, **kwargs):
        self.messages.append((chat_id, text, kwargs))
        self.sent.set()


def test_log_entry_is_escaped_before_sending_as_html():
    entry = {
        "timestamp": "2026-11-18T12:30:00+00:00",
        "level": "ERROR",
        "logger": "backend<main>",
        "message": "database <offline>",
    }

    formatted = _format_log_entry(json.dumps(entry))

    assert "backend&lt;main&gt;" in formatted
    assert "database &lt;offline&gt;" in formatted


def test_admin_can_request_logs_with_a_bounded_count(monkeypatch):
    monkeypatch.setattr(settings, "admin_ids", "101")
    redis_client = FakeRedis([
        json.dumps({
            "timestamp": "2026-11-18T12:30:00+00:00",
            "level": "INFO",
            "logger": "backend",
            "message": "request completed",
        }),
    ])
    message = FakeMessage(101)

    asyncio.run(_show_logs(
        message,
        CommandObject(command="logs", args="999"),
        redis_client,
        errors_only=False,
    ))

    assert redis_client.request == ("millex:server_logs", 0, 19)
    assert len(message.answers) == 1
    assert "request completed" in message.answers[0][0]
    assert message.answers[0][1]["parse_mode"] == "HTML"


def test_non_admin_cannot_read_logs(monkeypatch):
    monkeypatch.setattr(settings, "admin_ids", "101")
    redis_client = FakeRedis([])
    message = FakeMessage(202)

    asyncio.run(_show_logs(
        message,
        CommandObject(command="logs"),
        redis_client,
        errors_only=True,
    ))

    assert redis_client.request is None
    assert "только администраторам" in message.answers[0][0]


def test_server_error_worker_sends_immediate_admin_warning(monkeypatch):
    monkeypatch.setattr(settings, "admin_ids", "101")
    entry = json.dumps({
        "timestamp": "2026-11-18T12:30:00+00:00",
        "level": "ERROR",
        "logger": "backend",
        "message": "database unavailable",
    })
    redis_client = FakeAlertRedis(entry)
    monkeypatch.setattr(
        server_logs.Redis,
        "from_url",
        lambda *_args, **_kwargs: redis_client,
    )
    bot = FakeAlertBot()

    async def run_worker_once():
        worker = asyncio.create_task(server_logs.server_error_alert_worker(bot))
        await asyncio.wait_for(bot.sent.wait(), timeout=1)
        worker.cancel()
        try:
            await worker
        except asyncio.CancelledError:
            pass

    asyncio.run(run_worker_once())

    assert len(bot.messages) == 1
    assert bot.messages[0][0] == 101
    assert "⚠️" in bot.messages[0][1]
    assert "database unavailable" in bot.messages[0][1]
    assert redis_client.removed == [(
        server_logs.ALERT_PROCESSING_KEY,
        1,
        entry,
    )]
