import type { KlineInterval, KlineResponse, MarketTicker, OrderBookResponse, TickerResponse } from '@/types/market'
import type { Order, OrderHistoryPage, SubmitOrderPayload } from '@/types/order'
import type { Trade } from '@/types/trading'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { buildMockOrder, getMockOpenOrders, getMockTradesPage } from '@/mock/orders'
import { getMockTrades } from '@/mock/trades'
import { getMockKlines } from '@/mock/kline'
import { getMockOrderBook } from '@/mock/orderbook'
import {
  getMockAllTickers,
  getMockMarketSummaries,
  getMockTickerFor,
  mockBasePrice,
} from '@/mock/markets'
import {
  INTERVAL_TO_PERIOD,
  toKlines,
  toMarketId,
  toMarketSummaries,
  toMarketTicker,
  toOrder,
  toOrderBook,
  toPublicTrade,
  toTickerMap,
  type BackendOrderBookResponse,
  type BackendOrder,
  type BackendTickerResponse,
  type BackendTrade,
  type MarketSummary,
} from './adapters'
import { apiGet, apiPost, toApiError } from './http'

/**
 * ============================================================
 * 交易 API 门面层（现货 + 公开行情）
 * 端点契约见 doc/frontend-api.md：
 *
 * 公开行情（无需认证）：
 *   GET /api/exchange/public/markets/:market/tickers
 *   GET /api/exchange/public/markets/:market/k-line?period=<分钟>
 *   GET /api/exchange/public/markets/:market/order-book
 *   GET /api/exchange/public/markets/:market/trades
 *
 * 现货委托（需会话）：
 *   GET  /api/exchange/market/orders?market=&state=wait|done
 *   POST /api/exchange/market/orders
 *   POST /api/exchange/market/orders/:id/cancel
 *   GET  /api/exchange/market/trades?market=
 *
 * 后端不可达降级：网络错误 / 网关错误 / 端点缺失时自动回退
 * Mock 引擎（app/mock/*），保证演示环境全程可用；后端恢复后
 * 下一次请求即自动切回真实数据，调用方（stores/组件）无感知。
 * ============================================================
 */

export function withLatency<T>(data: T, ms = 200): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}

const ORDER_BOOK_DEPTH_LIMIT = 100

/** 判定是否应回退 Mock：网络不可达(0) / 网关与服务端错误(>=500) / 端点缺失(404) */
function shouldFallbackToMock(error: unknown): boolean {
  const status = toApiError(error).status
  return status === 0 || status === 404 || status >= 500
}

async function withMockFallback<T>(
  real: () => Promise<T>,
  fallback: () => T | Promise<T>,
): Promise<T> {
  try {
    return await real()
  } catch (error) {
    if (shouldFallbackToMock(error)) {
      console.warn('[api] 后端不可用，回退 Mock 数据', error)
      return await fallback()
    }
    throw error
  }
}

/** GET /api/exchange/public/markets —— 市场集合是动态数据，禁止硬编码 */
export async function getMarkets(): Promise<MarketSummary[]> {
  return withMockFallback(
    async () => {
      const rows = await apiGet<unknown>('/api/exchange/public/markets')
      return toMarketSummaries(rows)
    },
    getMockMarketSummaries,
  )
}

/**
 * GET /api/exchange/public/markets/tickers —— 全市场 ticker。
 * 返回结构兼容映射与数组两种形态，键统一为大写 symbol。
 */
export function getAllTickers(): Promise<Map<string, MarketTicker>> {
  return withMockFallback(
    () => apiGet<unknown>('/api/exchange/public/markets/tickers').then(toTickerMap),
    getMockAllTickers,
  )
}

/** GET /api/exchange/public/markets/:market/tickers */
export function getTicker(symbol = DEFAULT_SYMBOL, _price?: number): Promise<TickerResponse> {
  return withMockFallback(
    async () => {
      const raw = await apiGet<BackendTickerResponse>(
        `/api/exchange/public/markets/${toMarketId(symbol)}/tickers`,
      )
      return { symbol, ticker: toMarketTicker(raw, symbol) }
    },
    async () => ({ symbol, ticker: getMockTickerFor(symbol) }),
  )
}

/** GET /api/exchange/public/markets/:market/k-line?period=1&limit=320 */
export function getKlines(
  symbol = DEFAULT_SYMBOL,
  interval: KlineInterval,
  limit = 320,
): Promise<KlineResponse> {
  return withMockFallback(
    async () => {
      const rows = await apiGet<unknown[]>(
        `/api/exchange/public/markets/${toMarketId(symbol)}/k-line`,
        { period: INTERVAL_TO_PERIOD[interval], limit },
      )
      return { symbol, interval, candles: toKlines(rows) }
    },
    async () => getMockKlines(interval, symbol, limit),
  )
}

/** GET /api/exchange/public/markets/:market/order-book?limit=100 */
export function getOrderBook(symbol = DEFAULT_SYMBOL, _price?: number): Promise<OrderBookResponse> {
  return withMockFallback(
    async () => {
      const raw = await apiGet<BackendOrderBookResponse>(
        `/api/exchange/public/markets/${toMarketId(symbol)}/order-book`,
        { limit: ORDER_BOOK_DEPTH_LIMIT },
      )
      return toOrderBook(raw, symbol)
    },
    async () => {
      const book = getMockOrderBook(symbol, mockBasePrice(symbol))
      return { symbol: book.symbol, asks: book.asks, bids: book.bids, timestamp: book.timestamp }
    },
  )
}

/** GET /api/exchange/public/markets/:market/trades?limit=40 */
export function getRecentTrades(symbol = DEFAULT_SYMBOL, limit = 40): Promise<Trade[]> {
  return withMockFallback(
    async () => {
      const rows = await apiGet<BackendTrade[] | { list?: BackendTrade[] }>(
        `/api/exchange/public/markets/${toMarketId(symbol)}/trades`,
        { limit },
      )
      const list = Array.isArray(rows) ? rows : (rows?.list ?? [])
      return list.map((row) => toPublicTrade(row, symbol))
    },
    async () => getMockTrades(symbol, limit),
  )
}

function buildOrderBody(payload: SubmitOrderPayload): Record<string, string> {
  const body: Record<string, string> = {
    market: toMarketId(payload.symbol),
    side: payload.side,
    ord_type: payload.type,
    volume: String(payload.amount),
  }
  if (payload.type === 'limit') {
    body.price = String(payload.price)
  }
  return body
}

/** POST /api/exchange/market/orders —— 撮合服务独立化后此 URL 可能迁移至 /api/liquidity/* */
export function createOrder(payload: SubmitOrderPayload): Promise<Order> {
  return withMockFallback(
    async () => {
      const raw = await apiPost<BackendOrder>('/api/exchange/market/orders', buildOrderBody(payload))
      return toOrder(raw, payload.symbol)
    },
    async () =>
      buildMockOrder({
        side: payload.side,
        type: payload.type,
        price: payload.price || mockBasePrice(payload.symbol),
        amount: payload.amount,
        symbol: payload.symbol,
        market: 'spot',
      }),
  )
}

/** GET /api/exchange/market/orders?market=btcusdt&state=wait|done */
async function listOrders(
  symbol: string,
  state: 'wait' | 'done',
  limit = 100,
): Promise<Order[]> {
  return withMockFallback(
    async () => {
      const rows = await apiGet<BackendOrder[] | { list?: BackendOrder[] }>(
        '/api/exchange/market/orders',
        { market: toMarketId(symbol), state, page: 1, limit },
      )
      const list = Array.isArray(rows) ? rows : (rows?.list ?? [])
      return list.map((row) => toOrder(row, symbol))
    },
    async () =>
      state === 'wait' ? getMockOpenOrders(symbol, 'spot') : getMockTradesPage('spot', symbol).orders,
  )
}

/** GET /api/exchange/market/trades?market=btcusdt（当前账户成交记录，含手续费） */
async function listAccountTrades(symbol: string, limit = 100): Promise<Trade[]> {
  return withMockFallback(
    async () => {
      const rows = await apiGet<BackendTrade[] | { list?: BackendTrade[] }>(
        '/api/exchange/market/trades',
        { market: toMarketId(symbol), page: 1, limit },
      )
      const list = Array.isArray(rows) ? rows : (rows?.list ?? [])
      return list.map((row) => ({ ...toPublicTrade(row, symbol), fee: Number(row.fee ?? 0) || undefined }))
    },
    async () => getMockTradesPage('spot', symbol).trades,
  )
}

/** GET /api/exchange/market/orders?state=done + /market/trades 组合成历史页 */
export function getOrderHistory(symbol = DEFAULT_SYMBOL): Promise<OrderHistoryPage> {
  return withMockFallback(
    async () => {
      const [orders, trades] = await Promise.all([listOrders(symbol, 'done'), listAccountTrades(symbol)])
      return { orders, trades }
    },
    // listOrders/listAccountTrades 已各自带降级，这里兜底整页失败的场景
    async () => getMockTradesPage('spot', symbol),
  )
}

/** GET /api/exchange/market/orders?market=btcusdt&state=wait */
export function getOpenOrders(symbol = DEFAULT_SYMBOL): Promise<Order[]> {
  return listOrders(symbol, 'wait')
}

/** POST /api/exchange/market/orders/:id/cancel */
export function cancelOrder(orderId: string): Promise<{ id: string }> {
  return withMockFallback(
    async () => {
      await apiPost<BackendOrder>(`/api/exchange/market/orders/${orderId}/cancel`)
      return { id: orderId }
    },
    async () => ({ id: orderId }),
  )
}
