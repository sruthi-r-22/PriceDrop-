/**
 * api.js — All fetch calls to the backend in one place.
 *
 * All requests go through Vite's /api proxy which forwards to FastAPI.
 * This file contains no business logic — only HTTP calls.
 */

const BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options)
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: 'Unknown error' }))
    throw new Error(body.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

export const api = {
  getProducts: () => request('/products'),

  getDebugState: () => request('/debug/state'),

  getProduct: (id) => request(`/products/${id}`),

  placeOrder: (data) =>
    request('/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),

  getOrder: (id) => request(`/orders/${id}`),

  addToWatchlist: (productId) =>
    request('/watchlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: productId }),
    }),

  getWatchlist: () => request('/watchlist'),
}
