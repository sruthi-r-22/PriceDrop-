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
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#090b10]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-5 sm:px-8">
        {/* Logo */}
        <Link to="/" className="group flex items-center gap-3 font-display text-xl font-black tracking-[-0.04em] text-white">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-300 text-sm text-[#071014] shadow-[0_0_24px_rgba(103,232,249,.35)] transition-transform group-hover:rotate-6">↓</span>
          PRICE<span className="text-cyan-300">DROP</span>
        </Link>

        {/* Nav links */}
        <div className="flex items-center gap-5 text-sm font-semibold">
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
    <>
      <IntroLoader />
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-grid">
          <Navbar cartCount={cartCount} />

          <div className="flex-1">
            <Routes>
              <Route path="/" element={<Home setCart={setCart} />} />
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

          <footer className="border-t border-white/10 px-5 py-8 text-center text-xs tracking-wide text-slate-500">
            WEB2CART - Full-Stack E-Commerce Challenge organized by BVRITH
          </footer>
        </div>
      </BrowserRouter>
    </>
  )
}
