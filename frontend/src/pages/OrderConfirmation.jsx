/**
 * OrderConfirmation.jsx — Order success page
 *
 * Fetches the order by ID and shows what the customer paid,
 * how much they saved vs the original price, and the order reference.
 */

import { useState, useEffect } from 'react'
import { useParams, useLocation, Link } from 'react-router-dom'
import { api } from '../api'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

export default function OrderConfirmation() {
  const { id } = useParams()
  const location = useLocation()
  const passedOrders = location.state?.orders || []
  const [orders, setOrders] = useState(passedOrders)
  const [loading, setLoading] = useState(passedOrders.length === 0)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (passedOrders.length > 0) return

    api.getOrder(id)
      .then((order) => setOrders([order]))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [id, passedOrders.length])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-[#888]">
        Loading order…
      </div>
    )
  }

  if (error || orders.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-red-400">
        {error || 'Order not found.'}
      </div>
    )
  }

  const firstOrder = orders[0]
  const totalPaid = orders.reduce(
    (total, order) => total + order.price_paid * order.quantity,
    0
  )
  const saved = orders.reduce(
    (total, order) => total + (order.original_price - order.price_paid) * order.quantity,
    0
  )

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
        Thank you, {firstOrder.customer_name}. Your order has been placed.
      </p>

      {/* Order card */}
      <div className="bg-[#111] border border-[#1f1f1f] rounded-xl p-6 text-left space-y-4 mb-8">
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="flex justify-between items-start gap-4">
              <div className="min-w-0">
                <p className="font-semibold text-[#f5f5f5]">{order.product_name}</p>
                <p className="text-xs text-[#888] mt-1">Quantity: {order.quantity}</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-lg font-black text-amber-400">
                  {formatINR(order.price_paid * order.quantity)}
                </p>
                <p className="text-xs text-[#888]">{formatINR(order.price_paid)} each</p>
              </div>
            </div>
          ))}
        </div>

        <hr className="border-[#1f1f1f]" />

        <div className="flex justify-between items-center">
          <p className="text-sm text-[#888]">Total paid</p>
          <p className="text-2xl font-black text-amber-400">{formatINR(totalPaid)}</p>
        </div>

        {saved > 0 && (
          <div className="flex justify-between items-center">
            <p className="text-sm text-[#888]">You saved</p>
            <p className="text-lg font-bold text-green-400">{formatINR(saved)}</p>
          </div>
        )}

        <hr className="border-[#1f1f1f]" />

        <div className="flex justify-between items-center">
          <p className="text-xs text-[#555]">Order IDs</p>
          <p className="text-xs font-mono text-[#888]">
            {orders.map((order) => `PD${String(order.id).padStart(4, '0')}`).join(', ')}
          </p>
        </div>

        <div>
          <p className="text-xs text-[#555]">Delivery to</p>
          <p className="text-sm text-[#888] mt-0.5">
            {firstOrder.address}, {firstOrder.city} — {firstOrder.pincode}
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
