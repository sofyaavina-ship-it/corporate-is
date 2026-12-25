import { useCart } from '../cart/useCart'
import { formatPrice } from '../lib/format'
import { Link } from 'react-router'

export function CartPage() {
  const cart = useCart()
  return <section className="details"><h1>Корзина</h1>{cart.items.length === 0 ? <p>Корзина пуста. <Link to="/">Перейти в каталог</Link></p> : <>
    <div className="cart-lines">{cart.items.map(item => <article className="cart-line" key={item.product_id}>
      <Link to={`/products/${item.slug}`}>{item.name}</Link><span>{formatPrice(item.price)}</span>
      <div className="qty"><button aria-label={`Уменьшить количество ${item.name}`} onClick={() => cart.setQuantity(item.product_id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button aria-label={`Увеличить количество ${item.name}`} onClick={() => cart.setQuantity(item.product_id, item.quantity + 1)} disabled={item.quantity >= item.stock}>+</button><button className="secondary" onClick={() => cart.setQuantity(item.product_id, 0)}>Удалить</button></div>
      <strong>{formatPrice(item.total)}</strong>
    </article>)}</div><p className="cart-total">Итого: {formatPrice(cart.total)}</p>{cart.error && <p className="error">{cart.error.message}</p>}
    <Link className="button" to={cart.isGuest ? '/login?next=%2Fcheckout' : '/checkout'} onMouseEnter={() => { if (cart.isGuest) void import('./LoginPage'); else void import('./CheckoutPage') }}>Оформить заказ</Link>
  </>}</section>
}
