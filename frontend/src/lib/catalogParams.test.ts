import { describe, expect, it } from 'vitest'
import { readFilterDraft, withFilterDraft } from './catalogParams'

describe('catalog URL filters', () => {
  it('reads all text and price filters from the URL', () => {
    expect(readFilterDraft('?q=лампа&price_min=20&price_max=100')).toEqual({ q: 'лампа', price_min: '20', price_max: '100' })
  })
  it('uses empty values when filters are absent', () => {
    expect(readFilterDraft('')).toEqual({ q: '', price_min: '', price_max: '' })
  })
  it('preserves category and ordering while applying filters', () => {
    const result = new URLSearchParams(withFilterDraft('?category=desk&ordering=price', { q: 'chair', price_min: '10', price_max: '' }))
    expect(result.get('category')).toBe('desk')
    expect(result.get('ordering')).toBe('price')
    expect(result.get('q')).toBe('chair')
    expect(result.get('price_min')).toBe('10')
  })
  it('drops empty filters and keeps the selected page', () => {
    const result = new URLSearchParams(withFilterDraft('?page=3&q=old', { q: '', price_min: '', price_max: '' }))
    expect(result.has('q')).toBe(false)
    expect(result.get('page')).toBe('3')
  })
  it('trims surrounding whitespace before updating the URL', () => {
    expect(new URLSearchParams(withFilterDraft('', { q: '  table ', price_min: '', price_max: '' })).get('q')).toBe('table')
  })
})
