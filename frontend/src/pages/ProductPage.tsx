import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { categoriesQuery, productQuery, reviewsQuery } from '../api/queries'
import { categoryPath } from '../lib/categoryPath'
import { useCart } from '../cart/useCart'
import { useQuery as useAuthQuery } from '@tanstack/react-query'
import { meQuery } from '../auth/session'

const ReviewForm = lazy(() => import('./ReviewForm').then(module => ({ default: module.ReviewForm })))

export function ProductPage() {
  const { slug = '' } = useParams()
  const product = useQuery(productQuery(slug))
  const reviews = useQuery(reviewsQuery(slug))
  const categories = useQuery(categoriesQuery())
  const cart = useCart()
  const { data: me } = useAuthQuery(meQuery())
  if (product.isPending) return <main className="detail-loading">Загружаем товар…</main>
  if (product.isError) return <main className="notice"><p>Не удалось загрузить товар.</p><button onClick={() => product.refetch()}>Повторить</button><Link to="/">Вернуться в каталог</Link></main>
  const item = product.data
  const breadcrumbs = categoryPath(item.category, categories.data ?? [])
  return <main className="detail">
    <nav className="breadcrumbs"><Link to="/">Главная</Link>{breadcrumbs.map(category => <span key={category.slug}> / <Link to={`/?category=${category.slug}`}>{category.name}</Link></span>)}<span> / {item.name}</span></nav>
    <section className="detail-card"><div className="detail-image">{item.image ? <img src={item.image} alt={item.name} /> : <span>Изображение товара</span>}</div><div><p className="eyebrow">АРТИКУЛ {item.sku}</p><h1>{item.name}</h1><p className="rating">★ {item.rating ?? 'Нет оценок'} <span>({item.reviews_count} отзывов)</span></p><p className="detail-price">{item.price} ₽ {item.old_price && <del>{item.old_price} ₽</del>}</p><p>{item.in_stock ? `В наличии: ${item.stock} шт.` : 'Нет в наличии'}</p><p className="description">{item.description || 'Описание товара пока не добавлено.'}</p><button disabled={!item.in_stock} onClick={() => cart.add(item)}>Добавить в корзину</button>{cart.error && <p className="error" role="alert">{cart.error.message}</p>}</div></section>
    <section className="specifications"><h2>Характеристики</h2>{item.specifications && typeof item.specifications === 'object' && Object.entries(item.specifications as Record<string, unknown>).length ? <dl>{Object.entries(item.specifications as Record<string, unknown>).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{String(value)}</dd></div>)}</dl> : <p>Характеристики не указаны.</p>}</section>
    <section className="reviews"><h2>Отзывы</h2>{reviews.isPending ? <p>Загружаем отзывы…</p> : reviews.isError ? <div className="notice"><p>Отзывы временно недоступны.</p><button onClick={() => reviews.refetch()}>Повторить</button></div> : reviews.data.length ? reviews.data.map(review => <article key={review.id}><strong>{review.author}</strong><span> · {'★'.repeat(review.rating)}</span><p>{review.text}</p></article>) : <p>Пока нет отзывов.</p>}{me ? <Suspense fallback={<p>Загружаем форму…</p>}><ReviewForm slug={slug} /></Suspense> : <p><Link to={`/login?next=${encodeURIComponent(`/products/${slug}`)}`}>Войдите</Link>, чтобы оставить отзыв.</p>}</section>
  </main>
}
