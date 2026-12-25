import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '../test/server'
import { ReviewForm } from './ReviewForm'

function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}><ReviewForm slug="notebook" /></QueryClientProvider>)
}

describe('ReviewForm', () => {
  it('submits a keyboard-adjustable rating and review text', async () => {
    let submitted: unknown
    server.use(http.post('*/api/catalog/products/notebook/reviews/', async ({ request }) => {
      submitted = await request.json()
      return HttpResponse.json({ id: 8, rating: 5, text: 'Хороший товар', author: 'user' }, { status: 201 })
    }))
    renderForm()
    fireEvent.keyDown(screen.getByRole('radio', { name: '5 из 5' }), { key: 'ArrowLeft' })
    fireEvent.change(screen.getByLabelText('Текст отзыва'), { target: { value: 'Хороший товар' } })
    fireEvent.click(screen.getByRole('button', { name: 'Отправить отзыв' }))
    await waitFor(() => expect(submitted).toEqual({ rating: 4, text: 'Хороший товар' }))
  })
  it('shows the API list error for an existing review', async () => {
    server.use(http.post('*/api/catalog/products/notebook/reviews/', () => HttpResponse.json(['Вы уже оставили отзыв на этот товар.'], { status: 400 })))
    renderForm()
    fireEvent.change(screen.getByLabelText('Текст отзыва'), { target: { value: 'Хороший товар' } })
    fireEvent.click(screen.getByRole('button', { name: 'Отправить отзыв' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Вы уже оставили отзыв на этот товар.')
  })
})
