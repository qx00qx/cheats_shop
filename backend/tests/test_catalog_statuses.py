import json
from types import SimpleNamespace

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_admin, get_current_admin_or_support
from app.database import Base, get_db
from app.main import app
from app.models import Key


def make_status_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE categories ADD COLUMN name TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN alias TEXT"))
        connection.execute(text("""
            CREATE TABLE item_games (
                item_id INTEGER NOT NULL,
                game_id INTEGER NOT NULL,
                PRIMARY KEY (item_id, game_id)
            )
        """))
        connection.execute(text("""
            CREATE TABLE items (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                alias TEXT NOT NULL,
                status INTEGER NOT NULL,
                vis INTEGER NOT NULL,
                security_status INTEGER NOT NULL,
                undetected INTEGER NOT NULL DEFAULT 0,
                "categoryData" TEXT NOT NULL,
                tabs TEXT,
                prices TEXT
            )
        """))
    session_factory = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_db():
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    previous = app.dependency_overrides.copy()
    app.dependency_overrides[get_db] = override_db
    return engine, session_factory, TestClient(app), previous


def test_public_statuses_returns_visible_active_items_grouped_by_game():
    engine, _, client, previous = make_status_client()
    category_data = json.dumps({"id": 7, "name": "CS2"})
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis, security_status, "categoryData")
                VALUES
                    (1, 'CS2 Active', 'cs2-active', 1, 1, 1, :category_data),
                    (2, 'CS2 Risk', 'cs2-risk', 1, 1, 3, :category_data),
                    (3, 'Hidden Cheat', 'hidden', 1, 0, 1, :category_data),
                    (4, 'Inactive Cheat', 'inactive', 0, 1, 1, :category_data)
            """), {"category_data": category_data})

        response = client.get("/api/catalog/statuses")

        assert response.status_code == 200
        assert response.json() == {
            "games": [{
                "id": "7",
                "name": "CS2",
                "cheats": [
                    {"id": "1", "alias": "cs2-active", "name": "CS2 Active", "status": 1},
                    {"id": "2", "alias": "cs2-risk", "name": "CS2 Risk", "status": 3},
                ],
            }]
        }
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_public_statuses_lists_multigame_cheat_under_each_game():
    engine, _, client, previous = make_status_client()
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO categories (id, slug, title, name, alias)
                VALUES
                    (7, 'cs2', 'CS2', 'CS2', 'cs2'),
                    (8, 'valorant', 'Valorant', 'Valorant', 'valorant')
            """))
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis, security_status, "categoryData")
                VALUES (1, 'Shared Cheat', 'shared', 1, 1, 1, '{"id": 7, "name": "CS2"}')
            """))
            connection.execute(text("""
                INSERT INTO item_games (item_id, game_id)
                VALUES (1, 7), (1, 8)
            """))

        response = client.get("/api/catalog/statuses")

        assert response.status_code == 200
        games = response.json()["games"]
        assert [game["id"] for game in games] == ["7", "8"]
        assert [cheat["alias"] for cheat in games[0]["cheats"]] == ["shared"]
        assert [cheat["alias"] for cheat in games[1]["cheats"]] == ["shared"]
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_public_statuses_ignores_invalid_game_metadata():
    engine, _, client, previous = make_status_client()
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis, security_status, "categoryData")
                VALUES (1, 'Uncategorized Cheat', 'uncategorized', 1, 1, 2, 'invalid')
            """))

        response = client.get("/api/catalog/statuses")

        assert response.status_code == 200
        assert response.json() == {"games": []}
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_admin_can_update_item_security_status_and_undetected_flag():
    engine, _, client, previous = make_status_client()
    app.dependency_overrides[get_current_admin] = lambda: SimpleNamespace(id=91)
    app.dependency_overrides[get_current_admin_or_support] = lambda: SimpleNamespace(
        id=91,
        is_admin=True,
        is_support=False,
    )
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO items (
                    id, name, alias, status, vis, security_status, "categoryData", tabs, prices
                )
                VALUES (
                    1, 'Test Cheat', 'test-cheat', 1, 1, 2, '{}',
                    '["30 дней", "90 дней"]', '["100", "200"]'
                )
            """))

        response = client.patch(
            "/api/catalog/admin/items/1/security-status",
            json={"security_status": 1},
        )

        assert response.status_code == 200
        assert response.json() == {"id": 1, "security_status": 1}
        with engine.connect() as connection:
            row = connection.execute(text(
                "SELECT security_status, undetected FROM items WHERE id = 1"
            )).one()
            assert tuple(row) == (1, 1)

        invalid_status = client.patch(
            "/api/catalog/admin/items/1/security-status",
            json={"security_status": 4},
        )
        assert invalid_status.status_code == 422

        missing_item = client.patch(
            "/api/catalog/admin/items/999/security-status",
            json={"security_status": 3},
        )
        assert missing_item.status_code == 404
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_admin_can_upload_keys_and_view_inventory_without_exposing_keys():
    engine, session_factory, client, previous = make_status_client()
    app.dependency_overrides[get_current_admin] = lambda: SimpleNamespace(id=91)
    app.dependency_overrides[get_current_admin_or_support] = lambda: SimpleNamespace(
        id=91,
        is_admin=True,
        is_support=False,
    )
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO items (
                    id, name, alias, status, vis, security_status, "categoryData", tabs, prices
                )
                VALUES (
                    1, 'Test Cheat', 'test-cheat', 1, 1, 2, '{}',
                    '["30 дней", "90 дней"]', '["100", "200"]'
                )
            """))
        with session_factory() as db:
            db.add(Key(
                item_alias="test-cheat",
                tariff_label="30 дней",
                key_value="EXISTING-KEY",
                status="free",
            ))
            db.commit()

        response = client.post(
            "/api/catalog/admin/items/1/keys",
            json={
                "keys": "EXISTING-KEY\nNEW-KEY-1\nNEW-KEY-1\nNEW-KEY-2\n",
                "tariff_label": "30 дней",
            },
        )

        assert response.status_code == 200
        assert response.json() == {
            "item_id": 1,
            "added": 2,
            "duplicates": 2,
            "tariff_label": "30 дней",
            "available": 3,
            "total_available": 3,
        }

        upload_second_tariff = client.post(
            "/api/catalog/admin/items/1/keys",
            json={"keys": "NINETY-DAY-KEY", "tariff_label": "90 дней"},
        )
        assert upload_second_tariff.status_code == 200
        assert upload_second_tariff.json()["available"] == 1
        assert upload_second_tariff.json()["total_available"] == 4

        inventory = client.get(
            "/api/catalog/admin/items/1/keys",
            params={"tariff_label": "30 дней"},
        )
        assert inventory.status_code == 200
        assert inventory.json() == {
            "item_id": 1,
            "item_alias": "test-cheat",
            "tariff_label": "30 дней",
            "available": 3,
            "used": 0,
            "total_available": 4,
            "total_used": 0,
        }
        second_tariff_inventory = client.get(
            "/api/catalog/admin/items/1/keys",
            params={"tariff_label": "90 дней"},
        )
        assert second_tariff_inventory.json()["available"] == 1
        with session_factory() as db:
            assert db.query(Key).count() == 4

        invalid = client.post(
            "/api/catalog/admin/items/1/keys",
            json={"keys": " \n\n ", "tariff_label": "30 дней"},
        )
        assert invalid.status_code == 422
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()
