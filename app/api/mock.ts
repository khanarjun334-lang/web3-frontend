/**
 * Mock 分发 — devMode=true 时 http.ts 直接返回此处数据，不发真请求
 * 所有 Mock 的字段/格式严格对齐 doc/frontend-api.md 与 adapters 期望的后端原样
 */
import { createMockKlines, createMockOrderBook, createMockTicker, createMockTrades } from '@/mocks/marketMock'

const MOCK_MARKETS = [
  { id: 'btcusdt', base_unit: 'btc', quote_unit: 'usdt', name: 'BTC/USDT' },
  { id: 'ethusdt', base_unit: 'eth', quote_unit: 'usdt', name: 'ETH/USDT' },
  { id: 'solusdt', base_unit: 'sol', quote_unit: 'usdt', name: 'SOL/USDT' },
  { id: 'bnbusdt', base_unit: 'bnb', quote_unit: 'usdt', name: 'BNB/USDT' },
  { id: 'xrpusdt', base_unit: 'xrp', quote_unit: 'usdt', name: 'XRP/USDT' },
  { id: 'dogeusdt', base_unit: 'doge', quote_unit: 'usdt', name: 'DOGE/USDT' },
  { id: 'avaxusdt', base_unit: 'avax', quote_unit: 'usdt', name: 'AVAX/USDT' },
  { id: 'linkusdt', base_unit: 'link', quote_unit: 'usdt', name: 'LINK/USDT' },
  { id: 'ltcusdt', base_unit: 'ltc', quote_unit: 'usdt', name: 'LTC/USDT' },
  { id: 'adausdt', base_unit: 'ada', quote_unit: 'usdt', name: 'ADA/USDT' },
  { id: 'dotusdt', base_unit: 'dot', quote_unit: 'usdt', name: 'DOT/USDT' },
  { id: 'maticusdt', base_unit: 'matic', quote_unit: 'usdt', name: 'MATIC/USDT' },
]

function mockMarkets() { return MOCK_MARKETS }

function mockTickersMap() {
  const map: Record<string, unknown> = {}
  for (const m of MOCK_MARKETS) {
    const t = createMockTicker(m.id.toUpperCase())
    // 后端原样： { btcusdt: { ticker: { last, open, high, low, volume, avg_price, price_change_percent } } } 或直接 { last, open ... }
    map[m.id] = {
      at: t.timestamp,
      ticker: {
        last: String(t.lastPrice),
        open: String(t.lastPrice - t.priceChange24h),
        high: String(t.high24h),
        low: String(t.low24h),
        volume: String(t.volume24h),
        avg_price: String(t.lastPrice),
        price_change_percent: `${t.priceChangePercent24h}%`,
      },
    }
  }
  return map
}

function mockSingleTicker(market: string) {
  const t = createMockTicker(market.toUpperCase())
  return {
    [market.toLowerCase()]: {
      at: t.timestamp,
      ticker: {
        last: String(t.lastPrice),
        open: String(t.lastPrice - t.priceChange24h),
        high: String(t.high24h),
        low: String(t.low24h),
        volume: String(t.volume24h),
        avg_price: String(t.lastPrice),
        price_change_percent: `${t.priceChangePercent24h}%`,
      },
    },
  }
}

function mockKlines(market: string, query?: Record<string, unknown>) {
  const period = Number(query?.period ?? 1)
  const limit = Number(query?.limit ?? 24)
  const map: Record<number, string> = { 1: '1m', 5: '5m', 15: '15m', 60: '1H', 240: '4H', 1440: '1D' }
  const interval = (map[period] ?? '1m') as '1m' | '5m' | '15m' | '1H' | '4H' | '1D'
  const klines = createMockKlines(market.toUpperCase(), interval, limit)
  return klines.map(k => [k.time, String(k.open), String(k.high), String(k.low), String(k.close), String(k.volume)])
}

function mockOrderBook(market: string) {
  const ob = createMockOrderBook(market.toUpperCase())
  return {
    asks: ob.asks.map(a => ({ price: String(a.price), remaining_volume: String(a.amount) })),
    bids: ob.bids.map(b => ({ price: String(b.price), remaining_volume: String(b.amount) })),
    timestamp: ob.timestamp,
  }
}

function mockTrades(market: string) {
  const trades = createMockTrades(market.toUpperCase(), 24)
  return trades.map(t => ({
    id: t.id,
    price: String(t.price),
    amount: String(t.amount),
    created_at: t.time,
    taker_type: t.side,
    market: market.toLowerCase(),
  }))
}

function mockCurrencies() {
  return [
    { id: 'btc', name: 'Bitcoin', type: 'coin', deposit_enabled: true, withdrawal_enabled: true, precision: 8 },
    { id: 'eth', name: 'Ethereum', type: 'coin', deposit_enabled: true, withdrawal_enabled: true, precision: 8 },
    { id: 'usdt', name: 'Tether', type: 'coin', deposit_enabled: true, withdrawal_enabled: true, precision: 6 },
    { id: 'sol', name: 'Solana', type: 'coin', deposit_enabled: true, withdrawal_enabled: true, precision: 6 },
  ]
}

function mockBalances() {
  return [
    { currency: 'btc', balance: '1.2842', locked: '0.1' },
    { currency: 'eth', balance: '12.04', locked: '0.5' },
    { currency: 'usdt', balance: '86420.12', locked: '1200' },
    { currency: 'sol', balance: '42.5', locked: '2' },
  ]
}

/** 主分发 */
export function getMockResponse(path: string, query?: Record<string, unknown>, method = 'GET'): unknown | null {
  // 标准化 path：去掉 /api 前缀后的判断
  const p = path.toLowerCase()

  // 公开行情
  if (p === '/api/exchange/public/markets' && method === 'GET') return mockMarkets()
  if (p === '/api/exchange/public/markets/tickers' && method === 'GET') return mockTickersMap()
  if (p.startsWith('/api/exchange/public/markets/') && p.endsWith('/tickers') && method === 'GET') {
    const m = p.match(/\/markets\/([^/]+)\/tickers/)
    return mockSingleTicker(m?.[1] ?? 'btcusdt')
  }
  if (p.includes('/k-line') && method === 'GET') {
    const m = p.match(/\/markets\/([^/]+)\/k-line/)
    return mockKlines(m?.[1] ?? 'btcusdt', query)
  }
  if (p.includes('/order-book') && method === 'GET') {
    const m = p.match(/\/markets\/([^/]+)\/order-book/)
    return mockOrderBook(m?.[1] ?? 'btcusdt')
  }
  if (p.match(/\/public\/markets\/[^/]+\/trades/) && method === 'GET') {
    const m = p.match(/\/markets\/([^/]+)\/trades/)
    return mockTrades(m?.[1] ?? 'btcusdt')
  }
  if (p === '/api/exchange/public/currencies') return mockCurrencies()
  if (p === '/api/exchange/public/member-levels') return { deposit: 0, withdraw: 0, trading: 0 }

  // 私有 - 资产/订单
  if (p === '/api/exchange/account/balances' && method === 'GET') return mockBalances()
  if (p.startsWith('/api/exchange/account/balances/')) return { currency: p.split('/').pop(), balance: '0', locked: '0' }
  if (p === '/api/exchange/market/orders' && method === 'GET') {
    // 区分 wait/done
    const state = String(query?.state ?? 'wait')
    if (state === 'wait') {
      return [
        { id: 'o1', market: 'btcusdt', side: 'buy', ord_type: 'limit', price: '67000', origin_volume: '0.1', executed_volume: '0', state: 'wait', created_at: Math.floor(Date.now()/1000) },
        { id: 'o2', market: 'ethusdt', side: 'sell', ord_type: 'limit', price: '3400', origin_volume: '1', executed_volume: '0', state: 'wait', created_at: Math.floor(Date.now()/1000) },
      ]
    }
    return [
      { id: 'h1', market: 'btcusdt', side: 'buy', ord_type: 'limit', price: '66000', origin_volume: '0.2', executed_volume: '0.2', state: 'done', created_at: Math.floor(Date.now()/1000)-3600 },
    ]
  }
  if (p === '/api/exchange/market/trades' && method === 'GET') {
    return mockTrades('btcusdt').slice(0, 8)
  }
  if (p.includes('/market/orders/') && p.endsWith('/cancel') && method === 'POST') return { id: p.split('/').slice(-2)[0] }
  if (p === '/api/exchange/market/orders/cancel' && method === 'POST') return []
  if (p === '/api/exchange/market/orders' && method === 'POST') {
    // 模拟下单直接成功（body 为 buildOrderBody，已在上层透传）
    return { id: 'mock-'+Date.now(), market: 'btcusdt', side: 'buy', ord_type: 'limit', price: '67000', origin_volume: '0.1', executed_volume: '0', state: 'wait', created_at: Math.floor(Date.now()/1000) }
  }

  // Auth / Profile
  if (p === '/api/auth/identity/configs') return { password_regexp: '^(?=.*[A-Za-z])(?=.*\\d).{8,}$' }
  if (p === '/api/auth/resource/users/me') return { uid: 'mock-user-001', email: 'mock@demo.exchange', nickname: 'Mock Trader', level: 3, state: 'active', created_at: Math.floor(Date.now()/1000)-86400*30 }
  if (p === '/api/auth/resource/labels') return []
  if (p === '/api/auth/resource/api_keys') return []
  if (p.startsWith('/api/auth/resource/users/activity/')) return []
  if (p === '/api/exchange/account/balances') return mockBalances()
  if (p === '/api/exchange/account/beneficiaries') return []
  if (p === '/api/exchange/account/deposits') return { list: [] }
  if (p === '/api/exchange/account/withdraws') return { list: [] }
  if (p === '/api/exchange/account/transactions') return { list: [] }

  // 未覆盖的返回 null 表示不 mock，走真请求
  return null
}

export function isMockPath(path: string): boolean {
  return getMockResponse(path) !== null
}
