import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api, unwrap, type OrderStatus } from './client'

export const ordersQuery = (params: { page?: number; status?: OrderStatus }) => queryOptions({
  queryKey: ['orders', 'list', params] as const,
  queryFn: async () => {
    const { data, error, response } = await api.GET('/api/orders/', { params: { query: params } })
    return unwrap(data, error, response)
  },
  placeholderData: keepPreviousData,
})

export const orderQuery = (id: number) => queryOptions({
  queryKey: ['orders', 'detail', id] as const,
  queryFn: async () => {
    const { data, error, response } = await api.GET('/api/orders/{id}/', { params: { path: { id } } })
    return unwrap(data, error, response)
  },
})
