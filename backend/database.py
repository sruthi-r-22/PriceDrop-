"""
database.py — SQLite setup and seed data for PriceDrop.

Uses Python's built-in sqlite3 — no ORM needed.
"""

import sqlite3
import os
from datetime import datetime, timezone, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), "pricedrop.db")
DEFAULT_DROP_INTERVAL_SECONDS = 15
DEFAULT_INITIAL_STOCK = {
    1: 15,
    2: 18,
    3: 16,
    4: 20,
}


def get_db():
    """Return a sqlite3 connection with row_factory set to Row (dict-like access)."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create tables if they don't exist, then seed demo products if the table is empty."""
    conn = get_db()
    c = conn.cursor()

    # Products table
    c.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            name            TEXT    NOT NULL,
            description     TEXT    NOT NULL,
            image           TEXT    NOT NULL,
            original_price  REAL    NOT NULL,
            current_price   REAL    NOT NULL,
            floor_price     REAL    NOT NULL,
            drop_amount     REAL    NOT NULL,
            drop_interval   INTEGER NOT NULL,  -- seconds between drops
            drop_interval_seconds INTEGER,
            stock           INTEGER NOT NULL,
            initial_stock   INTEGER,
            wave_count      INTEGER NOT NULL DEFAULT 1,
            last_drop_at    TEXT,
            next_drop_at    TEXT    NOT NULL,  -- ISO 8601 UTC timestamp
            created_at      TEXT    NOT NULL
        )
    """)

    columns = {row[1] for row in c.execute("PRAGMA table_info(products)").fetchall()}
    if "drop_interval_seconds" not in columns:
        c.execute("ALTER TABLE products ADD COLUMN drop_interval_seconds INTEGER")
    if "last_drop_at" not in columns:
        c.execute("ALTER TABLE products ADD COLUMN last_drop_at TEXT")
    if "initial_stock" not in columns:
        c.execute("ALTER TABLE products ADD COLUMN initial_stock INTEGER")
    if "wave_count" not in columns:
        c.execute("ALTER TABLE products ADD COLUMN wave_count INTEGER NOT NULL DEFAULT 1")
    now = datetime.now(timezone.utc)
    interval_migration_needed = c.execute(
        "SELECT 1 FROM products WHERE drop_interval_seconds IS NULL OR drop_interval_seconds != ? LIMIT 1",
        (DEFAULT_DROP_INTERVAL_SECONDS,),
    ).fetchone()
    stock_migration_needed = c.execute(
        "SELECT 1 FROM products WHERE initial_stock IS NULL OR initial_stock < 15 LIMIT 1"
    ).fetchone()
    c.execute(
        """
        UPDATE products
        SET drop_interval_seconds = ?,
            initial_stock = COALESCE(
                initial_stock,
                CASE id
                    WHEN 1 THEN 15
                    WHEN 2 THEN 18
                    WHEN 3 THEN 16
                    WHEN 4 THEN 20
                    ELSE MAX(stock, 15)
                END
            ),
            wave_count = COALESCE(wave_count, 1),
            last_drop_at = COALESCE(last_drop_at, ?)
        """,
        (DEFAULT_DROP_INTERVAL_SECONDS, now.isoformat()),
    )
    if interval_migration_needed or stock_migration_needed:
        c.execute(
            """
            UPDATE products
            SET initial_stock = CASE id
                WHEN 1 THEN 15
                WHEN 2 THEN 18
                WHEN 3 THEN 16
                WHEN 4 THEN 20
                ELSE MAX(initial_stock, 15)
            END
            """
        )
    if interval_migration_needed:
        next_drop = (now + timedelta(seconds=DEFAULT_DROP_INTERVAL_SECONDS)).isoformat()
        c.execute(
            "UPDATE products SET last_drop_at = ?, next_drop_at = ?, drop_interval = ?",
            (now.isoformat(), next_drop, DEFAULT_DROP_INTERVAL_SECONDS),
        )

    # Price history table — one row per price change
    c.execute("""
        CREATE TABLE IF NOT EXISTS price_history (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id  INTEGER NOT NULL,
            price       REAL    NOT NULL,
            changed_at  TEXT    NOT NULL,
            FOREIGN KEY (product_id) REFERENCES products(id)
        )
    """)

    # Orders table
    c.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id      INTEGER NOT NULL,
            quantity        INTEGER NOT NULL,
            price_paid      REAL    NOT NULL,
            customer_name   TEXT    NOT NULL,
            phone           TEXT    NOT NULL,
            address         TEXT    NOT NULL,
            city            TEXT    NOT NULL,
            pincode         TEXT    NOT NULL,
            created_at      TEXT    NOT NULL,
            FOREIGN KEY (product_id) REFERENCES products(id)
        )
    """)

    # Watchlist table
    c.execute("""
        CREATE TABLE IF NOT EXISTS watchlist (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id  INTEGER NOT NULL UNIQUE,
            added_at    TEXT    NOT NULL,
            FOREIGN KEY (product_id) REFERENCES products(id)
        )
    """)

    conn.commit()

    # Seed demo products only if table is empty
    count = c.execute("SELECT COUNT(*) FROM products").fetchone()[0]
    if count == 0:
        _seed_products(conn)
    else:
        _reset_catalog_wave_if_locked(conn)
    _seed_missing_luxury_products(conn)
    _seed_missing_trendy_products(conn)
    _apply_demo_risk_stocks(conn)
    _ensure_local_image_paths(conn)

    conn.close()


def _reset_catalog_wave_if_locked(conn):
    """Restart the complete catalog when every product is depleted or at floor."""
    total = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
    locked = conn.execute(
        """
        SELECT COUNT(*) FROM products
        WHERE stock <= 0 OR current_price <= floor_price
        """
    ).fetchone()[0]
    if total == 0 or locked != total:
        return

    now = datetime.now(timezone.utc)
    for product in conn.execute(
        "SELECT id, initial_stock, drop_interval_seconds FROM products"
    ).fetchall():
        next_drop = (now + timedelta(seconds=product["drop_interval_seconds"])).isoformat()
        conn.execute(
            """
            UPDATE products
            SET current_price = original_price,
                stock = initial_stock,
                wave_count = wave_count + 1,
                last_drop_at = ?,
                next_drop_at = ?
            WHERE id = ?
            """,
            (now.isoformat(), next_drop, product["id"]),
        )
    conn.commit()


def _ensure_local_image_paths(conn):
    """Keep persisted catalog images aligned with the bundled public assets."""
    image_paths = {
        "SonicBeat Headphones": "/assets/sonicbeat-headphones.jpg",
        "UrbanGlow Desk Lamp": "/assets/urbanglow-desk-lamp.jpg",
        "AeroFlex Backpack": "/assets/aeroflex-backpack.jpg",
        "PulseFit Smart Band": "/assets/pulsefit-smart-band.jpg",
        "Atelier Silk Pocket Square": "/assets/atelier-silk-pocket-square.jpg",
        "Horizon Titanium Pen": "/assets/horizon-titanium-pen.jpg",
        "Solstice Brass Incense Burner": "https://tse1.mm.bing.net/th/id/OIP.KnnjSXZyzG8fm0xJlfc_LgHaHa?r=0&rs=1&pid=ImgDetMain&o=7&rm=3",
        "Winter Beanie Hat": "https://i.pinimg.com/originals/da/8a/50/da8a50750c93ee870e61ba5b9cabb8ad.jpg",
        "Leather Valet Tray": "https://i.etsystatic.com/17871219/r/il/3f9171/2111762611/il_1588xN.2111762611_hn9e.jpg",
        "Echo Minimalist Flask": "https://shop.davincimedicalusa.com/cdn/shop/files/EchoFlaskHydrogenWaterBottleimage.png?v=1738070976",
    }
    for name, image_path in image_paths.items():
        conn.execute("UPDATE products SET image = ? WHERE name = ?", (image_path, name))
    conn.commit()


def _apply_demo_risk_stocks(conn):
    """Keep featured demo products at stock levels that show high risk."""
    stocks = {
        "AeroFlex Backpack": 3,
        "Nova Cashmere Beanie": 4,
        "Solid Brass Bookmark": 5,
    }
    for name, stock in stocks.items():
        conn.execute(
            """
            UPDATE products
            SET stock = ?, initial_stock = ?
            WHERE name = ? AND (initial_stock IS NULL OR initial_stock != ?)
            """,
            (stock, stock, name, stock),
        )
    conn.commit()


def _seed_products(conn):
    """Insert the demo products with a 45-second demo price-drop interval."""
    now = datetime.now(timezone.utc)
    next_drop = (now + timedelta(seconds=DEFAULT_DROP_INTERVAL_SECONDS)).isoformat()
    created = now.isoformat()

    products = [
        {
            "name": "SonicBeat Headphones",
            "description": (
                "Over-ear wireless headphones with 40-hour battery life, "
                "active noise cancellation, and a foldable design. Clear highs, "
                "deep bass — built for everyday use."
            ),
            "image": "/assets/sonicbeat-headphones.jpg",
            "original_price": 2499.0,
            "current_price": 2499.0,
            "floor_price": 1399.0,
            "drop_amount": 200.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 15,
            "initial_stock": 15,
            "wave_count": 1,
            "last_drop_at": now.isoformat(),
            "next_drop_at": next_drop,
            "created_at": created,
        },
        {
            "name": "UrbanGlow Desk Lamp",
            "description": (
                "Minimalist LED desk lamp with 5 colour temperatures and touch dimming. "
                "USB charging port built into the base. Ideal for study and work."
            ),
            "image": "/assets/urbanglow-desk-lamp.jpg",
            "original_price": 1899.0,
            "current_price": 1899.0,
            "floor_price": 999.0,
            "drop_amount": 100.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 18,
            "initial_stock": 18,
            "wave_count": 1,
            "last_drop_at": now.isoformat(),
            "next_drop_at": next_drop,
            "created_at": created,
        },
        {
            "name": "AeroFlex Backpack",
            "description": (
                "30-litre laptop backpack with padded shoulder straps, a dedicated "
                "15-inch laptop sleeve, and hidden anti-theft pocket. Water-resistant "
                "1000D nylon shell."
            ),
            "image": "/assets/aeroflex-backpack.jpg",
            "original_price": 2999.0,
            "current_price": 2999.0,
            "floor_price": 1699.0,
            "drop_amount": 200.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 3,
            "initial_stock": 3,
            "wave_count": 1,
            "last_drop_at": now.isoformat(),
            "next_drop_at": next_drop,
            "created_at": created,
        },
        {
            "name": "PulseFit Smart Band",
            "description": (
                "Fitness tracker with heart-rate monitoring, sleep tracking, "
                "10-day battery, and water resistance up to 50 metres. "
                "Compatible with Android and iOS."
            ),
            "image": "/assets/pulsefit-smart-band.jpg",
            "original_price": 3499.0,
            "current_price": 3499.0,
            "floor_price": 1999.0,
            "drop_amount": 200.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 20,
            "initial_stock": 20,
            "wave_count": 1,
            "last_drop_at": now.isoformat(),
            "next_drop_at": next_drop,
            "created_at": created,
        },
    ]

    c = conn.cursor()
    for p in products:
        c.execute(
            """
            INSERT INTO products
                (name, description, image, original_price, current_price,
                floor_price, drop_amount, drop_interval, drop_interval_seconds,
                stock, initial_stock, wave_count, last_drop_at, next_drop_at, created_at)
            VALUES
                (:name, :description, :image, :original_price, :current_price,
                 :floor_price, :drop_amount, :drop_interval, :drop_interval_seconds,
                 :stock, :initial_stock, :wave_count, :last_drop_at, :next_drop_at, :created_at)
            """,
            p,
        )
        product_id = c.lastrowid
        # Record the starting price in history
        c.execute(
            "INSERT INTO price_history (product_id, price, changed_at) VALUES (?, ?, ?)",
            (product_id, p["current_price"], created),
        )

    conn.commit()


def _seed_missing_luxury_products(conn):
    """Add the expanded luxury catalog to existing databases without duplicates."""
    now = datetime.now(timezone.utc)
    products = [
        {
            "name": "Atelier Silk Pocket Square",
            "description": "Hand-rolled pure mulberry silk pocket square featuring an archival geometric print.",
            "image": "/assets/atelier-silk-pocket-square.jpg",
            "original_price": 3299.0,
            "current_price": 1899.0,
            "floor_price": 1299.0,
            "drop_amount": 100.0,
            "drop_interval": 45,
            "drop_interval_seconds": 45,
            "stock": 25,
            "initial_stock": 25,
        },
        {
            "name": "Horizon Titanium Pen",
            "description": "Aerograde solid titanium barrel ballpoint pen with a magnetic cap and smooth German ink refill.",
            "image": "/assets/horizon-titanium-pen.jpg",
            "original_price": 8999.0,
            "current_price": 5499.0,
            "floor_price": 3799.0,
            "drop_amount": 200.0,
            "drop_interval": 50,
            "drop_interval_seconds": 50,
            "stock": 14,
            "initial_stock": 14,
        },
        {
            "name": "Solstice Brass Incense Burner",
            "description": "Heavyweight cast-brass sculptural incense holder designed to age gracefully with a living patina.",
            "image": "https://tse1.mm.bing.net/th/id/OIP.KnnjSXZyzG8fm0xJlfc_LgHaHa?r=0&rs=1&pid=ImgDetMain&o=7&rm=3",
            "original_price": 5499.0,
            "current_price": 3199.0,
            "floor_price": 2199.0,
            "drop_amount": 200.0,
            "drop_interval": 55,
            "drop_interval_seconds": 55,
            "stock": 18,
            "initial_stock": 18,
        },
        {
            "name": "Nova Cashmere Beanie",
            "description": "Ultra-soft 100% inner-mongolian cashmere ribbed knit beanie for lightweight warmth.",
            "image": "https://i.pinimg.com/originals/da/8a/50/da8a50750c93ee870e61ba5b9cabb8ad.jpg",
            "original_price": 6999.0,
            "current_price": 4299.0,
            "floor_price": 2899.0,
            "drop_amount": 200.0,
            "drop_interval": 60,
            "drop_interval_seconds": 60,
            "stock": 4,
            "initial_stock": 4,
        },
        {
            "name": "Zenith Leather Valet Tray",
            "description": "Structured vegetable-tanned leather catchall tray with snap-corner construction for everyday carry essentials.",
            "image": "https://i.etsystatic.com/17871219/r/il/3f9171/2111762611/il_1588xN.2111762611_hn9e.jpg",
            "original_price": 5999.0,
            "current_price": 3699.0,
            "floor_price": 2499.0,
            "drop_amount": 150.0,
            "drop_interval": 75,
            "drop_interval_seconds": 75,
            "stock": 12,
            "initial_stock": 12,
        },
        {
            "name": "Echo Minimalist Flask",
            "description": "Vacuum-insulated double-wall matte stainless steel pocket flask with a leakproof tethered cap.",
            "image": "/assets/echo-minimalist-flask.jpg",
            "original_price": 4499.0,
            "current_price": 2799.0,
            "floor_price": 1899.0,
            "drop_amount": 150.0,
            "drop_interval": 90,
            "drop_interval_seconds": 90,
            "stock": 20,
            "initial_stock": 20,
        },
    ]

    existing = {
        row[0] for row in conn.execute("SELECT name FROM products").fetchall()
    }
    new_products = []
    for product in products:
        if product["name"] in existing:
            continue
        product.update({
            "wave_count": 1,
            "last_drop_at": now.isoformat(),
            "next_drop_at": (now + timedelta(seconds=product["drop_interval_seconds"])).isoformat(),
            "created_at": now.isoformat(),
        })
        new_products.append(product)

    if not new_products:
        return

    c = conn.cursor()
    for product in new_products:
        c.execute(
            """
            INSERT INTO products
                (name, description, image, original_price, current_price,
                 floor_price, drop_amount, drop_interval, drop_interval_seconds,
                 stock, initial_stock, wave_count, last_drop_at, next_drop_at, created_at)
            VALUES
                (:name, :description, :image, :original_price, :current_price,
                 :floor_price, :drop_amount, :drop_interval, :drop_interval_seconds,
                 :stock, :initial_stock, :wave_count, :last_drop_at, :next_drop_at, :created_at)
            """,
            product,
        )
        c.execute(
            "INSERT INTO price_history (product_id, price, changed_at) VALUES (?, ?, ?)",
            (c.lastrowid, product["current_price"], product["created_at"]),
        )
    conn.commit()


def _seed_missing_trendy_products(conn):
    """Append the affordable trendy catalog without changing existing products."""
    now = datetime.now(timezone.utc)
    products = [
        {
            "name": "Titanium Smart Health Ring",
            "description": "Aerospace-grade titanium smart biometric ring tracking sleep, HRV, and daily activity with zero-subscription design.",
            "image": "https://www.colmi.info/cdn/shop/files/COLMI_R12_Smart_Ring_Black_5.jpg?v=1738749030&width=990",
            "original_price": 5999.0,
            "current_price": 3499.0,
            "floor_price": 2299.0,
            "drop_amount": 200.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 14,
            "initial_stock": 14,
        },
        {
            "name": "Minimalist Mechanical Desk Clock",
            "description": "Exposed skeleton gear desk clock crafted from solid brushed brass and black anodized aluminum.",
            "image": "https://accessworld.in/cdn/shop/files/retrovintagemechanicaldeskclock_4.jpg?v=1728980349&width=679",
            "original_price": 4499.0,
            "current_price": 2899.0,
            "floor_price": 1899.0,
            "drop_amount": 200.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 10,
            "initial_stock": 10,
        },
        {
            "name": "Shubman Gill Official Match Jersey",
            "description": "Premium breathable athletic-fit collector's edition match jersey featuring high-density team crest and moisture-wicking tech.",
            "image": "https://m.media-amazon.com/images/I/410sfXDBRhL._SX342_SY445_QL70_ML2_.jpg",
            "original_price": 3499.0,
            "current_price": 2199.0,
            "floor_price": 1499.0,
            "drop_amount": 200.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 22,
            "initial_stock": 22,
        },
        {
            "name": "Modular Magnetic Phone Stand",
            "description": "Weighted zinc-alloy desktop MagSafe stand with multi-axis smooth rotation and a sleek matte finish.",
            "image": "https://m.media-amazon.com/images/I/71se5g8gt5L._AC_SL1500_.jpg",
            "original_price": 2499.0,
            "current_price": 1499.0,
            "floor_price": 999.0,
            "drop_amount": 100.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 18,
            "initial_stock": 18,
        },
        {
            "name": "Solid Brass Bookmark",
            "description": "Hand-finished solid brass bookmark designed to develop a rich living patina over years of desk use.",
            "image": "https://5.imimg.com/data5/ANDROID/Default/2023/4/302342731/AK/KB/TB/6593478/product-jpeg-1000x1000.jpg",
            "original_price": 1499.0,
            "current_price": 799.0,
            "floor_price": 499.0,
            "drop_amount": 50.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 5,
            "initial_stock": 5,
        },
        {
            "name": "Ceramic Pour-Over Coffee Dripper",
            "description": "Matte-glazed Japanese ceramic cone dripper engineered with internal spiral ribs for optimal extraction flow.",
            "image": "https://img.ltwebstatic.com/images3_spmp/2024/11/29/23/17328572664d5d4166edb7fc6bdf223d18fe35a435_thumbnail_900x.webp",
            "original_price": 2899.0,
            "current_price": 1699.0,
            "floor_price": 1199.0,
            "drop_amount": 100.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 12,
            "initial_stock": 12,
        },
        {
            "name": "Charles Leclerc Ferrari Fan Edition Jersey",
            "description": "Premium motorsport-inspired fan edition jersey featuring high-performance breathable fabric and team sponsor graphics.",
            "image": "https://drivenby.co/cdn/shop/files/701227995-LEC.png?v=1719327102&width=480",
            "original_price": 3799.0,
            "current_price": 2399.0,
            "floor_price": 1599.0,
            "drop_amount": 200.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 16,
            "initial_stock": 16,
        },
        {
            "name": "Wool Felt Laptop Sleeve",
            "description": "Dense German merino wool felt and full-grain leather sleeve custom-molded for drop protection and slim profiling.",
            "image": "https://i.etsystatic.com/9299932/r/il/159d39/617663681/il_fullxfull.617663681_ijpu.jpg",
            "original_price": 2199.0,
            "current_price": 1299.0,
            "floor_price": 899.0,
            "drop_amount": 100.0,
            "drop_interval": DEFAULT_DROP_INTERVAL_SECONDS,
            "drop_interval_seconds": DEFAULT_DROP_INTERVAL_SECONDS,
            "stock": 20,
            "initial_stock": 20,
        },
    ]

    existing = {
        row[0] for row in conn.execute("SELECT name FROM products").fetchall()
    }
    new_products = []
    for product in products:
        if product["name"] in existing:
            continue
        product.update({
            "wave_count": 1,
            "last_drop_at": now.isoformat(),
            "next_drop_at": (now + timedelta(seconds=product["drop_interval_seconds"])).isoformat(),
            "created_at": now.isoformat(),
        })
        new_products.append(product)

    if not new_products:
        return

    c = conn.cursor()
    for product in new_products:
        c.execute(
            """
            INSERT INTO products
                (name, description, image, original_price, current_price,
                 floor_price, drop_amount, drop_interval, drop_interval_seconds,
                 stock, initial_stock, wave_count, last_drop_at, next_drop_at, created_at)
            VALUES
                (:name, :description, :image, :original_price, :current_price,
                 :floor_price, :drop_amount, :drop_interval, :drop_interval_seconds,
                 :stock, :initial_stock, :wave_count, :last_drop_at, :next_drop_at, :created_at)
            """,
            product,
        )
        c.execute(
            "INSERT INTO price_history (product_id, price, changed_at) VALUES (?, ?, ?)",
            (c.lastrowid, product["current_price"], product["created_at"]),
        )
    conn.commit()
