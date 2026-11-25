import json
import logging
import queue
import re
import sys
import threading
import time
from collections import OrderedDict
from datetime import datetime, timezone

from redis import Redis

from app.config import settings


LOG_LIST_KEY = "millex:server_logs"
ALERT_HISTORY_KEY = "millex:server_alerts"
ALERT_QUEUE_KEY = "millex:server_alerts:queue"
SECRET_PATTERN = re.compile(
    r"""(?i)["']?(password|secret|token|authorization|cookie|api[_-]?key)["']?"""
    r"""\s*[:=]\s*["']?[^"'\s,;&}]+"""
)
URL_SECRET_PATTERN = re.compile(
    r"(?i)([?&](?:token|key|secret|password|api_key)=)[^&\s]+"
)
TELEGRAM_TOKEN_PATTERN = re.compile(r"(?i)\bbot\d{5,15}:[A-Za-z0-9_-]{20,}")


class RedisLogHandler(logging.Handler):
    def __init__(self) -> None:
        super().__init__(logging.INFO)
        self._redis = Redis.from_url(settings.redis_url, decode_responses=True)
        self._queue: queue.Queue[tuple[logging.LogRecord, str]] = queue.Queue(
            maxsize=2000,
        )
        self._worker = threading.Thread(
            target=self._write_logs,
            name="bot-log-redis-writer",
            daemon=True,
        )
        self._worker.start()

    def emit(self, record: logging.LogRecord) -> None:
        try:
            message = self.format(record)
            for pattern in (
                SECRET_PATTERN,
                URL_SECRET_PATTERN,
                TELEGRAM_TOKEN_PATTERN,
            ):
                message = pattern.sub("[скрыто]", message)
            message = message[:3500]
            payload = json.dumps({
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "level": record.levelname,
                "logger": record.name,
                "message": message,
            }, ensure_ascii=False)
            self._queue.put_nowait((record, payload))
        except queue.Full:
            sys.stderr.write("Bot log queue is full; log record was dropped.\n")
        except Exception:
            self.handleError(record)

    def _write_logs(self) -> None:
        recent_alerts: OrderedDict[str, float] = OrderedDict()
        last_redis_error_at = 0.0
        while True:
            record, payload = self._queue.get()
            try:
                pipeline = self._redis.pipeline()
                pipeline.lpush(LOG_LIST_KEY, payload)
                pipeline.ltrim(LOG_LIST_KEY, 0, 499)
                if record.levelno >= logging.ERROR:
                    alert_key = f"{record.name}:{record.levelname}:{record.getMessage()[:180]}"
                    now = time.monotonic()
                    recent_alerts = OrderedDict(
                        (key, seen)
                        for key, seen in recent_alerts.items()
                        if seen >= now - 60
                    )
                    if alert_key not in recent_alerts:
                        pipeline.lpush(ALERT_QUEUE_KEY, payload)
                        pipeline.ltrim(ALERT_QUEUE_KEY, 0, 99)
                        pipeline.lpush(ALERT_HISTORY_KEY, payload)
                        pipeline.ltrim(ALERT_HISTORY_KEY, 0, 99)
                        recent_alerts[alert_key] = now
                pipeline.execute()
            except Exception:
                now = time.monotonic()
                if now - last_redis_error_at >= 60:
                    sys.stderr.write("Unable to persist bot log to Redis.\n")
                    last_redis_error_at = now
            finally:
                self._queue.task_done()


_configured = False


def configure_redis_logging() -> None:
    global _configured
    if _configured:
        return
    handler = RedisLogHandler()
    handler.setFormatter(
        logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
    )
    logging.getLogger().addHandler(handler)
    _configured = True
