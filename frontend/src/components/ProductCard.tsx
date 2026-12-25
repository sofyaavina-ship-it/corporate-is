import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import type { Product } from '../api/client'
import { productQuery } from '../api/queries'

export function ProductCard({ product }: { product: Product }) {
  const queryClient = useQueryClient()
  const prefetch = () => { void queryClient.prefetchQuery(productQuery(product.slug)) }
  return <Link className="product-card" to={`/products/${product.slug}`} onMouseEnter={prefetch} onFocus={prefetch}>
    <div className="product-image">{product.image ? <img src={product.image} alt="" loading="lazy" /> : <span>Фото товара</span>}{product.discount_percent > 0 && <b>−{product.discount_percent}%</b>}</div>
    <h2>{product.name}</h2><p className="muted">{product.category.name}</p>
    <div className="price">{product.price} ₽ {product.old_price && <del>{product.old_price} ₽</del>}</div>
    <p className="muted">{product.in_stock ? `В наличии: ${product.stock} шт.` : 'Нет в наличии'} · ★ {product.rating ?? '—'}</p>
  </Link>
}
