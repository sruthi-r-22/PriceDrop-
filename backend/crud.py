"""Product persistence and automatic price-drop synchronization."""

from datetime import datetime, timedelta, timezone

PRICE_DROP_INTERVAL_SECONDS = 15


def _as_utc(value):
    timestamp = datetime.fromisoformat(value)
    return timestamp if timestamp.tzinfo else timestamp.replace(tzinfo=timezone.utc)


def _sync_product(db, product):
    now = datetime.now(timezone.utc)
    interval = PRICE_DROP_INTERVAL_SECONDS
    last_drop_at = _as_utc(product["last_drop_at"])
    next_drop_at = (now + timedelta(seconds=interval)).isoformat()

    if product["stock"] <= 0:
        return product

    if product["current_price"] <= product["floor_price"]:
        db.execute(
            """
            UPDATE products
            SET current_price = ?, stock = ?, wave_count = wave_count + 1,
                last_drop_at = ?, next_drop_at = ?
            WHERE id = ?
            """,
            (
                product["original_price"],
                product["initial_stock"],
                now.isoformat(),
                next_drop_at,
                product["id"],
            ),
        )
        db.commit()
        return db.execute("SELECT * FROM products WHERE id = ?", (product["id"],)).fetchone()

    if (now - last_drop_at).total_seconds() < interval:
        return product

    current_price = max(
        product["floor_price"],
        product["current_price"] - product["drop_amount"],
    )
    updated_at = now.isoformat()
    next_drop_at = (now + timedelta(seconds=interval)).isoformat()

    db.execute(
        """
        UPDATE products
        SET current_price = ?, last_drop_at = ?, next_drop_at = ?
        WHERE id = ?
        """,
        (current_price, updated_at, next_drop_at, product["id"]),
    )
    if current_price != product["current_price"]:
        db.execute(
            "INSERT INTO price_history (product_id, price, changed_at) VALUES (?, ?, ?)",
            (product["id"], current_price, updated_at),
        )
    db.commit()
    return db.execute("SELECT * FROM products WHERE id = ?", (product["id"],)).fetchone()


def get_products_with_price_drop_logic(db):
    """Apply one overdue price/stock drop per product and return fresh rows."""
    products = db.execute("SELECT * FROM products ORDER BY id").fetchall()
    return [_sync_product(db, product) for product in products]


def sync_product(db, product_id):
    """Apply the same automatic drop logic to one product."""
    product = db.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
    return _sync_product(db, product) if product else None
