import { describe, expect, it } from 'vitest'
import { buildCategoryTree } from './categoryTree'
import type { Category } from '../api/client'

const values: Category[] = [
  { id: 1, name: 'Техника', slug: 'tech', parent: null },
  { id: 2, name: 'Компьютеры', slug: 'pc', parent: 'tech' },
  { id: 3, name: 'Ноутбуки', slug: 'laptops', parent: 'pc' },
]

describe('buildCategoryTree', () => {
  it('nests categories by parent slug at all levels', () => {
    const tree = buildCategoryTree(values)
    expect(tree.map(item => item.slug)).toEqual(['tech'])
    expect(tree[0].children[0].children[0].slug).toBe('laptops')
  })
})
