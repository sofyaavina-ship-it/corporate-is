/* eslint-disable react/only-export-components */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { createBrowserRouter, Link, NavLink, Outlet, useNavigate, useRouteError, isRouteErrorResponse } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { AccessDeniedError, meQuery, logout, requireManager, requireUser } from './auth/session'
import { useCart } from './cart/useCart'
import { productQuery, productsQuery, reviewsQuery } from './api/queries'
import { orderQuery } from './api/orders'
import { categoriesQuery } from './api/queries'
import { ApiError } from './api/client'
import { queryClient } from './queryClient'
import { CartPage } from './pages/CartPage'
import { CatalogPage } from './pages/CatalogPage'
import { ProductPage } from './pages/ProductPage'
import { formatPrice } from './lib/format'
import './index.css'

function Layout() {
  const navigate = useNavigate()
  const { data: me } = useQuery(meQuery())
  const cart = useCart()
  return <><header className="topbar"><Link className="brand" to="/">CORPORATE<span>IS</span></Link><nav aria-label="Основное меню">
    <NavLink to="/cart">Корзина{cart.count > 0 && `: ${cart.count} шт. на ${formatPrice(cart.total)}`}</NavLink>
    {me ? <><NavLink to="/orders">Мои заказы</NavLink>{me.is_manager && <NavLink to="/manager/orders">Заказы магазина</NavLink>}<span>{me.username}</span><button className="secondary" onClick={() => { logout(); navigate('/') }}>Выйти</button></> : <NavLink to="/login" onMouseEnter={() => { void import('./pages/LoginPage') }}>Войти</NavLink>}
  </nav></header><Outlet /><footer>Corporate Store · каталог товаров · Версия {import.meta.env.VITE_APP_VERSION ?? 'dev'}</footer></>
}
function RouteError() {
  const error = useRouteError()
  const missing = error instanceof ApiError && error.status === 404
  const noAccess = error instanceof AccessDeniedError || isRouteErrorResponse(error) && error.status === 403
  return <main className="notice" role="alert"><h1>{missing ? 'Не найдено' : noAccess ? 'Нет доступа' : 'Не удалось открыть страницу'}</h1><p>{missing ? 'Такого товара нет или он снят с продажи.' : noAccess ? 'Раздел доступен только менеджерам магазина.' : error instanceof Error ? error.message : isRouteErrorResponse(error) ? error.statusText : 'Попробуйте обновить страницу.'}</p><Link to="/">← В каталог</Link></main>
}
function HydrateFallback() { return <main className="detail-loading">Загружаем страницу…</main> }
const router = createBrowserRouter([{ element: <Layout />, ErrorBoundary: RouteError, HydrateFallback, children: [
  { path: '/', loader: ({ request }) => Promise.all([queryClient.ensureQueryData(categoriesQuery()), queryClient.ensureQueryData(productsQuery(new URL(request.url).search.slice(1)))]), Component: CatalogPage },
  { path: '/products/:slug', loader: ({ params }) => Promise.all([queryClient.ensureQueryData(productQuery(params.slug!)), queryClient.ensureQueryData(reviewsQuery(params.slug!)), queryClient.ensureQueryData(categoriesQuery())]), Component: ProductPage },
  { path: '/login', lazy: async () => ({ Component: (await import('./pages/LoginPage')).LoginPage }) },
  { path: '/register', lazy: async () => ({ Component: (await import('./pages/RegisterPage')).RegisterPage }) },
  { path: '/cart', Component: CartPage },
  { path: '/checkout', loader: ({ request }) => requireUser(request), lazy: async () => ({ Component: (await import('./pages/CheckoutPage')).CheckoutPage }) },
  { path: '/orders', loader: ({ request }) => requireUser(request), lazy: async () => ({ Component: (await import('./pages/OrdersPage')).OrdersPage }) },
  { path: '/orders/:id', loader: async ({ request, params }) => { await requireUser(request); return queryClient.ensureQueryData(orderQuery(Number(params.id))) }, lazy: async () => ({ Component: (await import('./pages/OrderDetailPage')).OrderDetailPage }) },
  { path: '/manager/orders', loader: ({ request }) => requireManager(request), lazy: async () => ({ Component: (await import('./pages/ManagerOrdersPage')).ManagerOrdersPage }) },
  { path: '*', element: <main className="notice"><h1>Страница не найдена</h1><Link to="/">Вернуться в каталог</Link></main> },
]}])

createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={queryClient}><RouterProvider router={router} />{import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}</QueryClientProvider></StrictMode>)
