import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { productsQuery, suggestionsQuery } from '../api/queries'
import { useDebouncedValue } from '../lib/useDebouncedValue'
import { readFilterDraft, withFilterDraft } from '../lib/catalogParams'
import { ProductCard } from '../components/ProductCard'
import { CategoryNav } from '../components/CategoryNav'

export function CatalogPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const params = useMemo(() => new URLSearchParams(location.search), [location.search])
  const [draft, setDraft] = useState(() => readFilterDraft(location.search))
  const debounced = useDebouncedValue(draft)
  const search = useMemo(() => {
    return withFilterDraft(location.search, debounced)
  }, [debounced, location.search])
  useEffect(() => {
    if (search !== new URLSearchParams(location.search).toString()) navigate(search ? `/?${search}` : '/', { replace: true })
  }, [search, location.search, navigate])
  const products = useQuery(productsQuery(search))
  const suggestions = useQuery(suggestionsQuery(debounced.q))

  function update(key: string, value: string) {
    setDraft(current => ({ ...current, [key]: value }))
  }
  function toggle(key: string, checked: boolean) {
    const next = new URLSearchParams(location.search)
    if (checked) next.set(key, 'true')
    else next.delete(key)
    next.delete('page')
    navigate(`/?${next}`)
  }

  return <main className="layout">
    <aside className="filters">
      <h2>Категории</h2><CategoryNav />
      <h2>Фильтры</h2>
      <label>Поиск<input aria-label="Поиск" value={draft.q} onChange={event => update('q', event.target.value)} placeholder="Название товара" /></label>
      <label>Цена от<input aria-label="Цена от" inputMode="decimal" value={draft.price_min} onChange={event => update('price_min', event.target.value)} /></label>
      <label>Цена до<input aria-label="Цена до" inputMode="decimal" value={draft.price_max} onChange={event => update('price_max', event.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={params.get('in_stock') === 'true'} onChange={event => toggle('in_stock', event.target.checked)} />В наличии</label>
      <label className="check"><input type="checkbox" checked={params.get('on_sale') === 'true'} onChange={event => toggle('on_sale', event.target.checked)} />Со скидкой</label>
      <label>Сортировка<select aria-label="Сортировка" value={params.get('ordering') ?? '-created_at'} onChange={event => { const next = new URLSearchParams(location.search); next.set('ordering', event.target.value); next.delete('page'); navigate(`/?${next}`) }}><option value="-created_at">Сначала новые</option><option value="price">Сначала дешевле</option><option value="-price">Сначала дороже</option><option value="-rating">По рейтингу</option><option value="name">По названию</option></select></label>
    </aside>
    <section className="catalog">
      <div className="heading"><div><p className="eyebrow">CORPORATE STORE</p><h1>Каталог товаров</h1></div><span>{products.data?.count ?? 0} товаров</span></div>
      {products.isPending ? <div className="grid" aria-label="Загрузка каталога">{Array.from({ length: 6 }, (_, index) => <div className="skeleton" key={index} />)}</div> : products.isError ? <div className="notice"><p>{products.error.message}</p><button onClick={() => products.refetch()}>Повторить</button></div> : products.data.results.length === 0 ? <div><p>Товары не найдены.</p>{suggestions.data?.suggestions.map(item => <p key={item.slug}>Возможно, вы искали: <Link to={`/products/${item.slug}`}>{item.name}</Link></p>)}</div> : <div className="grid">{products.data.results.map(product => <ProductCard key={product.id} product={product} />)}</div>}
      {products.data && <nav className="pagination" aria-label="Страницы каталога">{products.data.previous && <button onClick={() => navigate(`/?${new URLSearchParams([...params, ['page', String(Number(params.get('page') ?? 1) - 1)]])}`)}>← Назад</button>}<span>Страница {params.get('page') ?? 1}</span>{products.data.next && <button onClick={() => navigate(`/?${new URLSearchParams([...params, ['page', String(Number(params.get('page') ?? 1) + 1)]])}`)}>Далее →</button>}</nav>}
    </section>
  </main>
}
