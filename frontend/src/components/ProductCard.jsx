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
  if (stock === 0) return { label: 'SOLD OUT', color: 'text-red-500', badgeColor: 'bg-red-500/15 text-red-400' }
  if (stock <= 2) return { label: 'High demand', color: 'text-red-400', badgeColor: 'bg-red-500/10 text-red-400' }
  if (stock <= 4) return { label: 'Limited stock', color: 'text-amber-400', badgeColor: 'bg-amber-500/10 text-amber-400' }
  return { label: `${stock} in stock`, color: 'text-green-400', badgeColor: 'bg-green-500/10 text-green-400' }
}

export default function ProductCard({ product }) {
  const discount = discountPercent(product.original_price, product.current_price)
  const risk = riskLabel(product.stock)
  const atFloor = product.current_price <= product.floor_price
  const nextPrice = atFloor
    ? product.floor_price
    : product.current_price - product.drop_amount

  return (
    <div className="group grid grid-cols-2 bg-[#111] border border-[#1f1f1f] rounded-xl overflow-hidden hover:border-[#333] transition-colors duration-200">
      {/* Product image */}
      <div className="relative col-start-1 row-start-1 min-w-0 overflow-hidden aspect-[4/3] bg-[#0a0a0a]">
        <img
          src={product.image || placeholderImage}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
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
            <span className="text-white font-bold text-lg tracking-widest">SOLD OUT</span>
          </div>
        )}
      </div>

      {product.last_drop_at && product.drop_interval_seconds && (
        <div className="col-start-1 row-start-2 px-4 pt-3 text-xs text-[#888]">
          Next drop in{' '}
          <span className="font-mono text-[#f5f5f5] font-semibold">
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
      <div className="col-start-2 row-start-1 row-span-2 min-w-0 flex flex-col flex-1 p-4 gap-3">
        <h3 className="min-w-0 overflow-hidden font-semibold text-[15px] text-[#f5f5f5] leading-snug line-clamp-2">
          {product.name}
        </h3>

        <p className="min-w-0 overflow-hidden text-xs text-[#888] leading-relaxed line-clamp-3">
          {product.description}
        </p>

        {/* Prices */}
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-amber-400">
            {formatINR(product.current_price)}
          </span>
          <span className="text-sm text-[#666] line-through">
            {formatINR(product.original_price)}
          </span>
        </div>

        {/* Stock */}
        <p className={`text-xs font-medium ${risk.color}`}>
          {product.stock > 0 ? `${product.stock} left` : 'Sold out'}
        </p>

        <span className={`self-start text-xs font-semibold px-2 py-0.5 rounded ${risk.badgeColor}`}>
          {risk.label}
        </span>

        {atFloor && (
          <span className="self-start text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-400">
            Floor price reached
          </span>
        )}

        {/* Next drop countdown */}
        {product.stock > 0 && (
          <div className="flex items-center gap-2 text-xs text-[#888]">
            {atFloor ? (
              <span className="text-[#555]">Lowest price reached</span>
            ) : (
              <span className="text-[#555]">→ {formatINR(nextPrice)}</span>
            )}
          </div>
        )}

        {/* CTA */}
        <Link
          to={`/products/${product.id}`}
          className="mt-auto block text-center text-sm font-semibold bg-[#1a1a1a] border border-[#2a2a2a] text-[#f5f5f5] py-2 rounded-lg hover:bg-amber-500 hover:border-amber-500 hover:text-black transition-colors duration-150"
        >
          View Product
        </Link>
      </div>
    </div>
  )
}
