/**
 * Checkout.jsx — Checkout page
 *
 * Collects customer details and places one order per cart item.
 * The backend re-validates stock and uses its own current_price —
 * the frontend price stored in localStorage is NEVER sent to the server.
 *
 * If a cart has multiple products, separate orders are placed for each.
 * After all orders succeed, the cart is cleared and the full order list is
 * passed to the confirmation page.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

export default function Checkout({ cart, setCart }) {
  const navigate = useNavigate()

  const [form, setForm] = useState({
    customer_name: '',
    phone: '',
    address: '',
    city: '',
    pincode: '',
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState(null)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: undefined }))
  }

  function validate() {
    const errs = {}
    if (!form.customer_name.trim()) errs.customer_name = 'Full name is required.'
    if (!/^\d{10}$/.test(form.phone.trim())) errs.phone = 'Enter a valid 10-digit phone number.'
    if (!form.address.trim()) errs.address = 'Address is required.'
    if (!form.city.trim()) errs.city = 'City is required.'
    if (!/^\d{6}$/.test(form.pincode.trim())) errs.pincode = 'Enter a valid 6-digit pincode.'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setSubmitting(true)
    setServerError(null)

    try {
      // Place one order per cart item (backend validates stock + live price each time)
      const orders = []
      for (const item of cart) {
        const order = await api.placeOrder({
          product_id: item.product_id,
          quantity: item.quantity,
          ...form,
        })
        orders.push(order)
      }

      // Clear cart and show every purchased item on the confirmation page.
      setCart([])
      navigate(`/orders/${orders[0].id}`, { state: { orders } })
    } catch (err) {
      setServerError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const estimatedTotal = cart.reduce(
    (sum, item) => sum + item.display_price * item.quantity,
    0
  )

  if (cart.length === 0) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#f5f5f5] mb-4">Your cart is empty.</h1>
      </main>
    )
  }

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-bold text-[#f5f5f5] mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* ── Left: Form ──────────────────────────────────────────── */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <FormField
            label="Full Name"
            name="customer_name"
            value={form.customer_name}
            onChange={handleChange}
            error={errors.customer_name}
            placeholder="e.g. Sruth Sharma"
          />
          <FormField
            label="Phone"
            name="phone"
            value={form.phone}
            onChange={handleChange}
            error={errors.phone}
            placeholder="10-digit mobile number"
            inputMode="numeric"
          />
          <FormField
            label="Address"
            name="address"
            value={form.address}
            onChange={handleChange}
            error={errors.address}
            placeholder="Street address"
          />
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="City"
              name="city"
              value={form.city}
              onChange={handleChange}
              error={errors.city}
              placeholder="City"
            />
            <FormField
              label="Pincode"
              name="pincode"
              value={form.pincode}
              onChange={handleChange}
              error={errors.pincode}
              placeholder="6-digit pincode"
              inputMode="numeric"
            />
          </div>

          {serverError && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-sm text-red-400">
              {serverError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 bg-amber-500 hover:bg-amber-400 disabled:bg-amber-700 disabled:cursor-not-allowed text-black font-black text-sm rounded-xl transition-colors duration-150"
          >
            {submitting ? 'Placing Order…' : 'PLACE ORDER'}
          </button>
        </form>

        {/* ── Right: Order Summary ─────────────────────────────────── */}
        <div>
          <h2 className="text-sm font-semibold text-[#888] uppercase tracking-wider mb-4">
            Order Summary
          </h2>
          <div className="bg-[#111] border border-[#1f1f1f] rounded-xl overflow-hidden">
            {cart.map((item) => (
              <div key={item.product_id} className="flex gap-3 p-4 border-b border-[#1f1f1f] last:border-0">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-12 h-12 rounded-lg object-cover bg-[#0a0a0a] flex-shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#f5f5f5] truncate">{item.name}</p>
                  <p className="text-xs text-[#666]">Qty: {item.quantity}</p>
                </div>
                <p className="text-sm font-bold text-amber-400 flex-shrink-0">
                  {formatINR(item.display_price * item.quantity)}
                </p>
              </div>
            ))}
            <div className="p-4 flex justify-between items-center">
              <div>
                <p className="text-xs text-[#555]">Estimated total</p>
                <p className="text-xs text-[#444] mt-0.5">
                  Actual price charged is confirmed at order time by the backend.
                </p>
              </div>
              <p className="text-xl font-black text-amber-400">{formatINR(estimatedTotal)}</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

function FormField({ label, name, value, onChange, error, placeholder, inputMode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#888] uppercase tracking-wider mb-1.5">
        {label}
      </label>
      <input
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        inputMode={inputMode}
        className={`w-full bg-[#111] border rounded-xl px-4 py-3 text-sm text-[#f5f5f5] placeholder:text-[#444] outline-none focus:ring-1 focus:ring-amber-500 transition ${
          error ? 'border-red-500/60' : 'border-[#1f1f1f] focus:border-amber-500'
        }`}
      />
      {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
    </div>
  )
}
