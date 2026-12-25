import { z } from '../lib/zod'

export const checkoutSchema = z.object({
  full_name: z.string().min(2, 'Укажите получателя'),
  phone: z.string().regex(/^(?:\+7|8)?[\s(-]*9\d{2}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}$/, 'Введите российский номер телефона'),
  email: z.email('Введите корректную почту'),
  delivery_method: z.enum(['pickup', 'courier']),
  address: z.string().optional(),
  comment: z.string().optional(),
  promo_code: z.string().optional(),
}).superRefine((value, context) => {
  if (value.delivery_method === 'courier' && !value.address?.trim()) context.addIssue({ code: 'custom', path: ['address'], message: 'Укажите адрес доставки' })
})
export type CheckoutValues = z.infer<typeof checkoutSchema>
