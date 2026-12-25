import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useParams } from 'react-router'
import { api, toApiError } from '../api/client'
import { orderQuery } from '../api/orders'
import { formatDate, formatPrice } from '../lib/format'
import { statusLabels } from '../lib/statuses'

export function OrderDetailPage() {
  const id = Number(useParams().id)
  const location = useLocation()
  const queryClient = useQueryClient()
  const orderQueryResult = useQuery(orderQuery(id))
  const cancel = useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST('/api/orders/{id}/cancel/', { params: { path: { id } } })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: order => queryClient.setQueryData(orderQuery(id).queryKey, order),
  })
  if (orderQueryResult.isPending) return <section className="details">Загружаем заказ…</section>
  if (orderQueryResult.isError) return <section className="details"><p className="error">{orderQueryResult.error.message}</p><Link to="/orders">К заказам</Link></section>
  const order = orderQueryResult.data
  return <section className="details"><h1>Заказ №{order.id}</h1>{location.state?.created && <p className="success">Заказ оформлен. Спасибо!</p>}
    <p>Статус: <strong>{statusLabels[order.status]}</strong></p><p>Создан: {formatDate(order.created_at)}</p><p>Получатель: {order.full_name}</p>
    <table className="table"><thead><tr><th>Товар</th><th>Количество</th><th>Сумма</th></tr></thead><tbody>{order.items.map((item, index) => <tr key={`${item.product}-${index}`}><td>{item.product_name}</td><td>{item.quantity}</td><td>{formatPrice(item.total)}</td></tr>)}</tbody></table>
    <p>Итого: {formatPrice(order.total)}</p>{order.can_cancel && <button className="secondary" disabled={cancel.isPending} onClick={() => cancel.mutate()}>Отменить заказ</button>}{cancel.error && <p className="error">{cancel.error.message}</p>}
    <h2>История</h2>{order.history.length ? <ul>{order.history.map((entry, index) => <li key={`${entry.created_at}-${index}`}>{formatDate(entry.created_at)}: {statusLabels[entry.to_status]} · {entry.changed_by}{entry.comment && ` — ${entry.comment}`}</li>)}</ul> : <p>История пока пуста.</p>}
  </section>
}
