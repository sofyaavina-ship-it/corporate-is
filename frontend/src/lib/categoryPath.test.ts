import { describe, expect, it } from 'vitest'
import { categoryPath } from './categoryPath'
import type { Category } from '../api/client'

const root: Category = { id: 1, name: 'Техника', slug: 'tech', parent: null }
const middle: Category = { id: 2, name: 'Компьютеры', slug: 'pc', parent: 'tech' }
const leaf: Category = { id: 3, name: 'Ноутбуки', slug: 'laptops', parent: 'pc' }

describe('categoryPath', () => {
  it('returns parent categories from root to the selected category', () => {
    expect(categoryPath(leaf, [root, middle, leaf]).map(item => item.slug)).toEqual(['tech', 'pc', 'laptops'])
  })
  it('stops safely when a parent is missing', () => {
    expect(categoryPath(leaf, [leaf]).map(item => item.slug)).toEqual(['laptops'])
  })
})
