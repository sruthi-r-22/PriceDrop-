"""
main.py — FastAPI application for PriceDrop.

Business logic lives here:
  - Timestamp-based price-drop synchronization
  - Stock validation and order creation
  - All REST endpoints

Price-drop rule:
  When a product endpoint is hit, the backend checks whether next_drop_at has
  passed. If it has, it applies as many drops as the elapsed time warrants,
  never going below floor_price, records each change in price_history, and
  updates next_drop_at in the database. The frontend always receives the
  authoritative, up-to-date product state.
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datetime import datetime, timezone, timedelta
from typing import Optional
import os
import sqlite3

from database import init_db, get_db
import crud

app = FastAPI(title="PriceDrop API")
DEBUG_PANEL_ENABLED = (
    os.getenv("PRICEDROP_ENV", "development").lower() != "production"
    and os.getenv("PRICEDROP_DEBUG_PANEL", "true").lower() == "true"
)

# Allow the Vite dev server to reach us
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Startup ───────────────────────────────────────────────────────────────────

@app.on_event("startup")
def startup():
    init_db()


# ── Helpers ───────────────────────────────────────────────────────────────────

def _sync_price(conn: sqlite3.Connection, product: sqlite3.Row) -> sqlite3.Row:
    """
    Check whether any price drops are overdue for a product and apply them.

    Logic:
      1. Parse next_drop_at as a UTC datetime.
      2. While next_drop_at <= now AND current_price > floor_price:
           - Subtract drop_amount (clamp at floor_price).
           - Advance next_drop_at by one drop_interval.
           - Record the new price in price_history.
      3. Persist changes to the database.
      4. Return a fresh Row for the product.

    This function is the ONLY place prices change. The frontend never writes
    prices — it always reads what the backend returns here.
    """
    return crud.sync_product(conn, product["id"])


def _product_to_dict(row: sqlite3.Row, history: list) -> dict:
    """Convert a sqlite3 Row + history list into a plain dict for JSON serialization."""
    seconds_until_next_drop = max(
        0,
        int((datetime.fromisoformat(row["next_drop_at"]) - datetime.now(timezone.utc)).total_seconds()),
    )
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"],
        "image": row["image"],
        "original_price": row["original_price"],
        "current_price": row["current_price"],
        "floor_price": row["floor_price"],
        "drop_amount": row["drop_amount"],
        "drop_interval": row["drop_interval"],
        "drop_interval_seconds": row["drop_interval_seconds"],
        "last_drop_at": row["last_drop_at"],
        "stock": row["stock"],
        "next_drop_at": row["next_drop_at"],
        "seconds_until_next_drop": seconds_until_next_drop,
        "wave_count": row["wave_count"],
        "created_at": row["created_at"],
        "price_history": history,
    }


def _get_history(conn: sqlite3.Connection, product_id: int) -> list:
    rows = conn.execute(
        "SELECT price, changed_at FROM price_history WHERE product_id = ? ORDER BY changed_at ASC",
        (product_id,),
    ).fetchall()
    return [{"price": r["price"], "changed_at": r["changed_at"]} for r in rows]


@app.get("/debug/state")
def get_debug_state():
    """Return a read-only SQLite snapshot for the local presentation panel."""
    if not DEBUG_PANEL_ENABLED:
        raise HTTPException(status_code=404, detail="Debug state is disabled")

    conn = get_db()
    products = crud.get_products_with_price_drop_logic(conn)
    product_rows = [
        {
            "id": product["id"],
            "name": product["name"],
            "current_price": product["current_price"],
            "stock": product["stock"],
            "wave_count": product["wave_count"],
        }
        for product in products
    ]
    orders = []
    for row in conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall():
        product = conn.execute(
            "SELECT name FROM products WHERE id = ?", (row["product_id"],)
        ).fetchone()
        orders.append({
            "id": row["id"],
            "product_id": row["product_id"],
            "product_name": product["name"] if product else "Unknown",
            "quantity": row["quantity"],
            "price_paid": row["price_paid"],
            "customer_name": row["customer_name"],
            "city": row["city"],
            "created_at": row["created_at"],
        })
    price_history = [
        {
            "id": row["id"],
            "product_id": row["product_id"],
            "price": row["price"],
            "changed_at": row["changed_at"],
        }
        for row in conn.execute(
            "SELECT * FROM price_history ORDER BY id DESC LIMIT 40"
        ).fetchall()
    ]
    conn.close()
    return {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "products": product_rows,
        "orders": orders,
        "price_history": price_history,
    }


# ── Product Endpoints ─────────────────────────────────────────────────────────

@app.get("/products")
def get_products():
    """Return all products with price synchronized to the current time."""
    conn = get_db()
    rows = crud.get_products_with_price_drop_logic(conn)
    result = []
    for row in rows:
        history = _get_history(conn, row["id"])
        result.append(_product_to_dict(row, history))
    conn.close()
    return result


@app.get("/products/{product_id}")
def get_product(product_id: int):
    """Return a single product with price synchronized to the current time."""
    conn = get_db()
    row = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Product not found")
    row = _sync_price(conn, row)
    history = _get_history(conn, row["id"])
    result = _product_to_dict(row, history)
    conn.close()
    return result


@app.get("/products/{product_id}/history")
def get_product_history(product_id: int):
    """Return the price history for a product."""
    conn = get_db()
    row = conn.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Product not found")
    history = _get_history(conn, product_id)
    conn.close()
    return history


# ── Order Endpoints ───────────────────────────────────────────────────────────

class OrderRequest(BaseModel):
    product_id: int
    quantity: int
    customer_name: str
    phone: str
    address: str
    city: str
    pincode: str


@app.post("/orders", status_code=201)
def create_order(req: OrderRequest):
    """
    Create an order.

    Steps:
      1. Sync the product price (so current_price is authoritative).
      2. Validate stock — reject if quantity > available stock.
      3. Record the order at the current (backend) price.
      4. Decrement stock.
      5. Return the full order details.

    The price stored in the order is ALWAYS taken from the database at this
    moment — never from anything the frontend sends.
    """
    if req.quantity < 1:
        raise HTTPException(status_code=400, detail="Quantity must be at least 1")

    conn = get_db()
    row = conn.execute("SELECT * FROM products WHERE id = ?", (req.product_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Product not found")

    # Always sync price before using it
    row = _sync_price(conn, row)

    stock = row["stock"]
    if stock <= 0:
        conn.close()
        raise HTTPException(status_code=400, detail="This product is sold out")
    if req.quantity > stock:
        conn.close()
        raise HTTPException(
            status_code=400,
            detail=f"Only {stock} unit{'s' if stock > 1 else ''} available",
        )

    # Use the live backend price — never trust the frontend price
    price_paid = row["current_price"]
    now = datetime.now(timezone.utc).isoformat()

    c = conn.cursor()
    c.execute(
        """
        INSERT INTO orders
            (product_id, quantity, price_paid, customer_name, phone,
             address, city, pincode, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            req.product_id, req.quantity, price_paid,
            req.customer_name, req.phone, req.address,
            req.city, req.pincode, now,
        ),
    )
    order_id = c.lastrowid

    # Decrement stock atomically so concurrent requests cannot oversell.
    c.execute(
        "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
        (req.quantity, req.product_id, req.quantity),
    )
    if c.rowcount != 1:
        conn.rollback()
        conn.close()
        raise HTTPException(status_code=400, detail="This product is out of stock")
    conn.commit()

    order = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    conn.close()

    return {
        "id": order["id"],
        "product_id": order["product_id"],
        "product_name": row["name"],
        "quantity": order["quantity"],
        "price_paid": order["price_paid"],
        "original_price": row["original_price"],
        "customer_name": order["customer_name"],
        "phone": order["phone"],
        "address": order["address"],
        "city": order["city"],
        "pincode": order["pincode"],
        "created_at": order["created_at"],
    }


@app.get("/orders/{order_id}")
def get_order(order_id: int):
    """Return an order with the product name."""
    conn = get_db()
    order = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    if not order:
        conn.close()
        raise HTTPException(status_code=404, detail="Order not found")
    product = conn.execute(
        "SELECT name, original_price FROM products WHERE id = ?", (order["product_id"],)
    ).fetchone()
    conn.close()
    return {
        "id": order["id"],
        "product_id": order["product_id"],
        "product_name": product["name"] if product else "Unknown",
        "quantity": order["quantity"],
        "price_paid": order["price_paid"],
        "original_price": product["original_price"] if product else 0,
        "customer_name": order["customer_name"],
        "phone": order["phone"],
        "address": order["address"],
        "city": order["city"],
        "pincode": order["pincode"],
        "created_at": order["created_at"],
    }


# ── Watchlist Endpoints ───────────────────────────────────────────────────────

class WatchRequest(BaseModel):
    product_id: int


@app.post("/watchlist", status_code=201)
def add_to_watchlist(req: WatchRequest):
    """Add a product to the watchlist. Silently ignores duplicates."""
    conn = get_db()
    row = conn.execute("SELECT id FROM products WHERE id = ?", (req.product_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Product not found")
    try:
        conn.execute(
            "INSERT INTO watchlist (product_id, added_at) VALUES (?, ?)",
            (req.product_id, datetime.now(timezone.utc).isoformat()),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        pass  # Already watching — that's fine
    conn.close()
    return {"message": "Added to watchlist"}


@app.get("/watchlist")
def get_watchlist():
    """Return all watched products with current (synced) state."""
    conn = get_db()
    watched = conn.execute(
        "SELECT product_id FROM watchlist ORDER BY added_at DESC"
    ).fetchall()
    result = []
    for w in watched:
        row = conn.execute(
            "SELECT * FROM products WHERE id = ?", (w["product_id"],)
        ).fetchone()
        if row:
            row = _sync_price(conn, row)
            result.append(_product_to_dict(row, []))
    conn.close()
    return result
