import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api, toApiError } from '../api/client'
import { useCart } from '../cart/useCart'
import { checkoutSchema, type CheckoutValues } from '../orders/checkoutSchema'

export function CheckoutPage() {
  const navigate = useNavigate()
  const cart = useCart()
  const form = useForm<CheckoutValues>({ resolver: zodResolver(checkoutSchema), defaultValues: { delivery_method: 'pickup', full_name: '', phone: '', email: '', address: '', comment: '', promo_code: '' } })
  const delivery = useWatch({ control: form.control, name: 'delivery_method' })
  const checkout = useMutation({
    mutationFn: async (values: CheckoutValues) => {
      const { data, error, response } = await api.POST('/api/orders/', { body: values })
      if (error) throw toApiError(response, error)
      return data
    },
    onSuccess: order => navigate(`/orders/${order.id}`, { state: { created: true } }),
  })
  async function submit(values: CheckoutValues) {
    try { await checkout.mutateAsync(values) }
    catch (error) {
      if (error instanceof Error && 'fields' in error) {
        const fieldErrors = (error as { fields: Record<string, string[]> }).fields
        for (const [field, messages] of Object.entries(fieldErrors)) form.setError(field as keyof CheckoutValues, { message: messages[0] })
      }
      form.setError('root', { message: error instanceof Error ? error.message : 'Не удалось оформить заказ' })
    }
  }
  if (cart.items.length === 0) return <section className="details"><h1>Оформление заказа</h1><p>Корзина пуста.</p></section>
  return <section className="details narrow"><h1>Оформление заказа</h1><form className="form" onSubmit={form.handleSubmit(submit)}>
    <label>Получатель<input {...form.register('full_name')} /></label>{form.formState.errors.full_name && <p className="error">{form.formState.errors.full_name.message}</p>}
    <label>Телефон<input type="tel" {...form.register('phone')} /></label>{form.formState.errors.phone && <p className="error">{form.formState.errors.phone.message}</p>}
    <label>Электронная почта<input type="email" {...form.register('email')} /></label>{form.formState.errors.email && <p className="error">{form.formState.errors.email.message}</p>}
    <label>Доставка<select {...form.register('delivery_method')}><option value="pickup">Самовывоз</option><option value="courier">Курьер</option></select></label>
    {delivery === 'courier' && <><label>Адрес<input {...form.register('address')} /></label>{form.formState.errors.address && <p className="error">{form.formState.errors.address.message}</p>}</>}
    <label>Комментарий<textarea {...form.register('comment')} /></label><label>Промокод<input {...form.register('promo_code')} /></label>
    {form.formState.errors.root && <p className="error">{form.formState.errors.root.message}</p>}
    <button disabled={form.formState.isSubmitting}>Подтвердить заказ</button>
  </form></section>
}
