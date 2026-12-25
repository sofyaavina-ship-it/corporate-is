import { beforeEach, describe, expect, it, vi } from 'vitest'

const product = { id: 2, name: 'Планер', slug: 'planer', sku: 'PL-1', category: { id: 1, name: 'Книги', slug: 'books', parent: null }, price: '300.00', old_price: null, discount_percent: 0, stock: 3, in_stock: true, image: null, rating: null, reviews_count: 0 }

describe('guest cart', () => {
  beforeEach(() => { localStorage.clear(); vi.resetModules() })

  it('stores a versioned snapshot and caps quantity at available stock', async () => {
    const { guestCart } = await import('./guestCart')
    guestCart.add(product)
    guestCart.add(product, 8)
    expect(guestCart.items()[0].quantity).toBe(3)
    expect(JSON.parse(localStorage.getItem('shop-guest-cart') ?? '{}').version).toBe(1)
  })

  it('drops snapshots with an unsupported schema version', async () => {
    localStorage.setItem('shop-guest-cart', JSON.stringify({ version: 99, items: [{ product_id: 2 }] }))
    const { guestCart } = await import('./guestCart')
    expect(guestCart.items()).toEqual([])
  })

  it('removes a line when its quantity is set to zero', async () => {
    const { guestCart } = await import('./guestCart')
    guestCart.add(product)
    guestCart.setQuantity(product.id, 0)
    expect(guestCart.items()).toEqual([])
  })
})
