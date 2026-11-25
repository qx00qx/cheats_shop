from sqlalchemy import create_engine, inspect, text

from app.services.schema_migrations import ensure_bot_order_site_user_id


def test_ensure_bot_order_site_user_id_adds_missing_column_before_user_backfill():
    engine = create_engine("sqlite://")
    try:
        with engine.begin() as connection:
            connection.execute(text("""
                CREATE TABLE users (
                    id INTEGER PRIMARY KEY,
                    total_spent NUMERIC NOT NULL DEFAULT 0
                )
            """))
            connection.execute(text("""
                CREATE TABLE orders (
                    user_id INTEGER NOT NULL,
                    total NUMERIC NOT NULL,
                    status TEXT NOT NULL
                )
            """))
            connection.execute(text("""
                CREATE TABLE bot_orders (
                    amount NUMERIC NOT NULL,
                    status TEXT NOT NULL
                )
            """))
            connection.execute(text("""
                INSERT INTO users (id) VALUES (7)
            """))
            connection.execute(text("""
                INSERT INTO bot_orders (amount, status) VALUES (25, 'paid')
            """))

            ensure_bot_order_site_user_id(connection)
            connection.execute(text("""
                UPDATE bot_orders SET site_user_id = 7
            """))
            connection.execute(text("""
                UPDATE users
                SET total_spent = (
                    SELECT COALESCE(SUM(amount), 0)
                    FROM bot_orders
                    WHERE site_user_id = users.id
                      AND status IN ('new', 'paid', 'completed', 'paid_no_stock')
                )
            """))

            columns = {
                column["name"]
                for column in inspect(connection).get_columns("bot_orders")
            }
            total_spent = connection.execute(
                text("SELECT total_spent FROM users WHERE id = 7")
            ).scalar_one()

            assert "site_user_id" in columns
            assert total_spent == 25

            ensure_bot_order_site_user_id(connection)
    finally:
        engine.dispose()
