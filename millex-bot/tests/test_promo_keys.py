import asyncio
from types import SimpleNamespace

import pytest

from app.repositories.orders import assign_key_to_order
from app.repositories.promo_keys import list_item_tariffs


def test_list_item_tariffs_only_returns_priced_tariffs():
    class Result:
        def first(self):
            return SimpleNamespace(
                tabs='["30 дней", "Без цены", "60 дней"]',
                prices='["100;old", "", "200|extra"]',
            )

    class Session:
        async def execute(self, *_args, **_kwargs):
            return Result()

    assert asyncio.run(list_item_tariffs(Session(), "test-cheat")) == [
        "30 дней",
        "60 дней",
    ]


def test_assign_key_rejects_missing_order_and_key_tariffs():
    order = SimpleNamespace(status="new", period=None, item_alias="test-cheat")
    key = SimpleNamespace(status="free", tariff_label=None, item_alias="test-cheat")

    class Session:
        def __init__(self):
            self.results = iter((order, key))
            self.committed = False

        async def scalar(self, *_args, **_kwargs):
            return next(self.results)

        async def commit(self):
            self.committed = True

    session = Session()

    with pytest.raises(ValueError, match="KEY_ITEM_MISMATCH"):
        asyncio.run(assign_key_to_order(session, order_id=1, key_id=2))

    assert not session.committed
