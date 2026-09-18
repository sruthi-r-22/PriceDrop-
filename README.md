# PriceDrop

> **Buy now. Or wait and risk it.**

A full-stack e-commerce hackathon project where product prices fall on a schedule while stock is limited. Customers decide: buy now at the current price, or wait for a lower price and risk the product selling out.

---

## Tech Stack

| Layer    | Technology               |
|----------|--------------------------|
| Frontend | React + Vite + Tailwind CSS |
| Backend  | Python + FastAPI         |
| Database | SQLite (built-in)        |

---

## Running the Project

### 1. Start the Backend

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

The backend creates `pricedrop.db` and seeds demo products automatically on first run.

### 2. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

### 3. Inspect Live Database State

While the Vite dev server is running, open [http://localhost:5173/debug](http://localhost:5173/debug), or click **Live State** in the header. The read-only panel shows current products, orders, and recent price-history rows from SQLite. Use **Refresh state** during a presentation after placing an order or waiting for a price drop.

The panel is included only in Vite development builds. The backend snapshot endpoint is disabled when `PRICEDROP_ENV=production` or `PRICEDROP_DEBUG_PANEL=false`.

---

## Demo Products

| Product               | Start Price | Floor Price | Drop    | Interval | Stock |
|-----------------------|------------|-------------|---------|----------|-------|
| SonicBeat Headphones  | ₹1,999     | ₹1,399      | ₹200    | 60s      | 3     |
| UrbanGlow Desk Lamp   | ₹1,499     | ₹999        | ₹100    | 60s      | 5     |
| AeroFlex Backpack     | ₹2,299     | ₹1,699      | ₹200    | 90s      | 4     |
| PulseFit Smart Band   | ₹2,799     | ₹1,999      | ₹200    | 90s      | 2     |

> **Demo tip:** To reset prices and stock, stop the backend, delete `backend/pricedrop.db`, and restart. Fresh products will be seeded.

---

## How the Price-Drop Works

1. Every product has a `next_drop_at` UTC timestamp stored in SQLite.
2. When any product endpoint is called, the backend checks if `next_drop_at` has passed.
3. If it has, it applies all overdue drops (loop until now < next_drop_at or price == floor).
4. Each drop is recorded in `price_history`.
5. `next_drop_at` advances by `drop_interval` seconds.
6. The updated product is returned to the frontend.

The frontend **never changes prices**. It only displays what the backend returns.

---

## Key Design Decisions

- **Backend is source of truth** — prices, stock, and timestamps are only written by the backend.
- **Countdown accuracy** — computed as `nextDropAt - Date.now()` on every tick, never a decremented counter.
- **Live price at checkout** — `POST /orders` uses `current_price` from the DB, ignores any price from the frontend.
- **Stock only decrements on successful order** — never because of a timer or page refresh.
- **Oversell prevention** — backend rejects orders where quantity > available stock.
