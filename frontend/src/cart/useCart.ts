import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, toApiError, type Cart, type CartItem, type Product } from '../api/client'
import { meQuery } from '../auth/session'
import { guestCart, useGuestCart } from './guestCart'

export const cartQuery = () => queryOptions({
  queryKey: ['cart'] as const,
  queryFn: async () => {
    const { data, error, response } = await api.GET('/api/cart/')
    return data ?? (error ? (() => { throw toApiError(response, error) })() : { items: [], count: 0, total: '0.00' })
  },
})

export function useCart() {
  const queryClient = useQueryClient()
  const { data: me } = useQuery(meQuery())
  const guestItems = useGuestCart()
  const server = useQuery({ ...cartQuery(), enabled: !!me })
  const add = useMutation({
    mutationFn: async (product: Product) => {
      const { data, error, response } = await api.POST('/api/cart/items/', { body: { product: product.id, quantity: 1 } })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: cart => queryClient.setQueryData(cartQuery().queryKey, cart),
  })
  const quantity = useMutation({
    mutationFn: async ({ productId, value }: { productId: number; value: number }) => {
      const { data, error, response } = await api.PATCH('/api/cart/items/{product_id}/', {
        params: { path: { product_id: productId } }, body: { quantity: value },
      })
      if (error) throw toApiError(response, error)
      return data
    },
    onMutate: async ({ productId, value }) => {
      await queryClient.cancelQueries({ queryKey: cartQuery().queryKey })
      const previous = queryClient.getQueryData<Cart>(cartQuery().queryKey)
      if (previous) queryClient.setQueryData<Cart>(cartQuery().queryKey, {
        ...previous,
        items: previous.items.map(item => item.product_id === productId
          ? { ...item, quantity: value, total: (Number(item.price) * value).toFixed(2) } : item)
          .filter(item => item.quantity > 0),
      })
      return { previous }
    },
    onError: (_error, _variables, context) => { if (context?.previous) queryClient.setQueryData(cartQuery().queryKey, context.previous) },
    onSuccess: cart => queryClient.setQueryData(cartQuery().queryKey, cart),
    onSettled: () => queryClient.invalidateQueries({ queryKey: cartQuery().queryKey }),
  })
  const isGuest = !me
  const guestTotal = guestItems.reduce((sum, item) => sum + Number(item.total), 0).toFixed(2)
  const serverItems: CartItem[] = server.data?.items ?? []
  return {
    items: isGuest ? guestItems : serverItems,
    count: isGuest ? guestItems.reduce((sum, item) => sum + item.quantity, 0) : server.data?.count ?? 0,
    total: isGuest ? guestTotal : server.data?.total ?? '0.00',
    isGuest,
    add: (product: Product) => isGuest ? guestCart.add(product) : add.mutate(product),
    setQuantity: (productId: number, value: number) => isGuest ? guestCart.setQuantity(productId, value) : quantity.mutate({ productId, value }),
    error: add.error ?? quantity.error,
  }
}
