import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '../lib/zod'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../api/client'
import { login } from '../auth/session'
import { useState } from 'react'

const schema = z.object({ username: z.string().min(1, 'Введите имя пользователя'), password: z.string().min(1, 'Введите пароль') })
type Values = z.infer<typeof schema>

export function LoginPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [showPassword, setShowPassword] = useState(false)
  const form = useForm<Values>({ resolver: zodResolver(schema) })
  async function submit(values: Values) {
    try { await login(values.username, values.password); navigate(params.get('next') || '/') }
    catch (error) {
      if (error instanceof ApiError) for (const [field, messages] of Object.entries(error.fields)) form.setError(field as keyof Values, { message: messages[0] })
      form.setError('root', { message: error instanceof Error ? error.message : 'Не удалось войти' })
    }
  }
  return <section className="details narrow"><h1>Вход</h1><form className="form" onSubmit={form.handleSubmit(submit)}>
    <label>Имя пользователя<input autoComplete="username" {...form.register('username')} /></label>{form.formState.errors.username && <p className="error">{form.formState.errors.username.message}</p>}
    <label>Пароль<input type={showPassword ? 'text' : 'password'} autoComplete="current-password" {...form.register('password')} /></label><button className="secondary" type="button" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Скрыть пароль' : 'Показать пароль'}</button>{form.formState.errors.password && <p className="error">{form.formState.errors.password.message}</p>}
    {form.formState.errors.root && <p className="error">{form.formState.errors.root.message}</p>}
    <button disabled={form.formState.isSubmitting}>Войти</button>
  </form><p>Нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p></section>
}
