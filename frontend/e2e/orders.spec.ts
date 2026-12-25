import { expect, test } from '@playwright/test'

test('guest cart transfers on login and can be checked out', async ({ page }, testInfo) => {
  await page.goto('/')
  await page.locator('.product-card').first().click()
  await page.getByRole('button', { name: 'Добавить в корзину' }).click()
  await page.getByRole('link', { name: /Корзина/ }).click()
  await page.getByRole('link', { name: 'Оформить заказ' }).click()
  await page.getByLabel('Имя пользователя').fill('buyer')
  await page.getByLabel('Пароль').fill('buyer12345')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page).toHaveURL(/checkout/)
  await expect(page.getByRole('link', { name: /Корзина: 1 шт/ })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('lab9-checkout.png'), fullPage: true })
  await page.getByLabel('Получатель').fill('Тестовый покупатель')
  await page.getByLabel('Телефон').fill('+7 999 123-45-67')
  await page.getByLabel('Электронная почта').fill('buyer@example.com')
  await page.getByRole('button', { name: 'Подтвердить заказ' }).click()
  await expect(page.getByText('Заказ оформлен. Спасибо!')).toBeVisible()
})

test('manager can confirm an order with a comment', async ({ page }, testInfo) => {
  const tokenResponse = await page.request.post('/api/auth/token/', { data: { username: 'buyer', password: 'buyer12345' } })
  const token = (await tokenResponse.json()).access as string
  const productsResponse = await page.request.get('/api/catalog/products/')
  const products = (await productsResponse.json()).results as Array<{ id: number; in_stock: boolean }>
  const product = products.find(item => item.in_stock)
  if (!product) throw new Error('В каталоге нет товара в наличии')
  const headers = { Authorization: `Bearer ${token}` }
  const added = await page.request.post('/api/cart/items/', { headers, data: { product: product.id, quantity: 1 } })
  expect(added.ok()).toBeTruthy()
  const placed = await page.request.post('/api/orders/', { headers, data: { full_name: 'E2E Покупатель', phone: '+7 999 123-45-67', email: 'e2e@example.com', delivery_method: 'pickup' } })
  expect(placed.ok()).toBeTruthy()
  await page.goto('/login?next=%2Fmanager%2Forders')
  await page.getByLabel('Имя пользователя').fill('manager')
  await page.getByLabel('Пароль').fill('manager12345')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page).toHaveURL(/manager\/orders/)
  const firstAction = page.getByRole('button', { name: 'Подтвердить' }).first()
  await expect(firstAction).toBeVisible()
  await firstAction.click()
  await page.getByRole('dialog').getByRole('button', { name: 'Подтвердить' }).click()
  await expect(page.getByRole('cell', { name: 'Подтверждён' }).first()).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('lab9-manager-orders.png'), fullPage: true })
})

test('buyer is denied access to manager orders', async ({ page }, testInfo) => {
  await page.goto('/login?next=%2Fmanager%2Forders')
  await page.getByLabel('Имя пользователя').fill('buyer')
  await page.getByLabel('Пароль').fill('buyer12345')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByRole('heading', { name: 'Нет доступа' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('lab9-buyer-denied.png'), fullPage: true })
})
