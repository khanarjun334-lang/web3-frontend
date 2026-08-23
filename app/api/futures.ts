import type { FuturesTickerPayload, Market } from '@/types/market'
import type { Order, OrderHistoryPage, OrderSide, OrderType } from '@/types/order'
import type { MarginMode, Position } from '@/types/position'
import { DEFAULT_SYMBOL, MOCK_LATENCY_MS } from '@/utils/constants'
import { getMockFuturesTicker } from '@/mock/funding'
import { getMockPositions } from '@/mock/positions'
import { buildMockOrder, getMockOpenOrders, getMockTradesPage } from '@/mock/orders'
import { withLatency } from './trading'

/**
 * ============================================================
 * 永续合约 API 门面层
 * 当前全部返回 Mock 数据并模拟网络延迟。
 * 接入真实后端时仅替换本文件实现，保持函数签名不变。
 * ============================================================
 */

const FUTURES_MARKET: Market = 'futures'

/** GET /api/v1/futures/ticker?symbol=BTCUSDT */
export function getFuturesTicker(symbol = DEFAULT_SYMBOL): Promise<FuturesTickerPayload> {
  return withLatency(getMockFuturesTicker(symbol), MOCK_LATENCY_MS)
}

/** GET /api/v1/futures/positions?symbol=BTCUSDT */
export function getFuturesPositions(symbol = DEFAULT_SYMBOL): Promise<Position[]> {
  return withLatency(getMockPositions(symbol), MOCK_LATENCY_MS)
}

/** POST /api/v1/futures/leverage */
export function setFuturesLeverage(
  symbol: string,
  leverage: number,
): Promise<{ symbol: string; leverage: number }> {
  return withLatency({ symbol, leverage }, 150)
}

/** POST /api/v1/futures/margin-mode */
export function setFuturesMarginMode(
  symbol: string,
  marginMode: MarginMode,
): Promise<{ symbol: string; marginMode: MarginMode }> {
  return withLatency({ symbol, marginMode }, 150)
}

/** POST /api/v1/futures/order/create */
export function createFuturesOrder(payload: {
  symbol: string
  side: OrderSide
  type: OrderType
  price: number
  amount: number
  leverage?: number
  marginMode?: MarginMode
}): Promise<Order> {
  return withLatency(buildMockOrder({ ...payload, market: FUTURES_MARKET }), 300)
}

/** GET /api/v1/futures/order/open?symbol=BTCUSDT */
export function getFuturesOpenOrders(symbol = DEFAULT_SYMBOL): Promise<Order[]> {
  return withLatency(getMockOpenOrders(symbol, FUTURES_MARKET), MOCK_LATENCY_MS)
}

/** GET /api/v1/futures/order/history?symbol=BTCUSDT */
export function getFuturesOrderHistory(symbol = DEFAULT_SYMBOL): Promise<OrderHistoryPage> {
  return withLatency(getMockTradesPage(FUTURES_MARKET, symbol), MOCK_LATENCY_MS)
}

/** POST /api/v1/futures/order/cancel */
export function cancelFuturesOrder(orderId: string): Promise<{ id: string }> {
  return withLatency({ id: orderId }, MOCK_LATENCY_MS)
}

/** POST /api/v1/futures/position/close */
export function closePosition(positionId: string): Promise<{ id: string }> {
  return withLatency({ id: positionId }, 200)
}
