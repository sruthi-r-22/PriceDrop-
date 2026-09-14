/**
 * Cart.jsx — Shopping cart page
 *
 * Cart items are stored in localStorage (managed by App.jsx).
 * Prices shown here are display-only — the actual price is re-validated
 * by the backend when the order is placed at checkout.
 */

import { Link, useNavigate } from 'react-router-dom'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

export default function Cart({ cart, setCart }) {
  const navigate = useNavigate()

  function removeItem(productId) {
    setCart((prev) => prev.filter((item) => item.product_id !== productId))
  }

  function updateQty(productId, newQty) {
    if (newQty < 1) return
    setCart((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, quantity: newQty } : item
      )
    )
  }

  const total = cart.reduce((sum, item) => sum + item.display_price * item.quantity, 0)

  if (cart.length === 0) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#f5f5f5] mb-4">Your cart is empty.</h1>
        <p className="text-[#888] mb-8">Add a product to get started.</p>
        <Link
          to="/"
          className="inline-block px-6 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl transition-colors"
        >
          Browse Products
        </Link>
      </main>
    )
  }

  return (
    <main className="max-w-4xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-bold text-[#f5f5f5] mb-8">Cart</h1>

      <div className="space-y-4 mb-8">
        {cart.map((item) => (
          <div
            key={item.product_id}
            className="flex gap-4 bg-[#111] border border-[#1f1f1f] rounded-xl p-4"
          >
            {/* Image */}
            <div className="w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 bg-[#0a0a0a]">
              <img
                src={item.image}
                alt={item.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[#f5f5f5] text-sm truncate">{item.name}</p>
              <p className="text-xs text-[#555] mt-0.5">
                Price shown at add-to-cart time — will be re-validated at checkout.
              </p>
              <p className="text-amber-400 font-bold mt-1">
                {formatINR(item.display_price)}
              </p>
            </div>

            {/* Qty controls */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => updateQty(item.product_id, item.quantity - 1)}
                className="w-7 h-7 flex items-center justify-center border border-[#2a2a2a] rounded text-[#888] hover:text-white hover:bg-[#1a1a1a] transition-colors text-sm"
              >
                −
              </button>
              <span className="text-sm font-semibold text-[#f5f5f5] w-5 text-center">
                {item.quantity}
              </span>
              <button
                onClick={() => updateQty(item.product_id, item.quantity + 1)}
                className="w-7 h-7 flex items-center justify-center border border-[#2a2a2a] rounded text-[#888] hover:text-white hover:bg-[#1a1a1a] transition-colors text-sm"
              >
                +
              </button>
            </div>

            {/* Subtotal + remove */}
            <div className="text-right flex-shrink-0 flex flex-col justify-between">
              <p className="text-sm font-bold text-[#f5f5f5]">
                {formatINR(item.display_price * item.quantity)}
              </p>
              <button
                onClick={() => removeItem(item.product_id)}
                className="text-xs text-[#555] hover:text-red-400 transition-colors mt-2"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="bg-[#111] border border-[#1f1f1f] rounded-xl p-5 flex justify-between items-center mb-6">
        <div>
          <p className="text-xs text-[#666] uppercase tracking-wider">Estimated Total</p>
          <p className="text-2xl font-black text-amber-400 mt-0.5">{formatINR(total)}</p>
          <p className="text-xs text-[#555] mt-1">
            Final price will be confirmed at checkout based on live prices.
          </p>
        </div>
        <button
          onClick={() => navigate('/checkout')}
          className="px-8 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm rounded-xl transition-colors duration-150"
        >
          CHECKOUT
        </button>
      </div>
    </main>
  )
}
