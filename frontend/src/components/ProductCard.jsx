/**
 * ProductCard.jsx
 *
 * Shows a product summary on the homepage grid.
 * Clicking "View Product" navigates to /products/:id.
 *
 * Props:
 *   product — product object from the API
 */

import { Link } from 'react-router-dom'
import Countdown from './Countdown'
import placeholderImage from '../assets/product-placeholder.svg'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

function discountPercent(original, current) {
  return Math.round(((original - current) / original) * 100)
}

function riskLabel(stock) {
  if (stock === 0) return { label: 'SOLD OUT', color: 'text-red-300', badgeColor: 'bg-red-400/10 text-red-300 border-red-400/20' }
  if (stock <= 2) return { label: 'HIGH RISK', color: 'text-red-300', badgeColor: 'bg-red-400/10 text-red-300 border-red-400/20' }
  if (stock <= 5) return { label: 'MEDIUM RISK', color: 'text-amber-300', badgeColor: 'bg-amber-300/10 text-amber-300 border-amber-300/20' }
  return { label: 'LOW RISK', color: 'text-emerald-300', badgeColor: 'bg-emerald-300/10 text-emerald-300 border-emerald-300/20' }
}

export default function ProductCard({ product, onAddToCart }) {
  const discount = discountPercent(product.original_price, product.current_price)
  const risk = riskLabel(product.stock)
  const atFloor = product.current_price <= product.floor_price
  const nextPrice = atFloor
    ? product.floor_price
    : product.current_price - product.drop_amount

  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[.035] transition duration-300 hover:-translate-y-1 hover:border-cyan-300/40 hover:bg-white/[.06] hover:shadow-[0_16px_50px_rgba(0,0,0,.25)]">
      {/* Product image */}
      <div className="relative aspect-[4/3] min-w-0 overflow-hidden bg-[#10141b]">
        <img
          src={product.image || placeholderImage}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
          onError={(event) => {
            event.currentTarget.onerror = null
            event.currentTarget.src = placeholderImage
          }}
        />
        {discount > 0 && (
          <span className="absolute top-3 left-3 max-w-[calc(100%-1.5rem)] overflow-hidden text-ellipsis whitespace-nowrap bg-amber-500 text-black text-xs font-bold px-2 py-0.5 rounded">
            {discount}% OFF
          </span>
        )}
        {product.stock === 0 && (
          <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
            <span className="rounded border border-red-300/30 bg-red-950/60 px-3 py-2 text-xs font-black tracking-[0.2em] text-red-200">SOLD OUT</span>
          </div>
        )}
      </div>

      {product.last_drop_at && product.drop_interval_seconds && (
        <div className="border-t border-white/10 px-4 py-3 text-[11px] uppercase tracking-wider text-slate-500">
          Next drop <span className="font-mono text-base font-bold tracking-normal text-cyan-300">
            <Countdown
              targetTime={product.next_drop_at || (
                new Date(product.last_drop_at).getTime() + product.drop_interval_seconds * 1000
              )}
              intervalSeconds={product.drop_interval_seconds}
              onExpire={() => window.dispatchEvent(new Event('products-refresh'))}
            />
          </span>
        </div>
      )}

      {/* Card body */}
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
        <h3 className="line-clamp-2 min-w-0 overflow-hidden font-display text-lg font-bold leading-tight text-white">
          {product.name}
        </h3>

        <p className="line-clamp-2 min-w-0 overflow-hidden text-xs leading-relaxed text-slate-500">
          {product.description}
        </p>

        {/* Prices */}
        <div className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-black text-cyan-300">
            {formatINR(product.current_price)}
          </span>
          <span className="text-xs text-slate-600 line-through">
            {formatINR(product.original_price)}
          </span>
        </div>

        {/* Stock */}
        <p className={`text-xs font-semibold ${risk.color}`}>
          {product.stock > 0 ? `${product.stock} left` : 'Sold out'}
        </p>

        <span className={`self-start rounded border px-2 py-1 text-[10px] font-bold tracking-wider ${risk.badgeColor}`}>
          {risk.label}
        </span>

        {atFloor && (
            <span className="self-start rounded border border-cyan-300/20 bg-cyan-300/10 px-2 py-1 text-[10px] font-semibold text-cyan-300">
            Floor price reached
          </span>
        )}

        {/* Next drop countdown */}
        {product.stock > 0 && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            {atFloor ? (
              <span>Lowest price reached</span>
            ) : (
              <span>Next target {formatINR(nextPrice)}</span>
            )}
          </div>
        )}

        {/* CTA */}
        <div className="mt-auto flex gap-2 pt-2">
          <Link to={`/products/${product.id}`} className="flex-1 rounded-xl border border-white/10 py-3 text-center text-xs font-bold text-white transition hover:border-white/30">View details</Link>
          <button disabled={product.stock === 0} onClick={() => onAddToCart(product)} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-[#071014] transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-red-400/20 disabled:text-red-200">{product.stock === 0 ? 'Sold out' : 'Add +'}</button>
        </div>
      </div>
    </article>
  )
}
