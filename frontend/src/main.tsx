/* eslint-disable react/only-export-components */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { createBrowserRouter, Link, Outlet, useRouteError, isRouteErrorResponse } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { CatalogPage } from './pages/CatalogPage'
import { ProductPage } from './pages/ProductPage'
import { categoriesQuery, productQuery, productsQuery, reviewsQuery } from './api/queries'
import { ApiError } from './api/client'
import './index.css'

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })
function Layout() { return <><header className="topbar"><Link className="brand" to="/">CORPORATE<span>IS</span></Link><nav><Link to="/">Каталог</Link><a href="/accounts/login/">Войти</a></nav></header><Outlet /><footer>Corporate Store · каталог товаров</footer></> }
function RouteError() {
  const error = useRouteError()
  const missing = error instanceof ApiError && error.status === 404
  return <main className="notice" role="alert"><h1>{missing ? 'Не найдено' : 'Не удалось открыть страницу'}</h1><p>{missing ? 'Такого товара нет или он снят с продажи.' : error instanceof Error ? error.message : isRouteErrorResponse(error) ? error.statusText : 'Попробуйте обновить страницу.'}</p><Link to="/">← В каталог</Link></main>
}
function HydrateFallback() { return <main className="detail-loading">Загружаем страницу…</main> }
const router = createBrowserRouter([
  { element: <Layout />, ErrorBoundary: RouteError, HydrateFallback, children: [
    { path: '/', loader: ({ request }) => Promise.all([queryClient.ensureQueryData(categoriesQuery()), queryClient.ensureQueryData(productsQuery(new URL(request.url).search.slice(1))) ]), Component: CatalogPage },
    { path: '/products/:slug', loader: ({ params }) => Promise.all([queryClient.ensureQueryData(productQuery(params.slug!)), queryClient.ensureQueryData(reviewsQuery(params.slug!)), queryClient.ensureQueryData(categoriesQuery())]), Component: ProductPage },
    { path: '*', element: <main className="notice"><h1>Страница не найдена</h1><Link to="/">Вернуться в каталог</Link></main> },
  ] },
])

createRoot(document.getElementById('root')!).render(<StrictMode><QueryClientProvider client={queryClient}><RouterProvider router={router} /><ReactQueryDevtools initialIsOpen={false} /></QueryClientProvider></StrictMode>)
