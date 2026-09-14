/**
 * App.jsx — Root component
 *
 * Manages:
 *   - React Router routes
 *   - Cart state (stored in localStorage so it survives refreshes)
 *   - Navbar
 */

import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Link, NavLink } from 'react-router-dom'

import Home from './pages/Home'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import OrderConfirmation from './pages/OrderConfirmation'
import MyDrops from './pages/MyDrops'

// ── Cart persistence helpers ──────────────────────────────────────────────────

function loadCart() {
  try {
    const stored = localStorage.getItem('pricedrop_cart')
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

function saveCart(cart) {
  try {
    localStorage.setItem('pricedrop_cart', JSON.stringify(cart))
  } catch {
    // localStorage unavailable — cart will only persist in memory
  }
}

// ── Navbar ────────────────────────────────────────────────────────────────────

function Navbar({ cartCount }) {
  return (
    <nav className="sticky top-0 z-50 bg-[#0a0a0a]/90 backdrop-blur border-b border-[#1f1f1f]">
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="font-black text-lg tracking-tight text-[#f5f5f5] hover:text-amber-400 transition-colors">
          PRICE<span className="text-amber-400">DROP</span>
        </Link>

        {/* Nav links */}
        <div className="flex items-center gap-6 text-sm">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive ? 'text-amber-400 font-semibold' : 'text-[#888] hover:text-[#f5f5f5] transition-colors'
            }
          >
            Products
          </NavLink>
          <NavLink
            to="/drops"
            className={({ isActive }) =>
              isActive ? 'text-amber-400 font-semibold' : 'text-[#888] hover:text-[#f5f5f5] transition-colors'
            }
          >
            My Drops
          </NavLink>
          <NavLink
            to="/cart"
            className={({ isActive }) =>
              `relative flex items-center gap-1.5 transition-colors ${
                isActive ? 'text-amber-400 font-semibold' : 'text-[#888] hover:text-[#f5f5f5]'
              }`
            }
          >
            Cart
            {cartCount > 0 && (
              <span className="flex items-center justify-center w-4 h-4 rounded-full bg-amber-500 text-black text-[10px] font-black">
                {cartCount}
              </span>
            )}
          </NavLink>
        </div>
      </div>
    </nav>
  )
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const [cart, setCart] = useState(loadCart)

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    saveCart(cart)
  }, [cart])

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <Navbar cartCount={cartCount} />

        <div className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route
              path="/products/:id"
              element={<ProductDetail cart={cart} setCart={setCart} />}
            />
            <Route path="/cart" element={<Cart cart={cart} setCart={setCart} />} />
            <Route
              path="/checkout"
              element={<Checkout cart={cart} setCart={setCart} />}
            />
            <Route path="/orders/:id" element={<OrderConfirmation />} />
            <Route path="/drops" element={<MyDrops />} />
          </Routes>
        </div>

        <footer className="text-center text-xs text-neutral-500 py-4">
          WEB2CART - Full-Stack E-Commerce Challenge organized by BVRITH
        </footer>
      </div>
    </BrowserRouter>
  )
}
