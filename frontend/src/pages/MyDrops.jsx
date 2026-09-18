/**
 * MyDrops.jsx — Watchlist page
 *
 * Shows products the user is watching, with their current and floor prices.
 * Data comes from the backend /watchlist endpoint.
 */

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import Countdown from '../components/Countdown'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

export default function MyDrops() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  function refreshWatchlist() {
    api.getWatchlist()
      .then(setItems)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    refreshWatchlist()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-[#888]">
        Loading…
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-red-400">
        {error}
      </div>
    )
  }

  return (
    <main className="max-w-4xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-bold text-[#f5f5f5] mb-2">My Drops</h1>
      <p className="text-sm text-[#666] mb-8">Products you are watching.</p>

      {items.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-[#666] mb-6">No products watched yet.</p>
          <Link
            to="/"
            className="inline-block px-6 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl transition-colors text-sm"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((product) => {
            const atFloor = product.current_price <= product.floor_price
            const nextPrice = atFloor
              ? product.floor_price
              : product.current_price - product.drop_amount

            return (
              <div
                key={product.id}
                className="flex gap-4 bg-[#111] border border-[#1f1f1f] rounded-xl p-4 hover:border-[#2a2a2a] transition-colors"
              >
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-16 h-16 object-cover rounded-lg bg-[#0a0a0a] flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[#f5f5f5] text-sm">{product.name}</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-lg font-bold text-amber-400">
                      {formatINR(product.current_price)}
                    </span>
                    <span className="text-xs text-[#555]">
                      Floor: {formatINR(product.floor_price)}
                    </span>
                  </div>
                  {!atFloor && (
                    <p className="text-xs text-[#666] mt-1">
                      Next drop in{' '}
                      <span className="font-mono text-[#f5f5f5]">
                        <Countdown disabled={product.stock === 0} onExpire={refreshWatchlist} />
                      </span>
                      {' '}→ {formatINR(nextPrice)}
                    </p>
                  )}
                  {atFloor && (
                    <p className="text-xs text-[#555] mt-1">Lowest price reached.</p>
                  )}
                </div>
                <div className="flex-shrink-0 flex flex-col justify-between items-end">
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded ${
                      product.stock === 0
                        ? 'bg-red-500/15 text-red-400'
                        : product.stock <= 2
                        ? 'bg-red-500/10 text-red-400'
                        : 'bg-green-500/10 text-green-400'
                    }`}
                  >
                    {product.stock === 0 ? 'Sold out' : `${product.stock} left`}
                  </span>
                  <Link
                    to={`/products/${product.id}`}
                    className="text-xs text-amber-500 hover:text-amber-400 transition-colors"
                  >
                    View →
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </main>
  )
}
