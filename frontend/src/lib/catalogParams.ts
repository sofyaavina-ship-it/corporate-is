export type CatalogFilterDraft = { q: string; price_min: string; price_max: string }

export function readFilterDraft(search: string): CatalogFilterDraft {
  const params = new URLSearchParams(search)
  return { q: params.get('q') ?? '', price_min: params.get('price_min') ?? '', price_max: params.get('price_max') ?? '' }
}

export function withFilterDraft(search: string, draft: CatalogFilterDraft) {
  const params = new URLSearchParams(search)
  for (const [key, value] of Object.entries(draft)) {
    if (value.trim()) params.set(key, value.trim())
    else params.delete(key)
  }
  return params.toString()
}
