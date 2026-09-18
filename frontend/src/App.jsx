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
import IntroLoader from './components/IntroLoader'
import DebugState from './pages/DebugState'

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

function Navbar({ cartCount, searchQuery, onSearchChange }) {
  return (
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#090b10]/80 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[72px] max-w-[1440px] flex-wrap items-center gap-3 px-5 py-3 sm:flex-nowrap sm:px-8">
        {/* Logo */}
        <Link to="/" className="group flex items-center gap-3 font-display text-xl font-black tracking-[-0.04em] text-white">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-300 text-sm text-[#071014] shadow-[0_0_24px_rgba(103,232,249,.35)] transition-transform group-hover:rotate-6">↓</span>
          PRICE<span className="text-cyan-300">DROP</span>
        </Link>

        {/* Product search */}
        <label className="order-3 w-full min-w-0 sm:order-none sm:flex-1 sm:max-w-md">
          <span className="sr-only">Search products</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search products..."
            className="w-full rounded-xl border border-white/10 bg-white/[.05] px-4 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/60 focus:bg-white/[.08] focus:ring-1 focus:ring-cyan-300/30"
          />
        </label>

        {/* Nav links */}
        <div className="flex w-full items-center justify-between gap-3 text-xs font-semibold sm:ml-auto sm:w-auto sm:gap-5 sm:text-sm">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-white transition-colors'
            }
          >
            Products
          </NavLink>
          <NavLink
            to="/drops"
            className={({ isActive }) =>
              isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-white transition-colors'
            }
          >
            My Drops
          </NavLink>
          <NavLink
            to="/cart"
            className={({ isActive }) =>
              `relative flex items-center gap-1.5 transition-colors ${
                isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-white'
              }`
            }
          >
            Cart
            {cartCount > 0 && (
              <span className="flex items-center justify-center w-5 h-5 rounded-full bg-cyan-300 text-[#071014] text-[10px] font-black">
                {cartCount}
              </span>
            )}
          </NavLink>
          {import.meta.env.DEV && (
            <NavLink
              to="/debug"
              className={({ isActive }) => isActive ? 'text-cyan-300' : 'text-slate-500 hover:text-white transition-colors'}
            >
              Live State
            </NavLink>
          )}
        </div>
      </div>
    </nav>
  )
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const [cart, setCart] = useState(loadCart)
  const [searchQuery, setSearchQuery] = useState('')

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    saveCart(cart)
  }, [cart])

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <>
      <IntroLoader />
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-grid">
          <Navbar
            cartCount={cartCount}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />

          <div className="flex-1">
            <Routes>
              <Route
                path="/"
                element={<Home setCart={setCart} searchQuery={searchQuery} />}
              />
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
              {import.meta.env.DEV && <Route path="/debug" element={<DebugState />} />}
            </Routes>
          </div>

          <footer className="border-t border-white/10 px-5 py-8 text-center text-xs tracking-wide text-slate-500">
            WEB2CART - Full-Stack E-Commerce Challenge organized by BVRITH
          </footer>
        </div>
      </BrowserRouter>
    </>
  )
}
