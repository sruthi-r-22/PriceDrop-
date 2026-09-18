import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'

function formatINR(amount) {
  return '₹' + Math.round(amount).toLocaleString('en-IN')
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export default function DebugState() {
  const [state, setState] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refresh = useCallback(() => {
    setLoading(true)
    api.getDebugState()
      .then((data) => {
        setState(data)
        setError(null)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  if (loading && !state) {
    return <div className="flex min-h-[60vh] items-center justify-center text-slate-400">Loading live state...</div>
  }

  if (error && !state) {
    return <div className="flex min-h-[60vh] items-center justify-center text-red-400">Unable to load debug state: {error}</div>
  }

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-cyan-300">Local development view</p>
          <h1 className="font-display text-4xl font-black tracking-[-0.04em] text-white">Live database state</h1>
          <p className="mt-2 text-sm text-slate-400">Read-only snapshot of the SQLite-backed marketplace.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">Updated {formatTime(state.updated_at)}</span>
          <button onClick={refresh} className="rounded-xl bg-cyan-300 px-4 py-2.5 text-xs font-black text-[#071014] transition hover:bg-cyan-200">
            Refresh state
          </button>
        </div>
      </div>

      {error && <p className="mb-5 text-sm text-red-400">Refresh failed: {error}</p>}

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Metric label="Products" value={state.products.length} />
        <Metric label="Orders" value={state.orders.length} />
        <Metric label="Price events" value={state.price_history.length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <StateTable title="Products" columns={['Product', 'Price', 'Stock', 'Wave']}>
          {state.products.map((product) => (
            <tr key={product.id}>
              <Cell accent>{product.name}</Cell>
              <Cell>{formatINR(product.current_price)}</Cell>
              <Cell>{product.stock}</Cell>
              <Cell>#{product.wave_count}</Cell>
            </tr>
          ))}
        </StateTable>

        <StateTable title="Orders" columns={['Product', 'Qty', 'Paid', 'Created']}>
          {state.orders.map((order) => (
            <tr key={order.id}>
              <Cell accent>{order.product_name}</Cell>
              <Cell>{order.quantity}</Cell>
              <Cell>{formatINR(order.price_paid)}</Cell>
              <Cell>{formatTime(order.created_at)}</Cell>
            </tr>
          ))}
        </StateTable>

        <StateTable title="Recent price history" columns={['Product ID', 'Price', 'Changed']}>
          {state.price_history.map((item) => (
            <tr key={item.id}>
              <Cell accent>Product #{item.product_id}</Cell>
              <Cell>{formatINR(item.price)}</Cell>
              <Cell>{formatTime(item.changed_at)}</Cell>
            </tr>
          ))}
        </StateTable>
      </div>

      <Link to="/" className="mt-8 inline-block text-sm font-semibold text-cyan-300 hover:text-cyan-200">← Back to storefront</Link>
    </main>
  )
}

function Metric({ label, value }) {
  return <div className="rounded-2xl border border-white/10 bg-white/[.04] p-5"><p className="text-xs uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 font-display text-3xl font-black text-cyan-300">{value}</p></div>
}

function StateTable({ title, columns, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[.035]">
      <h2 className="border-b border-white/10 px-5 py-4 font-display text-lg font-bold text-white">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-5 py-3 text-[10px] uppercase tracking-wider text-slate-500">{column}</th>)}</tr></thead>
          <tbody className="divide-y divide-white/5">{children}</tbody>
        </table>
      </div>
    </section>
  )
}

function Cell({ children, accent = false }) {
  return <td className={`whitespace-nowrap px-5 py-3 ${accent ? 'font-semibold text-cyan-300' : 'text-slate-300'}`}>{children}</td>
}