from sqlalchemy import inspect, text
from sqlalchemy.engine import Connection


def ensure_bot_order_site_user_id(connection: Connection) -> None:
    inspector = inspect(connection)
    if not inspector.has_table("bot_orders"):
        return

    columns = {column["name"] for column in inspector.get_columns("bot_orders")}
    if "site_user_id" not in columns:
        connection.execute(
            text("ALTER TABLE bot_orders ADD COLUMN site_user_id BIGINT")
        )
