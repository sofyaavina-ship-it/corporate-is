import type { Category } from '../api/client'

export function categoryPath(category: Category, categories: Category[]) {
  const path = [category]
  const seen = new Set([category.slug])
  let current = category
  while (current.parent && !seen.has(current.parent)) {
    const parent = categories.find(item => item.slug === current.parent)
    if (!parent) break
    path.unshift(parent)
    seen.add(parent.slug)
    current = parent
  }
  return path
}
