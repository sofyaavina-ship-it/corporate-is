const ACCESS_KEY = 'shop-access'
const REFRESH_KEY = 'shop-refresh'

export const tokens = {
  access: () => localStorage.getItem(ACCESS_KEY),
  refresh: () => localStorage.getItem(REFRESH_KEY),
  save(value: { access: string; refresh?: string }) {
    localStorage.setItem(ACCESS_KEY, value.access)
    if (value.refresh) localStorage.setItem(REFRESH_KEY, value.refresh)
  },
  clear() { localStorage.removeItem(ACCESS_KEY); localStorage.removeItem(REFRESH_KEY) },
}
