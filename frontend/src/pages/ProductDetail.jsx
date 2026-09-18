/**
 * ProductDetail.jsx — Full product page
 *
 * Shows: image, description, prices, countdown,
 * risk indicator, BUY NOW (→ checkout), ADD TO CART, WATCH PRICE.
 *
 * Price-drop sync:
 *   When the countdown hits zero, the component re-fetches the product
 *   from the backend, which runs _sync_price() and returns the updated
 *   state. The frontend never changes prices itself.
 */

import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api'
import Countdown from '../components/Countdown'
import placeholderImage from '../assets/product-placeholder.svg'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

function discountPercent(original, current) {
  return Math.round(((original - current) / original) * 100)
}

function RiskIndicator({ stock }) {
  if (stock === 0) {
    return <Badge color="red">Sold out</Badge>
  }
  if (stock <= 5) {
    return (
      <div>
        <Badge color="red">High Risk</Badge>
        <p className="text-xs text-[#888] mt-1">Buy now or risk losing it.</p>
      </div>
    )
  }
  return (
    <div>
      <Badge color="green">Low Risk</Badge>
      <p className="text-xs text-[#888] mt-1">Waiting may be worth it.</p>
    </div>
  )
}

function Badge({ color, children }) {
  const colors = {
    red:   'bg-red-500/15 text-red-400 border-red-500/30',
    cyan:  'bg-cyan-300/10 text-cyan-300 border-cyan-300/30',
    green: 'bg-green-500/15 text-green-400 border-green-500/30',
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold border ${colors[color]}`}>
      {children}
    </span>
  )
}

export default function ProductDetail({ cart, setCart }) {
  const { id } = useParams()
  const navigate = useNavigate()

  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [watchMsg, setWatchMsg] = useState(null)
  const [qty, setQty] = useState(1)

  const fetchProduct = useCallback(() => {
    api.getProduct(id)
      .then((data) => {
        setProduct(data)
        setError(null)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    fetchProduct()
  }, [fetchProduct])

  // Called by Countdown when timer hits zero — re-fetch to get updated price
  function handleCountdownExpire() {
    api.getProducts()
      .then((products) => {
        const refreshedProduct = products.find((item) => String(item.id) === String(id))
        if (refreshedProduct) setProduct(refreshedProduct)
      })
      .catch((err) => setError(err.message))
  }

  function addToCart(product, quantity) {
    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === product.id)
      if (existing) {
        return prev.map((item) =>
          item.product_id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        )
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          image: product.image,
          display_price: product.current_price, // display only — re-validated at checkout
          original_price: product.original_price,
          quantity,
        },
      ]
    })
  }

  function handleAddToCart() {
    if (!product || product.stock === 0) return
    addToCart(product, qty)
    // Brief confirmation without alert()
    const btn = document.getElementById('add-to-cart-btn')
    if (btn) {
      btn.textContent = 'Added!'
      setTimeout(() => { btn.textContent = 'ADD TO CART' }, 1500)
    }
  }

  function handleBuyNow() {
    if (!product || product.stock === 0) return
    addToCart(product, qty)
    navigate('/checkout')
  }

  async function handleWatch() {
    try {
      await api.addToWatchlist(product.id)
      setWatchMsg('Watching this product.')
    } catch {
      setWatchMsg('Already watching.')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-[#888]">
        Loading…
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-red-400">
        {error || 'Product not found.'}
      </div>
    )
  }

  const discount = discountPercent(product.original_price, product.current_price)
  const atFloor = product.current_price <= product.floor_price
  const nextPrice = atFloor ? product.floor_price : product.current_price - product.drop_amount
  const soldOut = product.stock === 0

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">

        {/* ── Left: Image ─────────────────────────────────────────── */}
        <div className="min-w-0 bg-[#111] border border-[#1f1f1f] rounded-xl overflow-hidden aspect-square">
          <img
            src={product.image || placeholderImage}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={(event) => {
              event.currentTarget.onerror = null
              event.currentTarget.src = placeholderImage
            }}
          />
        </div>

        {/* ── Right: Details ──────────────────────────────────────── */}
        <div className="min-w-0 flex flex-col gap-6">

          {/* Name */}
          <div>
            <h1 className="text-3xl font-bold text-[#f5f5f5] leading-tight">
              {product.name}
            </h1>
            <p className="text-sm text-[#888] mt-2 leading-relaxed">
              {product.description}
            </p>
          </div>

          {/* Prices */}
          <div className="flex items-baseline gap-3">
            <span className="text-4xl font-black text-cyan-300">
              {formatINR(product.current_price)}
            </span>
            <span className="text-lg text-[#555] line-through">
              {formatINR(product.original_price)}
            </span>
            {discount > 0 && (
              <span className="text-sm font-bold text-cyan-300 bg-cyan-300/10 px-2 py-0.5 rounded">
                {discount}% OFF
              </span>
            )}
          </div>

          {/* Floor price */}
          <p className="text-xs text-[#555]">
            Floor price: <span className="text-[#888]">{formatINR(product.floor_price)}</span>
            {' '}— price will never go below this.
          </p>

          {product.last_drop_at && product.drop_interval_seconds && (
            <div className="bg-[#111] border border-[#1f1f1f] rounded-xl p-4">
              <p className="text-xs text-[#666] uppercase tracking-wider mb-2">
                Next price drop in
              </p>
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-black font-mono text-[#f5f5f5]">
                  <Countdown
                    disabled={product.stock === 0}
                    onExpire={handleCountdownExpire}
                  />
                </span>
                <span className="text-sm text-[#666]">
                  → possible next price:{' '}
                  <span className="text-cyan-300 font-semibold">
                    {formatINR(nextPrice)}
                  </span>
                </span>
              </div>
            </div>
          )}

          <hr className="border-[#1f1f1f]" />

          {/* Stock + Risk */}
          <div className="flex items-start gap-8">
            <div>
              <p className="text-xs text-[#666] uppercase tracking-wider mb-1">Stock</p>
              <p className={`text-lg font-bold ${soldOut ? 'text-red-400' : 'text-[#f5f5f5]'}`}>
                {soldOut ? 'SOLD OUT' : `${product.stock} left`}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#666] uppercase tracking-wider mb-1">Availability</p>
              <RiskIndicator stock={product.stock} />
            </div>
          </div>
          {soldOut && (
            <span className="self-start rounded border border-red-300/30 bg-red-950/60 px-3 py-1.5 text-xs font-black tracking-[0.16em] text-red-200">
              OUT OF STOCK
            </span>
          )}

          {/* Quantity + Actions */}
          <div className="flex flex-col gap-3">
              {!soldOut && (
              <div className="flex items-center gap-3">
                <label className="text-xs text-[#666] uppercase tracking-wider">Qty</label>
                <div className="flex items-center border border-[#2a2a2a] rounded-lg overflow-hidden">
                  <button
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3 py-1.5 text-[#888] hover:text-white hover:bg-[#1a1a1a] transition-colors"
                  >
                    −
                  </button>
                  <span className="px-4 py-1.5 text-sm font-semibold text-[#f5f5f5] min-w-[2.5rem] text-center">
                    {qty}
                  </span>
                  <button
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                    className="px-3 py-1.5 text-[#888] hover:text-white hover:bg-[#1a1a1a] transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>
              )}

              <button
                onClick={handleBuyNow}
                disabled={soldOut}
                className="w-full rounded-xl bg-white py-3 text-sm font-medium text-slate-950 transition-colors duration-150 hover:bg-slate-200 disabled:cursor-not-allowed disabled:bg-red-400/20 disabled:text-red-200"
              >
                {soldOut ? 'Out of Stock' : 'BUY NOW'}
              </button>

              <button
                id="add-to-cart-btn"
                onClick={handleAddToCart}
                disabled={soldOut}
                className="w-full py-3 bg-[#1a1a1a] border border-[#2a2a2a] hover:border-[#444] text-[#f5f5f5] font-semibold text-sm rounded-xl transition-colors duration-150 disabled:cursor-not-allowed disabled:border-red-400/20 disabled:text-red-200"
              >
                {soldOut ? 'Out of Stock' : 'ADD TO CART'}
              </button>

              <button
                onClick={handleWatch}
                className="w-full py-2.5 text-xs text-[#666] hover:text-[#888] transition-colors"
              >
                {watchMsg ?? 'WATCH PRICE'}
              </button>
          </div>
        </div>
      </div>

    </main>
  )
}
