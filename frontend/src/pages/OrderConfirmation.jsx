/**
 * OrderConfirmation.jsx — Order success page
 *
 * Fetches the order by ID and shows what the customer paid,
 * how much they saved vs the original price, and the order reference.
 */

import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../api'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

export default function OrderConfirmation() {
  const { id } = useParams()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.getOrder(id)
      .then(setOrder)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-[#888]">
        Loading order…
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-red-400">
        {error || 'Order not found.'}
      </div>
    )
  }

  const saved = (order.original_price - order.price_paid) * order.quantity

  return (
    <main className="max-w-lg mx-auto px-6 py-16 text-center">
      {/* Success icon */}
      <div className="w-16 h-16 rounded-full bg-green-500/15 border border-green-500/30 flex items-center justify-center mx-auto mb-6">
        <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </div>

      <h1 className="text-3xl font-black text-[#f5f5f5] mb-2">Order Confirmed</h1>
      <p className="text-[#666] text-sm mb-8">
        Thank you, {order.customer_name}. Your order has been placed.
      </p>

      {/* Order card */}
      <div className="bg-[#111] border border-[#1f1f1f] rounded-xl p-6 text-left space-y-4 mb-8">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs text-[#555] uppercase tracking-wider">Product</p>
            <p className="font-semibold text-[#f5f5f5] mt-0.5">{order.product_name}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-[#555] uppercase tracking-wider">Qty</p>
            <p className="font-semibold text-[#f5f5f5] mt-0.5">{order.quantity}</p>
          </div>
        </div>

        <hr className="border-[#1f1f1f]" />

        <div className="flex justify-between items-center">
          <p className="text-sm text-[#888]">Price paid</p>
          <p className="text-2xl font-black text-amber-400">{formatINR(order.price_paid)}</p>
        </div>

        {saved > 0 && (
          <div className="flex justify-between items-center">
            <p className="text-sm text-[#888]">You saved</p>
            <p className="text-lg font-bold text-green-400">{formatINR(saved)}</p>
          </div>
        )}

        <hr className="border-[#1f1f1f]" />

        <div className="flex justify-between items-center">
          <p className="text-xs text-[#555]">Order ID</p>
          <p className="text-xs font-mono text-[#888]">PD{String(order.id).padStart(4, '0')}</p>
        </div>

        <div>
          <p className="text-xs text-[#555]">Delivery to</p>
          <p className="text-sm text-[#888] mt-0.5">
            {order.address}, {order.city} — {order.pincode}
          </p>
        </div>
      </div>

      <Link
        to="/"
        className="inline-block px-8 py-3 bg-[#1a1a1a] border border-[#2a2a2a] hover:border-[#444] text-[#f5f5f5] font-semibold text-sm rounded-xl transition-colors"
      >
        Continue Shopping
      </Link>
    </main>
  )
}
