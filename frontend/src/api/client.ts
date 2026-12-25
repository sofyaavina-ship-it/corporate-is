import createClient from 'openapi-fetch'
import type { paths } from './schema'

export const api = createClient<paths>({ baseUrl: window.location.origin, fetch: request => fetch(request) })

export type Category = import('./schema').components['schemas']['Category']
export type Product = import('./schema').components['schemas']['Product']
export type ProductPage = import('./schema').components['schemas']['PaginatedProductList']
export type Review = import('./schema').components['schemas']['Review']

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

export function unwrap<T>(data: T | undefined, error: unknown, response: Response) {
  if (error) {
    const body = error as { detail?: unknown }
    throw new ApiError(response.status, typeof body.detail === 'string' ? body.detail : `Сервер ответил ошибкой ${response.status}`)
  }
  if (data === undefined) throw new Error('Сервер не вернул данные')
  return data
}
