import json

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import CheatFeatureAssignment, CheatFeatureCategory


def make_similar_items_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE categories ADD COLUMN name TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN alias TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN images_characters TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN parent INTEGER DEFAULT 0"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN vis INTEGER DEFAULT 1"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN posled INTEGER DEFAULT 0"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN seo_title TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN seo_description TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN seo_h1 TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN seo_text TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN seo_image TEXT"))
        connection.execute(text("ALTER TABLE categories ADD COLUMN seo_noindex BOOLEAN DEFAULT FALSE"))
        connection.execute(text("""
            CREATE TABLE item_games (
                item_id INTEGER NOT NULL,
                game_id INTEGER NOT NULL,
                PRIMARY KEY (item_id, game_id)
            )
        """))
        connection.execute(text("""
            CREATE TABLE global_promotions (
                campaign_key TEXT PRIMARY KEY,
                starts_at TIMESTAMP NOT NULL
            )
        """))
        connection.execute(text("""
            INSERT INTO global_promotions (campaign_key, starts_at)
            VALUES ('launch_week_15', '2026-11-18 12:00:00')
        """))
        connection.execute(text("""
            CREATE TABLE items (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL,
                alias TEXT NOT NULL,
                status INTEGER NOT NULL,
                vis INTEGER NOT NULL,
                price NUMERIC,
                preview TEXT,
                video TEXT,
                gallery TEXT,
                "categoryData" TEXT,
                seo_title TEXT,
                seo_description TEXT,
                seo_h1 TEXT,
                seo_text TEXT,
                seo_image TEXT,
                seo_noindex BOOLEAN,
                sort_order INTEGER,
                text TEXT,
                tabs TEXT,
                top INTEGER,
                hit INTEGER,
                undetected INTEGER,
                security_status INTEGER,
                win10 INTEGER,
                win11 INTEGER,
                amd INTEGER,
                intel INTEGER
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


def test_similar_items_returns_only_ranked_feature_matches():
    engine, session_factory, client, previous = make_similar_items_client()
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis, price, preview, "categoryData")
                VALUES
                    (1, 'Current', 'current', 1, 1, 100, '/current.jpg', NULL),
                    (2, 'One match', 'one-match', 1, 1, 200, '/one.jpg', NULL),
                    (3, 'Two matches', 'two-matches', 1, 1, 300, '/two.jpg', NULL),
                    (4, 'No matching feature', 'no-match', 1, 1, 400, '/none.jpg', NULL),
                    (5, 'Hidden', 'hidden', 1, 0, 500, '/hidden.jpg', NULL),
                    (6, 'Other game', 'other-game', 1, 1, 600, '/other.jpg', NULL)
            """))
            for item_id in range(1, 6):
                connection.execute(
                    text('UPDATE items SET "categoryData" = :data WHERE id = :item_id'),
                    {"data": json.dumps({"id": 10, "name": "Counter-Strike 2", "alias": "cs2"}), "item_id": item_id},
                )
            connection.execute(
                text('UPDATE items SET "categoryData" = :data WHERE id = :item_id'),
                {"data": json.dumps({"id": 20, "name": "Valorant", "alias": "valorant"}), "item_id": 6},
            )

        with session_factory() as db:
            aim = CheatFeatureCategory(title="Aim")
            visual = CheatFeatureCategory(title="Visual")
            db.add_all([aim, visual])
            db.flush()
            db.add_all([
                CheatFeatureAssignment(
                    item_id=1,
                    category_id=aim.id,
                    features=json.dumps(["Aimbot"]),
                ),
                CheatFeatureAssignment(
                    item_id=1,
                    category_id=visual.id,
                    features=json.dumps(["ESP"]),
                ),
                CheatFeatureAssignment(
                    item_id=2,
                    category_id=visual.id,
                    features=json.dumps([" esp "]),
                ),
                CheatFeatureAssignment(
                    item_id=3,
                    category_id=aim.id,
                    features=json.dumps(["Aimbot"]),
                ),
                CheatFeatureAssignment(
                    item_id=3,
                    category_id=visual.id,
                    features=json.dumps(["ESP"]),
                ),
                CheatFeatureAssignment(
                    item_id=4,
                    category_id=aim.id,
                    features=json.dumps(["Other feature"]),
                ),
                CheatFeatureAssignment(
                    item_id=5,
                    category_id=aim.id,
                    features=json.dumps(["Aimbot"]),
                ),
                CheatFeatureAssignment(
                    item_id=6,
                    category_id=aim.id,
                    features=json.dumps(["Aimbot"]),
                ),
                CheatFeatureAssignment(
                    item_id=6,
                    category_id=visual.id,
                    features=json.dumps(["ESP"]),
                ),
            ])
            db.commit()

        response = client.get("/api/catalog/similar-items/current")

        assert response.status_code == 200
        items = response.json()["items"]
        assert [item["alias"] for item in items] == ["two-matches", "one-match"]
        assert [item["shared_features"] for item in items] == [
            ["Aimbot", "ESP"],
            ["ESP"],
        ]
        assert items[0]["image"] == "/two.jpg"
        assert len(items) <= 12
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_similar_items_match_any_shared_game():
    engine, session_factory, client, previous = make_similar_items_client()
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO categories (id, slug, title, name, alias)
                VALUES
                    (10, 'first-game', 'First Game', 'First Game', 'first-game'),
                    (20, 'second-game', 'Second Game', 'Second Game', 'second-game'),
                    (30, 'shared-game', 'Shared Game', 'Shared Game', 'shared-game')
            """))
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis, price, "categoryData")
                VALUES
                    (1, 'Current', 'current', 1, 1, 100, '{"id": 10}'),
                    (2, 'Shared game cheat', 'shared-game-cheat', 1, 1, 200, '{"id": 20}')
            """))
            connection.execute(text("""
                INSERT INTO item_games (item_id, game_id)
                VALUES (1, 10), (1, 30), (2, 20), (2, 30)
            """))

        with session_factory() as db:
            feature = CheatFeatureCategory(title="Aim")
            db.add(feature)
            db.flush()
            db.add_all([
                CheatFeatureAssignment(
                    item_id=1,
                    category_id=feature.id,
                    features=json.dumps(["Aimbot"]),
                ),
                CheatFeatureAssignment(
                    item_id=2,
                    category_id=feature.id,
                    features=json.dumps(["Aimbot"]),
                ),
            ])
            db.commit()

        response = client.get("/api/catalog/similar-items/current")

        assert response.status_code == 200
        assert [item["alias"] for item in response.json()["items"]] == ["shared-game-cheat"]
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_game_catalog_includes_cheat_for_each_linked_game():
    engine, _, client, previous = make_similar_items_client()
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO categories (
                    id, slug, title, name, alias, images_characters, parent, vis, posled
                )
                VALUES
                    (10, 'first-game', 'First Game', 'First Game', 'first-game', NULL, 0, 1, 1),
                    (30, 'shared-game', 'Shared Game', 'Shared Game', 'shared-game', NULL, 0, 1, 2)
            """))
            connection.execute(text("""
                INSERT INTO items (
                    id, name, alias, status, vis, price, "categoryData", tabs
                )
                VALUES (1, 'Multi-game cheat', 'multi-game-cheat', 1, 1, 100, '{"id": 10}', '[]')
            """))
            connection.execute(text("""
                INSERT INTO item_games (item_id, game_id)
                VALUES (1, 10), (1, 30)
            """))

        first_game = client.get("/api/catalog/games/first-game")
        second_game = client.get("/api/catalog/games/shared-game")

        assert first_game.status_code == 200
        assert second_game.status_code == 200
        assert [item["alias"] for item in first_game.json()["items"]] == ["multi-game-cheat"]
        assert [item["alias"] for item in second_game.json()["items"]] == ["multi-game-cheat"]
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_similar_items_fallback_is_limited_and_excludes_hidden_items():
    engine, _, client, previous = make_similar_items_client()
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis, "categoryData")
                VALUES (1, 'Current', 'current', 1, 1, NULL)
            """))
            connection.execute(
                text('UPDATE items SET "categoryData" = :data WHERE id = 1'),
                {"data": json.dumps({"id": 10, "name": "Counter-Strike 2", "alias": "cs2"})},
            )
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis, "categoryData")
                VALUES
            """ + ", ".join(
                f"({item_id}, 'Item {item_id}', 'item-{item_id}', 1, 1, NULL)"
                for item_id in range(2, 17)
            )))
            for item_id in range(2, 17):
                connection.execute(
                    text('UPDATE items SET "categoryData" = :data WHERE id = :item_id'),
                    {"data": json.dumps({"id": 10, "name": "Counter-Strike 2", "alias": "cs2"}), "item_id": item_id},
                )
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis)
                VALUES (17, 'Hidden', 'hidden', 1, 0), (18, 'Inactive', 'inactive', 0, 1)
            """))

        response = client.get("/api/catalog/similar-items/current")

        assert response.status_code == 200
        items = response.json()["items"]
        assert len(items) == 12
        assert items[0]["id"] == 16
        assert items[-1]["id"] == 5
        assert all(item["shared_features"] == [] for item in items)
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()


def test_similar_items_returns_not_found_for_hidden_or_missing_items():
    engine, _, client, previous = make_similar_items_client()
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                INSERT INTO items (id, name, alias, status, vis)
                VALUES (1, 'Hidden', 'hidden', 1, 0)
            """))

        assert client.get("/api/catalog/similar-items/missing").status_code == 404
        assert client.get("/api/catalog/similar-items/hidden").status_code == 404
    finally:
        client.close()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous)
        engine.dispose()
