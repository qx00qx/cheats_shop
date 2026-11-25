import json
import logging

import app.services.server_logging as server_logging


class FakePipeline:
    def __init__(self, client):
        self.client = client
        self.commands = []

    def lpush(self, key, value):
        self.commands.append(("lpush", key, value))
        return self

    def ltrim(self, key, start, end):
        self.commands.append(("ltrim", key, start, end))
        return self

    def execute(self):
        self.client.executions.append(self.commands)


class FakeRedis:
    def __init__(self):
        self.executions = []

    def pipeline(self):
        return FakePipeline(self)


def test_redis_handler_stores_logs_redacts_secrets_and_queues_errors(monkeypatch):
    fake_redis = FakeRedis()
    monkeypatch.setattr(
        server_logging.Redis,
        "from_url",
        lambda *_args, **_kwargs: fake_redis,
    )
    handler = server_logging.RedisServerLogHandler()
    handler.setFormatter(logging.Formatter("%(levelname)s %(message)s"))

    logger = logging.getLogger("test.server.logs")
    previous_level = logger.level
    logger.setLevel(logging.INFO)
    logger.addHandler(handler)
    try:
        logger.info("request completed")
        logger.error("Request failed: token=private-value")
        handler._queue.join()

        assert len(fake_redis.executions) == 2
        info_entry = json.loads(fake_redis.executions[0][0][2])
        assert info_entry["level"] == "INFO"
        assert "request completed" in info_entry["message"]

        error_commands = fake_redis.executions[1]
        pushed = {
            command[1]: json.loads(command[2])
            for command in error_commands
            if command[0] == "lpush"
        }
        assert pushed[server_logging.LOG_LIST_KEY]["level"] == "ERROR"
        assert "private-value" not in pushed[server_logging.LOG_LIST_KEY]["message"]
        assert pushed[server_logging.ALERT_LIST_KEY]["level"] == "ERROR"
        assert pushed[server_logging.ALERT_HISTORY_KEY]["level"] == "ERROR"
    finally:
        logger.removeHandler(handler)
        logger.setLevel(previous_level)


def test_redaction_masks_query_credentials_and_telegram_bot_tokens():
    message = (
        "https://example.test/hook?api_key=query-secret "
        "bot123456789:abcdefghijklmnopqrstuvwxyzABCDEFGH"
    )

    redacted = server_logging.redact_sensitive_values(message)

    assert "query-secret" not in redacted
    assert "bot123456789:abcdefghijklmnopqrstuvwxyzABCDEFGH" not in redacted
