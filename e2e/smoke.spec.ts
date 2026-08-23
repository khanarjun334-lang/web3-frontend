import { expect, test } from '@playwright/test'

test('首页可访问并导航到现货交易终端', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/Demo Exchange/)
  await expect(page.getByRole('heading', { name: 'Demo Exchange' })).toBeVisible()

  await page.getByRole('link', { name: '现货交易' }).first().click()
  await expect(page).toHaveURL(/\/trade\/spot\/BTCUSDT/)
  await expect(page.getByText('订单簿')).toBeVisible()
  await expect(page.getByText('最近成交')).toBeVisible()
})

test('旧路由 /trade 重定向到现货终端', async ({ page }) => {
  await page.goto('/trade')
  await expect(page).toHaveURL(/\/trade\/spot\/BTCUSDT/)
  await expect(page.getByText('订单簿')).toBeVisible()
})

test('旧路由 /futures 重定向到合约终端', async ({ page }) => {
  await page.goto('/futures')
  await expect(page).toHaveURL(/\/trade\/futures\/BTCUSDT/)
  await expect(page.getByText('标记价')).toBeVisible()
})

test('登录页可访问并完成演示登录', async ({ page }) => {
  await page.goto('/auth/login')
  await expect(page.getByRole('heading', { name: '登录' })).toBeVisible()

  await page.getByLabel('用户名').fill('demo')
  await page.getByLabel('密码').fill('demo123')
  await page.getByRole('button', { name: '登录' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'Demo 用户' })).toBeVisible()
})

test('资产页展示余额', async ({ page }) => {
  await page.goto('/assets')
  await expect(page.getByRole('heading', { name: '资产' })).toBeVisible()
  await expect(page.getByText('USDT').first()).toBeVisible()
})