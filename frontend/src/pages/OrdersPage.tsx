import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { ordersQuery } from '../api/orders'
import { statusLabels } from '../lib/statuses'
import type { OrderStatus } from '../api/client'
import { formatDate, formatPrice } from '../lib/format'

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isPending, isError, error } = useQuery(ordersQuery({ page }))
  return <section className="details"><h1>Мои заказы</h1>{isPending ? <p>Загружаем заказы…</p> : isError ? <p className="error">{error.message}</p> : data.results.length === 0 ? <p>Заказов пока нет.</p> : <table className="table"><thead><tr><th>Заказ</th><th>Дата</th><th>Статус</th><th>Сумма</th></tr></thead><tbody>{data.results.map(order => <tr key={order.id}><td><Link to={`/orders/${order.id}`}>№{order.id}</Link></td><td>{formatDate(order.created_at)}</td><td>{statusLabels[order.status as OrderStatus]}</td><td>{formatPrice(order.total)}</td></tr>)}</tbody></table>}
    {data && <div className="pagination">{data.previous && <button onClick={() => setParams({ page: String(page - 1) })}>Назад</button>}<span>Страница {page}</span>{data.next && <button onClick={() => setParams({ page: String(page + 1) })}>Далее</button>}</div>}
  </section>
}
