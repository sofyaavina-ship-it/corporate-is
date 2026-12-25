import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '../lib/zod'
import { useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { register } from '../auth/session'
import { useState } from 'react'

const schema = z.object({
  username: z.string().min(3, 'Не менее 3 символов'),
  email: z.email('Введите корректную почту'),
  password: z.string().min(8, 'Не менее 8 символов'),
})
type Values = z.infer<typeof schema>

export function RegisterPage() {
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const form = useForm<Values>({ resolver: zodResolver(schema) })
  async function submit(values: Values) {
    try { await register(values); navigate('/') }
    catch (error) {
      if (error instanceof ApiError) for (const [field, messages] of Object.entries(error.fields)) form.setError(field as keyof Values, { message: messages[0] })
      form.setError('root', { message: error instanceof Error ? error.message : 'Не удалось зарегистрироваться' })
    }
  }
  return <section className="details narrow"><h1>Регистрация</h1><form className="form" onSubmit={form.handleSubmit(submit)}>
    <label>Имя пользователя<input autoComplete="username" {...form.register('username')} /></label>{form.formState.errors.username && <p className="error">{form.formState.errors.username.message}</p>}
    <label>Электронная почта<input type="email" autoComplete="email" {...form.register('email')} /></label>{form.formState.errors.email && <p className="error">{form.formState.errors.email.message}</p>}
    <label>Пароль<input type={showPassword ? 'text' : 'password'} autoComplete="new-password" {...form.register('password')} /></label><button className="secondary" type="button" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Скрыть пароль' : 'Показать пароль'}</button>{form.formState.errors.password && <p className="error">{form.formState.errors.password.message}</p>}
    {form.formState.errors.root && <p className="error">{form.formState.errors.root.message}</p>}<button disabled={form.formState.isSubmitting}>Создать аккаунт</button>
  </form></section>
}
