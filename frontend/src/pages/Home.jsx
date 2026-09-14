/**
 * Home.jsx — Homepage
 *
 * Hero section + product grid sections computed from real API data.
 * Sections: Trending Drops, Ending Soon (≤3 stock), Biggest Drops.
 */

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import ProductCard from '../components/ProductCard'

export default function Home() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const refreshProducts = () => api.getProducts()
      .then(setProducts)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))

    refreshProducts()
    window.addEventListener('products-refresh', refreshProducts)
    return () => window.removeEventListener('products-refresh', refreshProducts)
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-[#888]">
        Loading products…
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-red-400">
        Unable to connect to the server. Make sure the backend is running.
      </div>
    )
  }

  // ── Section logic — based on real data ──────────────────────────────
  const allProducts = products

  // Ending Soon: 1–3 stock remaining
  const endingSoon = products
    .filter((p) => p.stock > 0 && p.stock <= 3)
    .sort((a, b) => a.stock - b.stock)

  // Biggest Drops: largest absolute savings
  const biggestDrops = [...allProducts]
    .sort((a, b) => (b.original_price - b.current_price) - (a.original_price - a.current_price))
    .slice(0, 4)

  // Trending: all available products (headline section)
  const trending = allProducts

  return (
    <main>
      {/* ── Hero ──────────────────────────────────────────────────── */}
      <section className="border-b border-[#1f1f1f] px-6 py-20 text-center">
        <p className="text-xs uppercase tracking-[0.25em] text-[#888] mb-4">
          Limited stock. Falling prices.
        </p>
        <h1 className="text-5xl md:text-7xl font-black tracking-tight text-[#f5f5f5] mb-4">
          PRICE DROP
        </h1>
        <p className="text-lg md:text-xl text-[#888] font-light mb-6">
          Buy now. Or wait and risk it.
        </p>
        <p className="text-sm text-[#555] max-w-md mx-auto">
          Watch prices fall. Decide when the deal is worth the risk.
        </p>
      </section>

      <div className="max-w-6xl mx-auto px-6 py-12 space-y-16">

        {/* ── Trending Drops ─────────────────────────────────────── */}
        {trending.length > 0 && (
          <section>
            <SectionHeader title="Trending Drops" />
            <ProductGrid products={trending} />
          </section>
        )}

        {/* ── Ending Soon ────────────────────────────────────────── */}
        {endingSoon.length > 0 && (
          <section>
            <SectionHeader
              title="Ending Soon"
              sub="Low stock — wait at your own risk."
            />
            <ProductGrid products={endingSoon} />
          </section>
        )}

        {/* ── Biggest Drops ──────────────────────────────────────── */}
        {biggestDrops.length > 0 && (
          <section>
            <SectionHeader
              title="Biggest Drops"
              sub="Largest savings from original price."
            />
            <ProductGrid products={biggestDrops} />
          </section>
        )}

        {products.length === 0 && (
          <p className="text-center text-[#888]">No products available right now.</p>
        )}
      </div>
    </main>
  )
}

function SectionHeader({ title, sub }) {
  return (
    <div className="mb-6">
      <h2 className="text-xl font-bold text-[#f5f5f5]">{title}</h2>
      {sub && <p className="text-sm text-[#666] mt-1">{sub}</p>}
    </div>
  )
}

function ProductGrid({ products }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}
