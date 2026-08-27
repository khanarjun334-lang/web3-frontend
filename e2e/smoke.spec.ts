import { expect, test } from '@playwright/test'
import { mockAuth, mockPublicMarkets } from './fixtures/api'

test('首页可访问并导航到现货交易终端', async ({ page }) => {
  await mockPublicMarkets(page)

  await page.goto('/')
  await expect(page).toHaveTitle(/Demo Exchange/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByTestId('market-preview')).toBeVisible()

  await page.getByRole('button', { name: /开始交易|Start Trading/ }).first().click()
  await expect(page).toHaveURL(/\/trade\/spot\/BTCUSDT/)
})

test('旧路由 /trade 重定向到现货终端', async ({ page }) => {
  await page.goto('/trade')
  await expect(page).toHaveURL(/\/trade\/spot\/BTCUSDT/)
})

test('旧路由 /futures 指向合约占位页（功能未实现）', async ({ page }) => {
  await page.goto('/futures')
  await expect(page).toHaveURL(/\/trade\/futures\/BTCUSDT/)
  await expect(page.getByText(/功能未实现|not implemented/i)).toBeVisible()
})

test('登录页可访问并完成登录（含验证、加载、错误）', async ({ page }) => {
  await mockAuth(page)
  await mockPublicMarkets(page)

  await page.goto('/auth/login')
  await expect(page.getByRole('heading', { name: /登录|Log In/ })).toBeVisible()

  // Validation: empty email
  await page.getByRole('button', { name: /登录|Log In/ }).click()
  await expect(page.getByTestId('login-error')).toContainText(/邮箱|Email/)

  // API error: wrong password
  await page.getByLabel(/邮箱|Email/).fill('demo@example.com')
  await page.getByLabel(/密码|Password/).fill('wrong')
  await page.getByRole('button', { name: /登录|Log In/ }).click()
  await expect(page.getByTestId('login-error')).toBeVisible()

  // Success
  await page.getByLabel(/密码|Password/).fill('demo123')
  await page.getByRole('button', { name: /登录|Log In/ }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByText('Demo User')).toBeVisible()
})

test('登录 OTP 流程', async ({ page }) => {
  await mockAuth(page, { requireOtp: true })

  await page.goto('/auth/login')
  await page.getByLabel(/邮箱|Email/).fill('otp@example.com')
  await page.getByLabel(/密码|Password/).fill('demo123')
  await page.getByRole('button', { name: /登录|Log In/ }).click()

  await expect(page.getByTestId('otp-tip')).toBeVisible()
  await page.getByLabel(/验证码|Verification Code/).fill('123456')
  await page.getByRole('button', { name: /验证并登录|Verify & Log In/ }).click()
  await expect(page).toHaveURL('/')
})
