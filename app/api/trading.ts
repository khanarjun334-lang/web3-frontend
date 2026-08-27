import type { CurrencyInfo, KlineInterval, KlineResponse, MarketTicker, MemberLevels, OrderBookResponse, TickerResponse } from '@/types/market'
import type { Order, OrderHistoryPage, SubmitOrderPayload } from '@/types/order'
import type { Trade } from '@/types/trading'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import {
  INTERVAL_TO_PERIOD,
  toCurrencies,
  toKlines,
  toMarketId,
  toMarketSummaries,
  toMarketTicker,
  toOrder,
  toOrderBook,
  toPublicTrade,
  toTickerMap,
  unwrapTickerPayload,
  type BackendOrderBookResponse,
  type BackendOrder,
  type BackendTickerResponse,
  type BackendTrade,
  type MarketSummary,
} from './adapters'
import { apiGet, apiPost } from './http'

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
 * ============================================================
 */

const ORDER_BOOK_DEPTH_LIMIT = 100

/** GET /api/exchange/public/markets —— 市场集合是动态数据，禁止硬编码 */
export async function getMarkets(): Promise<MarketSummary[]> {
  const rows = await apiGet<unknown>('/api/exchange/public/markets')
  return toMarketSummaries(rows)
}

/** GET /api/exchange/public/currencies —— 币种元数据（充提开关/精度/最小额） */
export async function getCurrencies(): Promise<CurrencyInfo[]> {
  const rows = await apiGet<unknown>('/api/exchange/public/currencies')
  return toCurrencies(rows)
}

/** GET /api/exchange/public/member-levels —— 各操作最低会员等级 */
export async function getMemberLevels(): Promise<MemberLevels> {
  return apiGet<MemberLevels>('/api/exchange/public/member-levels')
}

/**
 * GET /api/exchange/public/markets/tickers —— 全市场 ticker。
 * 返回结构兼容映射与数组两种形态，键统一为大写 symbol。
 */
export function getAllTickers(): Promise<Map<string, MarketTicker>> {
  return apiGet<unknown>('/api/exchange/public/markets/tickers').then(toTickerMap)
}

/** GET /api/exchange/public/markets/:market/tickers */
export async function getTicker(symbol = DEFAULT_SYMBOL): Promise<TickerResponse> {
  const raw = await apiGet<BackendTickerResponse>(
    `/api/exchange/public/markets/${toMarketId(symbol)}/tickers`,
  )
  return { symbol, ticker: toMarketTicker(unwrapTickerPayload(raw), symbol) }
}

/** GET /api/exchange/public/markets/:market/k-line?period=1&limit=320 */
export async function getKlines(
  symbol = DEFAULT_SYMBOL,
  interval: KlineInterval,
  limit = 320,
): Promise<KlineResponse> {
  const rows = await apiGet<unknown[]>(
    `/api/exchange/public/markets/${toMarketId(symbol)}/k-line`,
    { period: INTERVAL_TO_PERIOD[interval], limit },
  )
  return { symbol, interval, candles: toKlines(rows) }
}

/** GET /api/exchange/public/markets/:market/order-book?limit=100 */
export async function getOrderBook(symbol = DEFAULT_SYMBOL): Promise<OrderBookResponse> {
  const raw = await apiGet<BackendOrderBookResponse>(
    `/api/exchange/public/markets/${toMarketId(symbol)}/order-book`,
    { limit: ORDER_BOOK_DEPTH_LIMIT },
  )
  return toOrderBook(raw, symbol)
}

/** GET /api/exchange/public/markets/:market/trades?limit=40 */
export async function getRecentTrades(symbol = DEFAULT_SYMBOL, limit = 40): Promise<Trade[]> {
  const rows = await apiGet<BackendTrade[] | { list?: BackendTrade[] }>(
    `/api/exchange/public/markets/${toMarketId(symbol)}/trades`,
    { limit },
  )
  const list = Array.isArray(rows) ? rows : (rows?.list ?? [])
  return list.map((row) => toPublicTrade(row, symbol))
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
export async function createOrder(payload: SubmitOrderPayload): Promise<Order> {
  const raw = await apiPost<BackendOrder>('/api/exchange/market/orders', buildOrderBody(payload))
  return toOrder(raw, payload.symbol)
}

/** GET /api/exchange/market/orders?market=btcusdt&state=wait|done */
async function listOrders(
  symbol: string,
  state: 'wait' | 'done',
  limit = 100,
): Promise<Order[]> {
  const rows = await apiGet<BackendOrder[] | { list?: BackendOrder[] }>(
    '/api/exchange/market/orders',
    { market: toMarketId(symbol), state, page: 1, limit },
  )
  const list = Array.isArray(rows) ? rows : (rows?.list ?? [])
  return list.map((row) => toOrder(row, symbol))
}

/** GET /api/exchange/market/trades?market=btcusdt（当前账户成交记录，含手续费） */
async function listAccountTrades(symbol: string, limit = 100): Promise<Trade[]> {
  const rows = await apiGet<BackendTrade[] | { list?: BackendTrade[] }>(
    '/api/exchange/market/trades',
    { market: toMarketId(symbol), page: 1, limit },
  )
  const list = Array.isArray(rows) ? rows : (rows?.list ?? [])
  return list.map((row) => ({ ...toPublicTrade(row, symbol), fee: Number(row.fee ?? 0) || undefined }))
}

/** GET /api/exchange/market/orders?state=done + /market/trades 组合成历史页 */
export async function getOrderHistory(symbol = DEFAULT_SYMBOL): Promise<OrderHistoryPage> {
  const [orders, trades] = await Promise.all([listOrders(symbol, 'done'), listAccountTrades(symbol)])
  return { orders, trades }
}

/** GET /api/exchange/market/orders?market=btcusdt&state=wait */
export function getOpenOrders(symbol = DEFAULT_SYMBOL): Promise<Order[]> {
  return listOrders(symbol, 'wait')
}

/** POST /api/exchange/market/orders/:id/cancel */
export async function cancelOrder(orderId: string): Promise<{ id: string }> {
  await apiPost<BackendOrder>(`/api/exchange/market/orders/${orderId}/cancel`)
  return { id: orderId }
}

/**
 * POST /api/exchange/market/orders/cancel —— 撤销当前用户全部未成交委托（跨市场）。
 * 不带 market 参数时作用于所有市场；实测无委托时返回 201 + []。
 * 调用方必须提供明确的二次确认交互（文档要求）。
 * 返回被撤销的数量（响应里的订单可能来自其他市场，不做无谓的本地映射）。
 */
export async function cancelAllOrders(): Promise<number> {
  const rows = await apiPost<BackendOrder[] | { list?: BackendOrder[] }>(
    '/api/exchange/market/orders/cancel',
  )
  const list = Array.isArray(rows) ? rows : (rows?.list ?? [])
  return list.length
}
