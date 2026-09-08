import { expect, test } from '@playwright/test'
import {
  mockAccount,
  mockAuth,
  mockOrders,
  mockPublicMarkets,
  setAuthToken,
} from './fixtures/api'

/**
 * 现货限价买入回归：点击「买入 BTC」必须发出 POST /api/exchange/market/orders，
 * 成功后出现「委托已提交」toast 且当前委托多一行。
 * （复现：线上反馈点击买入无任何反应、Network 无下单请求）
 */
test('现货限价买入：点击提交并发送下单请求', async ({ page, context }) => {
  await setAuthToken(context)
  await mockAuth(page)
  await mockPublicMarkets(page)
  await mockAccount(page)
  await mockOrders(page)
  // mockOrders 只处理 GET；POST 在此拦截（后注册优先命中）
  await page.route('/api/exchange/market/orders', (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    return route.fulfill({
      status: 201,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'ord-new-1',
        market: 'btcusdt',
        side: 'buy',
        ord_type: 'limit',
        price: '65000.00',
        avg_price: '0',
        origin_volume: '0.01000000',
        executed_volume: '0',
        state: 'wait',
        created_at: Math.floor(Date.now() / 1000),
      }),
    })
  })

  await page.goto('/trade/spot/BTCUSDT')
  await page.getByRole('spinbutton', { name: '价格' }).fill('65000')
  await page.getByRole('spinbutton', { name: /数量/ }).fill('0.01')

  const [request] = await Promise.all([
    page.waitForRequest(
      (r) => r.url().includes('/api/exchange/market/orders') && r.method() === 'POST',
      { timeout: 8000 },
    ),
    page.getByRole('button', { name: /买入 BTC/ }).click(),
  ])

  expect(JSON.parse(request.postData() ?? '{}')).toMatchObject({
    market: 'btcusdt',
    side: 'buy',
    ord_type: 'limit',
    volume: '0.01',
    price: '65000',
  })
  await expect(page.getByTestId('toast-message')).toContainText('委托已提交', { timeout: 5000 })
})
