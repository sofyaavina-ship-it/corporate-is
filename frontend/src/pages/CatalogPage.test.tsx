import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CatalogPage } from './CatalogPage'
import { server } from '../test/server'

function renderCatalog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter><CatalogPage /></MemoryRouter></QueryClientProvider>)
}
function renderCatalogAt(search: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[`/${search}`]}><CatalogPage /></MemoryRouter></QueryClientProvider>)
}

describe('CatalogPage', () => {
  afterEach(() => vi.useRealTimers())
  it('loads products from the API and shows their price', async () => {
    renderCatalog()
    expect(await screen.findByRole('link', { name: /Ноутбук/ })).toBeInTheDocument()
    expect(screen.getByText('50000.00 ₽')).toBeInTheDocument()
  })
  it('shows a retry action when product loading fails', async () => {
    server.use(http.get('*/api/catalog/products/', () => HttpResponse.json({ detail: 'Сбой API' }, { status: 503 })))
    renderCatalog()
    expect(await screen.findByText('Сбой API')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
  })
  it('shows a product suggestion when search returns no matches', async () => {
    server.use(http.get('*/api/catalog/products/', () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })))
    renderCatalogAt('?q=notebok')
    expect(await screen.findByText('Возможно, вы искали:')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ноутбук' })).toHaveAttribute('href', '/products/notebook')
  })
  it('makes one search request after the 300ms debounce', async () => {
    const queries: string[] = []
    server.use(http.get('*/api/catalog/products/', ({ request }) => {
      queries.push(new URL(request.url).searchParams.get('q') ?? '')
      return HttpResponse.json({ count: 0, next: null, previous: null, results: [] })
    }))
    renderCatalog()
    await screen.findByRole('link', { name: 'Техника' })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const input = screen.getByRole('textbox', { name: 'Поиск' })
    fireEvent.change(input, { target: { value: 'n' } })
    fireEvent.change(input, { target: { value: 'no' } })
    fireEvent.change(input, { target: { value: 'note' } })
    await vi.advanceTimersByTimeAsync(300)
    await waitFor(() => expect(queries.filter(value => value === 'note')).toHaveLength(1))
    expect(queries.filter(value => value === 'n' || value === 'no')).toHaveLength(0)
  })
})
