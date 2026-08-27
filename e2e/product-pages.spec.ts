import { expect, test } from '@playwright/test'
import {
  mockAccount,
  mockAuth,
  mockOrders,
  mockProfile,
  mockPublicMarkets,
  setAuthToken,
} from './fixtures/api'

test.describe('Assets', () => {
  test.beforeEach(async ({ page, context }) => {
    await setAuthToken(context)
    await mockAuth(page)
    await mockPublicMarkets(page)
  })

  test('加载成功：显示总资产、币种列表和资金记录', async ({ page }) => {
    await mockAccount(page)
    await page.goto('/assets')
    await expect(page.getByRole('heading', { name: '资产' })).toBeVisible()
    await expect(page.locator('[data-testid="estimated-balance"]')).toContainText('56,000')
    await expect(page.locator('[data-testid="asset-list"]')).toContainText('USDT')
    await expect(page.locator('[data-testid="asset-list"]')).toContainText('BTC')
    await expect(page.locator('[data-testid="records-panel"]')).toBeVisible()

    await page.getByRole('tab', { name: '提现记录' }).click()
    await expect(page.locator('[data-testid="records-panel"]')).toContainText('0xbbb')
  })

  test('空状态：余额和记录均为空', async ({ page }) => {
    await mockAccount(page, { balances: [], deposits: [], withdraws: [], transactions: [] })
    await page.goto('/assets')
    await expect(page.locator('[data-testid="estimated-balance"]')).toContainText('0.00')
    await expect(page.locator('[data-testid="asset-list"]')).toContainText('暂无数据')
    await expect(page.locator('[data-testid="records-panel"]')).toContainText('暂无数据')
  })

  test('余额与记录加载失败后可重试', async ({ page }) => {
    await mockAccount(page, { errorBalances: true, errorRecords: true })
    await page.goto('/assets')
    await expect(page.locator('[data-testid="estimated-balance"]')).toContainText('加载失败')
    await expect(page.locator('[data-testid="records-panel"]')).toContainText('加载失败')

    await mockAccount(page)
    await page.getByRole('button', { name: '重试' }).first().click()
    await expect(page.locator('[data-testid="estimated-balance"]')).toContainText('56,000')
    await expect(page.locator('[data-testid="asset-list"]')).toContainText('USDT')
  })

  test('移动端卡片布局', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockAccount(page)
    await page.goto('/assets')
    await expect(page.locator('[data-testid="asset-list-mobile"]')).toContainText('USDT')
    await expect(page.locator('[data-testid="asset-list-mobile"]')).toContainText('BTC')
  })
})

test.describe('Orders', () => {
  test.beforeEach(async ({ page, context }) => {
    await setAuthToken(context)
    await mockAuth(page)
  })

  test('加载成功：支持状态筛选与市场切换', async ({ page }) => {
    await mockOrders(page)
    await page.goto('/orders')
    await expect(page.getByRole('heading', { name: '委托单' })).toBeVisible()
    const list = page.locator('[data-testid="order-list"] tbody')
    await expect(list).toContainText('BTCUSDT')
    await expect(list).toContainText('未成交')
    await expect(list).toContainText('已成交')
    await expect(list).toContainText('已撤销')

    await page.getByRole('tab', { name: '当前委托' }).click()
    await expect(list).toContainText('未成交')
    await expect(list).not.toContainText('已成交')

    await page.getByRole('tab', { name: '已完成' }).click()
    await expect(list).toContainText('已成交')

    await page.getByRole('tab', { name: '已撤销' }).click()
    await expect(list).toContainText('已撤销')
  })

  test('空状态', async ({ page }) => {
    await mockOrders(page, { open: [], history: [], trades: [] })
    await page.goto('/orders')
    await expect(page.locator('[data-testid="order-list"]')).toContainText('暂无委托记录')
  })

  test('加载失败后可重试', async ({ page }) => {
    await mockOrders(page, { loadError: true })
    await page.goto('/orders')
    await expect(page.locator('[data-testid="order-list"]')).toContainText('加载失败')

    await mockOrders(page)
    await page.getByRole('button', { name: '重试' }).click()
    await expect(page.locator('[data-testid="order-list"]')).toContainText('BTCUSDT')
  })

  test('撤销订单成功并提示 Toast', async ({ page }) => {
    await mockOrders(page)
    await page.goto('/orders')
    await page.getByRole('tab', { name: '当前委托' }).click()
    // exact 匹配避免命中工具栏的「撤销全部」
    await page.getByRole('button', { name: '撤销', exact: true }).first().click()
    await expect(page.getByTestId('toast-message')).toContainText('委托已撤销', { timeout: 2000 })
  })

  test('撤销订单失败提示错误 Toast', async ({ page }) => {
    await mockOrders(page, { cancelError: true })
    await page.goto('/orders')
    await page.getByRole('tab', { name: '当前委托' }).click()
    await page.getByRole('button', { name: '撤销', exact: true }).first().click()
    await expect(page.getByTestId('toast-message')).toContainText('撤销失败', { timeout: 2000 })
  })

  test('移动端卡片布局', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockOrders(page)
    await page.goto('/orders')
    await expect(page.locator('[data-testid="order-list-mobile"]')).toContainText('BTCUSDT')
  })
})

test.describe('Profile', () => {
  test.beforeEach(async ({ page, context }) => {
    await setAuthToken(context)
    await mockAuth(page)
  })

  test('账户页显示用户信息', async ({ page }) => {
    await mockProfile(page)
    await page.goto('/profile')
    await expect(page.getByRole('heading', { name: '个人中心' })).toBeVisible()
    await expect(page.locator('[data-testid="profile-account"]')).toContainText('Demo User')
    await expect(page.locator('[data-testid="profile-account"]')).toContainText('demo@example.com')
  })

  test('安全页可查看、创建、删除 API Key', async ({ page }) => {
    await mockProfile(page)
    await page.goto('/profile')
    await page.getByRole('tab', { name: '安全中心' }).click()
    await expect(page.locator('[data-testid="profile-security"]')).toBeVisible()
    await expect(page.locator('[data-testid="profile-api-keys"]')).toContainText('pub-mock-1')

    await page.getByRole('button', { name: '创建' }).click()
    await expect(page.locator('[data-testid="profile-api-keys"]')).toContainText('super-secret-value')

    await page.locator('[data-testid="profile-api-keys"] button', { hasText: '删除' }).first().click()
    await page.locator('[data-testid="profile-api-keys"] button', { hasText: '删除' }).first().click()
    await expect(page.locator('[data-testid="profile-api-keys"]')).toContainText('暂无 API Key')
  })

  test('活动页显示记录', async ({ page }) => {
    await mockProfile(page)
    await page.goto('/profile')
    await page.getByRole('tab', { name: '活动记录' }).click()
    await expect(page.locator('[data-testid="profile-activity"]')).toContainText('login')
  })

  test('加载失败后可重试', async ({ page }) => {
    await mockProfile(page, { userError: true, apiKeysError: true, activitiesError: true })
    await page.goto('/profile')
    await expect(page.locator('[data-testid="profile-account"]')).toContainText('加载失败')

    await mockProfile(page)
    await page.getByRole('button', { name: '重试' }).first().click()
    await expect(page.locator('[data-testid="profile-account"]')).toContainText('Demo User')

    await page.getByRole('tab', { name: '安全中心' }).click()
    await page.getByRole('button', { name: '重试' }).click()
    await expect(page.locator('[data-testid="api-key-list"]')).toContainText('pub-mock-1')

    await page.getByRole('tab', { name: '活动记录' }).click()
    await page.getByRole('button', { name: '重试' }).click()
    await expect(page.locator('[data-testid="profile-activity"]')).toContainText('login')
  })
})
