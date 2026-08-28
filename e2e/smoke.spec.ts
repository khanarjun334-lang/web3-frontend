import { expect, test } from '@playwright/test'
import { mockAccount, mockAuth, mockOrders, mockPublicMarkets, setAuthToken } from './fixtures/api'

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

test('旧路由 /futures 指向合约终端（公开行情+下单面板占位）', async ({ page }) => {
  await mockPublicMarkets(page)
  await page.goto('/futures')
  await expect(page).toHaveURL(/\/trade\/futures\/BTCUSDT/)
  // 合约终端已上线 UI：资金费率倒计时与下单面板可见（后端接口待接入）
  await expect(page.getByText(/资金费倒计时|Funding In/i)).toBeVisible()
  await expect(page.getByRole('button', { name: /买入\/做多|Buy \/ Long/i })).toBeVisible()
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

test('头部登录按钮打开弹窗登录（不跳页）', async ({ page }) => {
  await mockAuth(page)
  await mockPublicMarkets(page)

  await page.goto('/')
  // header 的登录按钮（弹窗提交按钮同名，first() 取 header 先渲染的）
  await page.getByRole('button', { name: '登录', exact: true }).first().click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(/\/$/)

  await dialog.getByLabel(/邮箱|Email/).fill('demo@example.com')
  await dialog.getByLabel(/密码|Password/).fill('demo123')
  await dialog.getByRole('button', { name: '登录' }).click()

  // 登录成功整页 reload → header 呈现登录态
  await expect(page.getByText('Demo User')).toBeVisible({ timeout: 5000 })
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('现货终端市场切换弹窗：搜索并跳转交易对', async ({ page }) => {
  await mockPublicMarkets(page)

  await page.goto('/trade/spot/BTCUSDT')

  // 点击交易对打开市场切换弹层（trigger title 为 i18n 文案）
  await page.getByTitle(/点击切换交易对|Click to switch market/i).click()
  const searchBox = page.getByPlaceholder(/搜索币种|Find Coin/i)
  await expect(searchBox).toBeVisible()
  await searchBox.fill('eth')

  await page.getByRole('button', { name: /ethusdt/i }).first().click()
  await expect(page).toHaveURL(/\/trade\/spot\/ETHUSDT/)
})

test('现货终端一键撤单：应用内确认对话框', async ({ page }) => {
  await setAuthToken(page.context())
  await mockPublicMarkets(page)
  await mockAccount(page)
  await mockOrders(page, { cancelAll: [{ id: 'ord-open-1' }] })

  await page.goto('/trade/spot/BTCUSDT')

  const cancelAllBtn = page.getByRole('button', { name: /撤销全部|Cancel All/i })
  await expect(cancelAllBtn).toBeVisible()
  await cancelAllBtn.click()

  // 原生 confirm 已替换为应用内 alertdialog
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: /撤销全部|Cancel All/i }).click()

  await expect(page.getByText(/已撤销 1 个委托|Cancelled 1 order/i)).toBeVisible()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
})
