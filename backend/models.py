"""
models.py — Simple dataclasses for typed API responses.

No ORM, no repositories, no abstractions.
These are plain Python containers used only for serialization.
"""

from dataclasses import dataclass, field
from typing import List, Optional


DEFAULT_DROP_INTERVAL_SECONDS = 45


@dataclass
class PriceHistoryEntry:
    price: float
    changed_at: str


@dataclass
class Product:
    id: int
    name: str
    description: str
    image: str
    original_price: float
    current_price: float
    floor_price: float
    drop_amount: float
    drop_interval: int      # seconds
    drop_interval_seconds: int
    last_drop_at: str       # ISO 8601 UTC timestamp
    stock: int
    next_drop_at: str       # ISO 8601 UTC
    created_at: str
    price_history: List[PriceHistoryEntry] = field(default_factory=list)


@dataclass
class Order:
    id: int
    product_id: int
    product_name: str
    quantity: int
    price_paid: float
    customer_name: str
    phone: str
    address: str
    city: str
    pincode: str
    created_at: str
