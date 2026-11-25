from decimal import Decimal
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user
from app.api.routes import orders as orders_route
from app.database import Base, get_db
from app.main import app
from app.models import (
    BotOrder,
    Game,
    Key,
    Order,
    Product,
    ProductPlan,
    ReferralEarning,
    User,
)
import app.services.order_delivery as delivery_service


def make_order_client(monkeypatch, *, with_stock_key):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    db = session_factory()
    game = Game(slug="cs2", title="CS2")
    user = User(
        email="buyer@example.test",
        username="buyer",
        password_hash="hash",
        balance="1000",
    )
    db.add_all([game, user])
    db.flush()
    product = Product(slug="test-product", title="Test product", game_id=game.id)
    db.add(product)
    db.flush()
    db.execute(text("""
        CREATE TABLE items (
            alias TEXT PRIMARY KEY,
            instruction_link TEXT
        )
    """))
    db.execute(
        text("INSERT INTO items (alias, instruction_link) VALUES (:alias, :link)"),
        {"alias": product.slug, "link": "/blog/test-manual"},
    )
    plan = ProductPlan(product_id=product.id, label="30 дней", price=100)
    db.add(plan)
    if with_stock_key:
        db.add(Key(
            item_alias=product.slug,
            tariff_label="30 дней",
            key_value="LICENSE-123",
            status="free",
        ))
    db.commit()
    user_id, product_id, plan_id = user.id, product.id, plan.id
    db.close()

    def override_db():
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    previous = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=user_id)
    monkeypatch.setattr(orders_route, "get_promotion_start", lambda _db: None)
    monkeypatch.setattr(orders_route.settings, "SMTP_HOST", "smtp.example.test")
    monkeypatch.setattr(orders_route.settings, "SMTP_FROM_EMAIL", "shop@example.test")
    monkeypatch.setattr(
        delivery_service,
        "_next_bot_order_id",
        lambda session: 7001,
    )
    return (
        engine,
        session_factory,
        TestClient(app),
        previous,
        product_id,
        plan_id,
        user_id,
    )


def test_balance_purchase_assigns_key_and_tracks_spent_amount(monkeypatch):
    engine, session_factory, client, previous, product_id, plan_id, user_id = (
        make_order_client(monkeypatch, with_stock_key=True)
    )
    try:
        response = client.post("/api/orders", json={
            "items": [{"product_id": product_id, "plan_id": plan_id, "qty": 1}],
            "payment_method": "balance",
        })

        assert response.status_code == 201
        assert response.json()["status"] == "completed"
        assert response.json()["key_value"] == "LICENSE-123"
        with session_factory() as db:
            user = db.get(User, user_id)
            order = db.query(Order).one()
            stock_key = db.query(Key).one()
            assert user.discount_percent == 0
            assert user.total_spent == 100
            assert user.balance == "900.0"
            assert order.email_sent_at is None
            assert stock_key.status == "used"
            assert db.query(BotOrder).count() == 0
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_balance_purchase_does_not_expose_key_before_instruction(monkeypatch):
    engine, session_factory, client, previous, product_id, plan_id, _ = (
        make_order_client(monkeypatch, with_stock_key=True)
    )
    try:
        with engine.begin() as connection:
            connection.execute(text(
                "UPDATE items SET instruction_link = NULL WHERE alias = 'test-product'"
            ))

        response = client.post("/api/orders", json={
            "items": [{"product_id": product_id, "plan_id": plan_id, "qty": 1}],
            "payment_method": "balance",
        })

        assert response.status_code == 201
        assert response.json()["status"] == "awaiting_instruction"
        assert response.json()["key_value"] is None
        assert response.json()["items"][0]["key_value"] is None
        with session_factory() as db:
            order = db.query(Order).one()
            assert order.key_value == "LICENSE-123"
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_balance_purchase_credits_referrer_once(monkeypatch):
    engine, session_factory, client, previous, product_id, plan_id, user_id = (
        make_order_client(monkeypatch, with_stock_key=True)
    )
    try:
        with session_factory() as db:
            referrer = User(
                email="referrer@example.test",
                username="referrer",
                password_hash="hash",
                balance="0",
            )
            db.add(referrer)
            db.flush()
            buyer = db.get(User, user_id)
            buyer.referred_by = referrer.id
            referrer_id = referrer.id
            db.commit()

        response = client.post("/api/orders", json={
            "items": [{"product_id": product_id, "plan_id": plan_id, "qty": 1}],
            "payment_method": "balance",
        })

        assert response.status_code == 201
        assert response.json()["total"] == 95.0
        with session_factory() as db:
            referrer = db.get(User, referrer_id)
            buyer = db.get(User, user_id)
            earning = db.query(ReferralEarning).one()
            assert referrer.balance == "4.75"
            assert buyer.referral_discount_used is True
            assert buyer.total_spent == 95
            assert earning.sale_amount == 95
            assert earning.commission_amount == Decimal("4.75")
            assert earning.source_type == "store_order"
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_balance_purchase_queues_manual_telegram_fallback_when_out_of_stock(monkeypatch):
    engine, session_factory, client, previous, product_id, plan_id, user_id = (
        make_order_client(monkeypatch, with_stock_key=False)
    )
    try:
        response = client.post("/api/orders", json={
            "items": [{"product_id": product_id, "plan_id": plan_id, "qty": 1}],
            "payment_method": "balance",
        })

        assert response.status_code == 201
        assert response.json()["status"] == "paid_no_stock"
        with session_factory() as db:
            order = db.query(Order).one()
            bot_order = db.query(BotOrder).one()
            assert order.status == "paid_no_stock"
            assert bot_order.status == "new"
            assert bot_order.source_order_id == order.id
            assert bot_order.source_order_item_id == order.items[0].id
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()
