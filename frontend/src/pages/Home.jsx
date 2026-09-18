/**
 * Home.jsx — Homepage
 *
 * Hero section + product grid sections computed from real API data.
 * Sections: Trending Drops, Ending Soon (≤3 stock), Biggest Drops.
 */

import { useState, useEffect } from 'react'
import { api } from '../api'
import ProductCard from '../components/ProductCard'

export default function Home({ setCart, searchQuery }) {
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

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const allProducts = products.filter((product) => {
    if (!normalizedQuery) return true
    return (product.name || '').toLowerCase().includes(normalizedQuery)
  })

  const savings = allProducts.reduce((sum, product) => sum + Math.max(0, product.original_price - product.current_price), 0)
  const activeDeals = allProducts.filter((product) => product.stock > 0 && product.current_price < product.original_price).length
  const floorReached = allProducts.filter((product) => product.current_price <= product.floor_price).length
  const inStock = allProducts.reduce((sum, product) => sum + product.stock, 0)

  function addToCart(product) {
    if (product.stock === 0) return
    setCart((prev) => {
      const existing = prev.find((item) => item.product_id === product.id)
      if (existing) {
        if (existing.quantity >= product.stock) return prev
        return prev.map((item) => item.product_id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
      }
      return [...prev, { product_id: product.id, name: product.name, image: product.image, display_price: product.current_price, original_price: product.original_price, quantity: 1 }]
    })
  }

  // Ending Soon: 1–3 stock remaining
  const endingSoon = allProducts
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
      <section className="relative overflow-hidden border-b border-white/10 px-5 pb-12 pt-14 sm:px-8 lg:pb-16 lg:pt-20">
        <div className="pointer-events-none absolute -right-24 top-0 h-80 w-80 rounded-full bg-cyan-300/10 blur-3xl" />
        <div className="mx-auto max-w-[1440px]">
          <div className="grid items-end gap-10 lg:grid-cols-[1.05fr_.95fr]">
            <div>
              <p className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.28em] text-cyan-300"><span className="pulse-dot" /> Live marketplace</p>
              <h1 className="max-w-3xl font-display text-5xl font-black leading-[.95] tracking-[-0.06em] text-white sm:text-7xl lg:text-[92px]">The price<br /><span className="text-cyan-300">keeps falling.</span></h1>
              <p className="mt-7 max-w-lg text-base leading-7 text-slate-400">Real-time drops on the pieces worth having. Catch the floor before someone else does.</p>
            </div>
            <div className="glass-panel relative p-5 sm:p-7">
              <div className="mb-6 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Platform pulse</span><span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">Live now</span></div>
              <div className="grid grid-cols-2 gap-y-7 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                <Stat label="Total savings" value={`₹${Math.round(savings).toLocaleString('en-IN')}`} accent="text-cyan-300" />
                <Stat label="Active deals" value={activeDeals} accent="text-white" />
                <Stat label="Floor reached" value={floorReached} accent="text-cyan-300" />
                <Stat label="Items in stock" value={inStock} accent="text-emerald-300" />
              </div>
            </div>
          </div>
          <div className="ticker mt-12"><div className="ticker-track">{[...allProducts, ...allProducts].map((product, index) => <span key={`${product.id}-${index}`} className="ticker-item"><i /> {product.name} <strong>₹{Math.round(product.current_price).toLocaleString('en-IN')}</strong> <b>↓ {Math.round(((product.original_price - product.current_price) / product.original_price) * 100)}%</b></span>)}</div></div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] space-y-16 px-5 py-12 sm:px-8 lg:py-16">

        {/* ── Trending Drops ─────────────────────────────────────── */}
        {trending.length > 0 && (
          <section>
            <SectionHeader title="Trending Drops" />
            <ProductGrid products={trending} setCart={addToCart} />
          </section>
        )}

        {/* ── Ending Soon ────────────────────────────────────────── */}
        {endingSoon.length > 0 && (
          <section>
            <SectionHeader
              title="Ending Soon"
              sub="Low stock — wait at your own risk."
            />
            <ProductGrid products={endingSoon} setCart={addToCart} />
          </section>
        )}

        {/* ── Biggest Drops ──────────────────────────────────────── */}
        {biggestDrops.length > 0 && (
          <section>
            <SectionHeader
              title="Biggest Drops"
              sub="Largest savings from original price."
            />
            <ProductGrid products={biggestDrops} setCart={addToCart} />
          </section>
        )}

        {products.length === 0 && (
          <p className="text-center text-[#888]">No products available right now.</p>
        )}
        {products.length > 0 && allProducts.length === 0 && (
          <p className="text-center text-slate-400">No products match “{searchQuery}”.</p>
        )}
      </div>
    </main>
  )
}

function SectionHeader({ title, sub }) {
  return (
    <div className="mb-6 flex items-end justify-between border-b border-white/10 pb-4">
      <div><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">Curated for you</p><h2 className="font-display text-3xl font-black tracking-[-0.04em] text-white">{title}</h2></div>
      {sub && <p className="hidden text-sm text-slate-500 sm:block">{sub}</p>}
    </div>
  )
}

function ProductGrid({ products, setCart }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} onAddToCart={setCart} />
      ))}
    </div>
  )
}

function Stat({ label, value, accent }) {
  return <div><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className={`mt-2 font-display text-2xl font-black ${accent}`}>{value}</p></div>
}
