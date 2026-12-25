import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { useEffect, useRef, useState } from 'react'
import { api, toApiError, type Order, type OrderStatus } from '../api/client'
import { ordersQuery } from '../api/orders'
import { formatDate, formatPrice } from '../lib/format'
import { statusLabels, transitionLabels } from '../lib/statuses'

const statuses = Object.keys(statusLabels) as OrderStatus[]
function isStatus(value: string | null): value is OrderStatus { return value !== null && statuses.includes(value as OrderStatus) }
function OrderRow({ order }: { order: Order }) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<OrderStatus | null>(null)
  const [comment, setComment] = useState('')
  const dialog = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (selected) dialog.current?.focus() }, [selected])
  const change = useMutation({
    mutationFn: async ({ status, comment }: { status: OrderStatus; comment: string }) => {
      const { data, error, response } = await api.POST('/api/orders/{id}/status/', { params: { path: { id: order.id } }, body: { status, comment } })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: async () => { setSelected(null); setComment(''); trigger.current?.focus(); await queryClient.invalidateQueries({ queryKey: ['orders'] }) },
  })
  return <><tr><td><Link to={`/orders/${order.id}`}>№{order.id}</Link></td><td>{formatDate(order.created_at)}</td><td>{order.full_name}</td><td>{formatPrice(order.total)}</td><td>{order.status_display}</td><td className="actions">{order.allowed_transitions.map(status => <button key={status} ref={status === selected ? trigger : undefined} disabled={change.isPending} onClick={event => { trigger.current = event.currentTarget; setSelected(status) }}>{transitionLabels[status]}</button>)}{change.error && <span className="error">{change.error.message}</span>}</td></tr>{selected && <tr><td colSpan={6}><div className="dialog-backdrop"><div className="dialog" role="dialog" aria-modal="true" aria-labelledby={`dialog-${order.id}`} tabIndex={-1} ref={dialog} onKeyDown={event => { if (event.key === 'Escape') { setSelected(null); trigger.current?.focus() } }}><h2 id={`dialog-${order.id}`}>{transitionLabels[selected]} заказа №{order.id}</h2><label>Комментарий{selected === 'cancelled' && ' (обязателен)'}<textarea value={comment} onChange={event => setComment(event.target.value)} /></label>{change.error && <p className="error">{change.error.message}</p>}<div className="actions"><button disabled={change.isPending || (selected === 'cancelled' && !comment.trim())} onClick={() => change.mutate({ status: selected, comment })}>Подтвердить</button><button className="secondary" onClick={() => { setSelected(null); trigger.current?.focus() }}>Закрыть</button></div></div></div></td></tr>}</>
}
export function ManagerOrdersPage() {
  const [params, setParams] = useSearchParams()
  const statusValue = params.get('status')
  const status = isStatus(statusValue) ? statusValue : undefined
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isPending, isError, error, isPlaceholderData } = useQuery(ordersQuery({ status, page }))
  return <section className="details"><h1>Заказы магазина</h1><label>Статус <select aria-label="Статус" value={status ?? ''} onChange={event => setParams(event.target.value ? { status: event.target.value } : {})}><option value="">Все</option>{statuses.map(value => <option key={value} value={value}>{statusLabels[value]}</option>)}</select></label>
    {isPending ? <p>Загружаем заказы…</p> : isError ? <p className="error">{error.message}</p> : data.results.length === 0 ? <p>Заказов нет.</p> : <table className={isPlaceholderData ? 'table stale' : 'table'}><thead><tr><th>Заказ</th><th>Дата</th><th>Покупатель</th><th>Сумма</th><th>Статус</th><th>Действия</th></tr></thead><tbody>{data.results.map(order => <OrderRow key={order.id} order={order} />)}</tbody></table>}
    {data && <div className="pagination">{data.previous && <button onClick={() => setParams({ status: status ?? '', page: String(page - 1) })}>Назад</button>}<span>Страница {page}</span>{data.next && <button onClick={() => setParams({ status: status ?? '', page: String(page + 1) })}>Далее</button>}</div>}
  </section>
}
