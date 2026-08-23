import type { KlineInterval, KlineResponse, OrderBookResponse, TickerResponse } from '@/types/market'
import type { Order, OrderHistoryPage, SubmitOrderPayload } from '@/types/order'
import type { Trade } from '@/types/trading'
import { DEFAULT_SYMBOL, MOCK_LATENCY_MS } from '@/utils/constants'
import { getMockTicker } from '@/mock/market'
import { getMockKlines } from '@/mock/kline'
import { fetchMockOrderBook } from '@/mock/orderbook'
import { getMockTrades } from '@/mock/trades'
import { buildMockOrder, getMockOpenOrders, getMockTradesPage } from '@/mock/orders'

/**
 * ============================================================
 * API 门面层
 *
 * 当前全部返回 Mock 数据并模拟网络延迟。
 * 后续接入真实后端时，仅需替换本文件内的实现，
 * 保持函数签名不变即可，上层组件/Store 无需改动。
 * ============================================================
 */

export function withLatency<T>(data: T, ms = 200): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}

/** GET /api/v1/market/ticker?symbol=BTCUSDT */
export function getTicker(symbol = DEFAULT_SYMBOL, price?: number): Promise<TickerResponse> {
  return withLatency({ symbol, ticker: getMockTicker(symbol, price) })
}

/** GET /api/v1/market/klines?symbol=BTCUSDT&interval=1m&limit=320 */
export function getKlines(
  symbol = DEFAULT_SYMBOL,
  interval: KlineInterval,
  limit = 320,
): Promise<KlineResponse> {
  return withLatency(getMockKlines(interval, symbol, limit), MOCK_LATENCY_MS)
}

/** GET /api/v1/market/orderbook?symbol=BTCUSDT&depth=20 */
export function getOrderBook(symbol = DEFAULT_SYMBOL, price?: number): Promise<OrderBookResponse> {
  return fetchMockOrderBook(symbol, price)
}

/** GET /api/v1/market/trades?symbol=BTCUSDT&limit=40 */
export function getRecentTrades(symbol = DEFAULT_SYMBOL): Promise<Trade[]> {
  return withLatency(getMockTrades(symbol, 40), MOCK_LATENCY_MS)
}

/** POST /api/v1/order/create */
export function createOrder(payload: SubmitOrderPayload): Promise<Order> {
  return withLatency(buildMockOrder({ ...payload, market: 'spot' }), 300)
}

/** GET /api/v1/order/open?symbol=BTCUSDT&market=spot */
export function getOpenOrders(symbol = DEFAULT_SYMBOL): Promise<Order[]> {
  return withLatency(getMockOpenOrders(symbol, 'spot'), MOCK_LATENCY_MS)
}

/** GET /api/v1/order/history?symbol=BTCUSDT&market=spot */
export function getOrderHistory(symbol = DEFAULT_SYMBOL): Promise<OrderHistoryPage> {
  return withLatency(getMockTradesPage('spot', symbol), MOCK_LATENCY_MS)
}

/** POST /api/v1/order/cancel */
export function cancelOrder(orderId: string): Promise<{ id: string }> {
  return withLatency({ id: orderId }, MOCK_LATENCY_MS)
}
