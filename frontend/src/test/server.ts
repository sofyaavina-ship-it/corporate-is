import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

export const server = setupServer(
  http.get('*/api/catalog/categories/', () => HttpResponse.json([{ id: 1, name: 'Техника', slug: 'tech', parent: null }])),
  http.get('*/api/catalog/products/', () => HttpResponse.json({ count: 1, next: null, previous: null, results: [{ id: 1, name: 'Ноутбук', slug: 'notebook', sku: 'NB-1', category: { id: 1, name: 'Техника', slug: 'tech', parent: null }, price: '50000.00', old_price: null, discount_percent: 0, stock: 3, in_stock: true, image: null, rating: 4.5, reviews_count: 2 }] })),
  http.get('*/api/catalog/suggest/', () => HttpResponse.json({ suggestions: [{ slug: 'notebook', name: 'Ноутбук' }] })),
)
