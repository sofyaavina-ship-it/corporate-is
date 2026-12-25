import { useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '../lib/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, toApiError } from '../api/client'
import { catalogKeys } from '../api/queries'

const schema = z.object({ rating: z.number().int().min(1).max(5), text: z.string().min(5, 'Отзыв должен содержать не менее 5 символов') })
type Values = z.infer<typeof schema>

export function ReviewForm({ slug }: { slug: string }) {
  const queryClient = useQueryClient()
  const ratingGroup = useRef<HTMLDivElement>(null)
  const [serverError, setServerError] = useState('')
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { rating: 5, text: '' } })
  const rating = useWatch({ control: form.control, name: 'rating' })
  const mutation = useMutation({
    mutationFn: async (values: Values) => {
      const { data, error, response } = await api.POST('/api/catalog/products/{slug}/reviews/', { params: { path: { slug } }, body: values })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: async () => {
      setServerError('')
      form.reset({ rating: 5, text: '' })
      await Promise.all([queryClient.invalidateQueries({ queryKey: catalogKeys.reviews(slug) }), queryClient.invalidateQueries({ queryKey: catalogKeys.product(slug) })])
    },
    onError: error => setServerError(error.message),
  })
  return <form className="form review-form" aria-label="Оставить отзыв" onSubmit={form.handleSubmit(values => mutation.mutate(values))}>
    <h3>Оставить отзыв</h3>
    {serverError && <p className="error" role="alert">{serverError}</p>}
    <div ref={ratingGroup} role="radiogroup" aria-label="Оценка" onKeyDown={event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      const current = Number((event.target as HTMLButtonElement).dataset.rating)
      const next = Math.max(1, Math.min(5, current + (event.key === 'ArrowRight' ? 1 : -1)))
      form.setValue('rating', next, { shouldValidate: true })
      requestAnimationFrame(() => ratingGroup.current?.querySelector<HTMLButtonElement>(`[data-rating="${next}"]`)?.focus())
    }}>
      {[1, 2, 3, 4, 5].map(value => <button key={value} data-rating={value} tabIndex={rating === value ? 0 : -1} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} из 5`} onClick={() => form.setValue('rating', value, { shouldValidate: true })}>{value <= rating ? '★' : '☆'}</button>)}
    </div>
    <label>Текст отзыва<textarea {...form.register('text')} /></label>
    {form.formState.errors.text && <p className="error">{form.formState.errors.text.message}</p>}
    <button disabled={mutation.isPending}>Отправить отзыв</button>
  </form>
}
