import { queryOptions } from '@tanstack/react-query'
import { api, unwrap } from './client'
import type { operations } from './schema'

export const catalogKeys = {
  all: ['catalog'] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  products: (search: string) => [...catalogKeys.all, 'products', search] as const,
  product: (slug: string) => [...catalogKeys.all, 'product', slug] as const,
  reviews: (slug: string) => [...catalogKeys.product(slug), 'reviews'] as const,
}

export function categoriesQuery() {
  return queryOptions({
    queryKey: catalogKeys.categories(),
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/catalog/categories/')
      return unwrap(data, error, response)
    },
  })
}

export function productsQuery(search: string) {
  const params = new URLSearchParams(search)
  const query: NonNullable<operations['catalog_products_list']['parameters']['query']> = {}
  const text = (key: string) => params.get(key) || undefined
  if (text('q')) query.q = text('q')
  if (text('category')) query.category = text('category')
  if (text('price_min')) query.price_min = Number(text('price_min'))
  if (text('price_max')) query.price_max = Number(text('price_max'))
  if (text('page')) query.page = Number(text('page'))
  if (text('in_stock')) query.in_stock = text('in_stock') === 'true'
  if (text('on_sale')) query.on_sale = text('on_sale') === 'true'
  if (text('ordering')) query.ordering = [text('ordering') as NonNullable<typeof query.ordering>[number]]
  return queryOptions({
    queryKey: catalogKeys.products(search),
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/catalog/products/', {
        params: { query },
      })
      return unwrap(data, error, response)
    },
  })
}

export function productQuery(slug: string) {
  return queryOptions({
    queryKey: catalogKeys.product(slug),
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/catalog/products/{slug}/', {
        params: { path: { slug } },
      })
      return unwrap(data, error, response)
    },
  })
}

export function reviewsQuery(slug: string) {
  return queryOptions({
    queryKey: catalogKeys.reviews(slug),
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/catalog/products/{slug}/reviews/', {
        params: { path: { slug } },
      })
      return unwrap(data, error, response)
    },
  })
}

export function suggestionsQuery(query: string) {
  return queryOptions({
    queryKey: [...catalogKeys.all, 'suggestions', query] as const,
    enabled: query.trim().length > 0,
    queryFn: async () => {
      const { data, error, response } = await api.GET('/api/catalog/suggest/', { params: { query: { q: query } } })
      return unwrap(data, error, response)
    },
  })
}
