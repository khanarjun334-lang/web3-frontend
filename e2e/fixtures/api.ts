import type { BrowserContext, Page, Request } from '@playwright/test'

export const TOKEN_KEY = 'Demo Exchange:token'

export async function setAuthToken(context: BrowserContext, token = 'mock-token') {
  await context.addInitScript(
    ({ key, value }: { key: string; value: string }) => {
      try {
        localStorage.setItem(key, value)
      } catch {}
    },
    { key: TOKEN_KEY, value: token },
  )
}

function routeUrl(request: Request) {
  return new URL(request.url())
}

function json(body: unknown, status = 200) {
  return {
    status,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

function serverError() {
  return json({ errors: ['server.error'] }, 500)
}

/* ---------- Public market data ---------- */

export const MOCK_MARKETS = [
  { id: 'btcusdt', base_unit: 'btc', quote_unit: 'usdt' },
  { id: 'ethusdt', base_unit: 'eth', quote_unit: 'usdt' },
  { id: 'solusdt', base_unit: 'sol', quote_unit: 'usdt' },
]

export const MOCK_TICKERS: Record<string, unknown> = {
  btcusdt: {
    last: '65000.00',
    open: '64000.00',
    high: '66000.00',
    low: '63000.00',
    volume: '1200',
    quote_volume: '78000000',
    price_change_percent: '1.56',
    at: Math.floor(Date.now() / 1000),
  },
  ethusdt: {
    last: '3500.00',
    open: '3450.00',
    high: '3550.00',
    low: '3400.00',
    volume: '5000',
    quote_volume: '17500000',
    price_change_percent: '1.45',
    at: Math.floor(Date.now() / 1000),
  },
  solusdt: {
    last: '150.00',
    open: '148.00',
    high: '152.00',
    low: '147.00',
    volume: '8000',
    quote_volume: '1200000',
    price_change_percent: '1.35',
    at: Math.floor(Date.now() / 1000),
  },
}

export async function mockPublicMarkets(
  page: Page,
  options: { markets?: unknown[]; tickers?: Record<string, unknown>; error?: boolean } = {},
) {
  await page.route('/api/exchange/public/markets', (route) => {
    if (options.error) return route.fulfill(serverError())
    return route.fulfill(json(options.markets ?? MOCK_MARKETS))
  })
  await page.route('/api/exchange/public/markets/tickers', (route) => {
    if (options.error) return route.fulfill(serverError())
    return route.fulfill(json(options.tickers ?? MOCK_TICKERS))
  })
}

/* ---------- Auth ---------- */

export const MOCK_USER = {
  uid: 'u-demo-1',
  email: 'demo@example.com',
  username: 'demo',
  nickname: 'Demo User',
  state: 'active',
  level: 2,
  created_at: Math.floor(Date.now() / 1000) - 86400 * 30,
}

export async function mockAuth(
  page: Page,
  options: { user?: unknown; requireOtp?: boolean; invalidPassword?: boolean } = {},
) {
  await page.route('**/api/auth/identity/sessions', (route) => {
    const request = route.request()
    if (request.method() === 'DELETE') return route.fulfill({ status: 204 })
    if (request.method() !== 'POST') return route.continue()
    const raw = request.postData() ?? ''
    let postData: Record<string, string> | null = null
    try {
      postData = JSON.parse(raw) as Record<string, string>
    } catch {
      postData = null
    }
    if (postData?.password && postData.password !== 'demo123') {
      return route.fulfill(json({ errors: ['identity.session.invalid_credentials'] }, 401))
    }
    if (options.requireOtp && !postData?.otp_code) {
      return route.fulfill(json({ errors: ['identity.session.missing_otp'] }, 403))
    }
    return route.fulfill(json(options.user ?? MOCK_USER))
  })

  await page.route('**/api/auth/resource/users/me', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    return route.fulfill(json(options.user ?? MOCK_USER))
  })
}

/* ---------- Account / wallet ---------- */

export const MOCK_BALANCES = [
  { currency: 'usdt', balance: '10000.00', locked: '0' },
  { currency: 'btc', balance: '0.50000000', locked: '0.10000000' },
  { currency: 'eth', balance: '2.00000000', locked: '0' },
]

export const MOCK_DEPOSITS = [
  {
    id: 'dep-1',
    currency: 'usdt',
    amount: '1000',
    txid: '0xaaa',
    confirmations: 6,
    state: 'collected',
    created_at: Math.floor(Date.now() / 1000) - 3600,
  },
]

export const MOCK_WITHDRAWS = [
  {
    id: 'wd-1',
    currency: 'usdt',
    amount: '500',
    rid: '0xbbb',
    state: 'succeed',
    created_at: Math.floor(Date.now() / 1000) - 7200,
  },
]

export const MOCK_TRANSACTIONS = [
  {
    id: 'tx-1',
    currency: 'usdt',
    amount: '-50',
    balance: '9950',
    kind: 'fee',
    created_at: Math.floor(Date.now() / 1000) - 1800,
  },
]

export async function mockAccount(
  page: Page,
  options: {
    balances?: unknown[]
    deposits?: unknown[]
    withdraws?: unknown[]
    transactions?: unknown[]
    beneficiaries?: unknown[]
    depositAddress?: unknown
    errorBalances?: boolean
    errorRecords?: boolean
  } = {},
) {
  await page.route('/api/exchange/account/balances', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    if (options.errorBalances) return route.fulfill(serverError())
    return route.fulfill(json(options.balances ?? MOCK_BALANCES))
  })

  await page.route('/api/exchange/account/deposit_address/**', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    return route.fulfill(
      json(
        options.depositAddress ?? {
          currencies: ['usdt'],
          address: '0xMOCKDEPOSITADDRESS',
          state: 'ready',
        },
      ),
    )
  })

  await page.route('/api/exchange/account/deposits*', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    if (options.errorRecords) return route.fulfill(serverError())
    return route.fulfill(json({ list: options.deposits ?? MOCK_DEPOSITS }))
  })

  await page.route('/api/exchange/account/withdraws*', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    if (options.errorRecords) return route.fulfill(serverError())
    return route.fulfill(json({ list: options.withdraws ?? MOCK_WITHDRAWS }))
  })

  await page.route('/api/exchange/account/transactions*', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    if (options.errorRecords) return route.fulfill(serverError())
    return route.fulfill(json({ list: options.transactions ?? MOCK_TRANSACTIONS }))
  })

  await page.route('/api/exchange/account/beneficiaries', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    return route.fulfill(json(options.beneficiaries ?? []))
  })
}

/* ---------- Spot orders ---------- */

export const MOCK_OPEN_ORDERS = [
  {
    id: 'ord-open-1',
    market: 'btcusdt',
    side: 'buy',
    ord_type: 'limit',
    price: '64000.00',
    avg_price: '0',
    origin_volume: '0.10000000',
    executed_volume: '0',
    state: 'wait',
    created_at: Math.floor(Date.now() / 1000) - 300,
  },
]

export const MOCK_HISTORY_ORDERS = [
  {
    id: 'ord-done-1',
    market: 'btcusdt',
    side: 'sell',
    ord_type: 'limit',
    price: '66000.00',
    avg_price: '66000.00',
    origin_volume: '0.05000000',
    executed_volume: '0.05000000',
    state: 'done',
    created_at: Math.floor(Date.now() / 1000) - 3600,
  },
  {
    id: 'ord-cancel-1',
    market: 'btcusdt',
    side: 'buy',
    ord_type: 'limit',
    price: '62000.00',
    avg_price: '0',
    origin_volume: '0.02000000',
    executed_volume: '0',
    state: 'cancel',
    created_at: Math.floor(Date.now() / 1000) - 7200,
  },
]

export const MOCK_TRADES = [
  {
    id: 'trd-1',
    market: 'btcusdt',
    price: '65000.00',
    amount: '0.05000000',
    total: '3250.00',
    taker_type: 'buy',
    fee: '0.10',
    created_at: Math.floor(Date.now() / 1000) - 3600,
  },
]

export async function mockOrders(
  page: Page,
  options: {
    open?: unknown[]
    history?: unknown[]
    trades?: unknown[]
    loadError?: boolean
    cancelError?: boolean
    cancelAll?: unknown[]
    cancelAllError?: boolean
  } = {},
) {
  await page.route('/api/exchange/market/orders*', (route) => {
    const request = route.request()
    if (request.method() !== 'GET') return route.continue()
    if (options.loadError) return route.fulfill(serverError())
    const url = routeUrl(request)
    const state = url.searchParams.get('state')
    if (state === 'wait') return route.fulfill(json(options.open ?? MOCK_OPEN_ORDERS))
    if (state === 'done') return route.fulfill(json(options.history ?? MOCK_HISTORY_ORDERS))
    return route.fulfill(json([]))
  })

  await page.route('/api/exchange/market/trades*', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    if (options.loadError) return route.fulfill(serverError())
    return route.fulfill(json(options.trades ?? MOCK_TRADES))
  })

  await page.route(/\/api\/exchange\/market\/orders\/[^/]+\/cancel$/, (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    if (options.cancelError) return route.fulfill(serverError())
    return route.fulfill(json({ id: 'cancelled' }))
  })

  // 后注册的 handler 优先匹配：拦截一键撤单（POST /orders/cancel）
  await page.route(/\/api\/exchange\/market\/orders\/cancel$/, (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    if (options.cancelAllError) return route.fulfill(serverError())
    return route.fulfill({
      status: 201,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options.cancelAll ?? []),
    })
  })
}

/* ---------- Profile ---------- */

export const MOCK_API_KEYS = [
  {
    id: 'key-1',
    kid: 'pub-mock-1',
    algorithm: 'HS256',
    created_at: Math.floor(Date.now() / 1000) - 86400,
  },
]

export const MOCK_ACTIVITIES = [
  {
    id: 'act-1',
    topic: 'login',
    result: 'success',
    user_agent: 'Mozilla/5.0 Playwright',
    created_at: Math.floor(Date.now() / 1000) - 3600,
  },
]

export async function mockProfile(
  page: Page,
  options: {
    user?: unknown
    apiKeys?: unknown[]
    activities?: unknown[]
    userError?: boolean
    apiKeysError?: boolean
    activitiesError?: boolean
    passwordError?: boolean
    createKeyError?: boolean
    deleteKeyError?: boolean
  } = {},
) {
  await page.route('/api/auth/resource/users/me', (route) => {
    if (route.request().method() === 'GET') {
      if (options.userError) return route.fulfill(serverError())
      return route.fulfill(json(options.user ?? MOCK_USER))
    }
    if (route.request().method() === 'PUT') {
      return route.fulfill(json(options.user ?? MOCK_USER))
    }
    return route.continue()
  })

  await page.route('/api/auth/resource/api_keys', (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      if (options.apiKeysError) return route.fulfill(serverError())
      return route.fulfill(json(options.apiKeys ?? MOCK_API_KEYS))
    }
    if (request.method() === 'POST') {
      if (options.createKeyError) return route.fulfill(serverError())
      return route.fulfill(
        json({
          id: 'key-new',
          kid: 'pub-mock-new',
          algorithm: 'HS256',
          secret: 'super-secret-value',
          created_at: Math.floor(Date.now() / 1000),
        }),
      )
    }
    return route.continue()
  })

  await page.route(/\/api\/auth\/resource\/api_keys\//, (route) => {
    if (route.request().method() === 'DELETE') {
      if (options.deleteKeyError) return route.fulfill(serverError())
      return route.fulfill({ status: 204 })
    }
    return route.continue()
  })

  await page.route('/api/auth/resource/users/password', (route) => {
    if (route.request().method() === 'PUT') {
      if (options.passwordError) return route.fulfill(serverError())
      return route.fulfill({ status: 204 })
    }
    return route.continue()
  })

  await page.route('/api/auth/resource/users/activity/all', (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    if (options.activitiesError) return route.fulfill(serverError())
    return route.fulfill(json(options.activities ?? MOCK_ACTIVITIES))
  })
}
