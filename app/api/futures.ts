import type { FuturesTickerPayload, Market } from '@/types/market'
import type { FuturesOrderPayload, Order, OrderHistoryPage } from '@/types/order'
import type { MarginMode, Position } from '@/types/position'
import { DEFAULT_SYMBOL, MOCK_LATENCY_MS } from '@/utils/constants'
import { getMockFuturesTicker } from '@/mock/funding'
import { getMockPositions } from '@/mock/positions'
import { buildMockOrder, getMockOpenOrders, getMockTradesPage } from '@/mock/orders'
import { withLatency } from './trading'

/**
 * ============================================================
 * 永续合约 API 门面层（结构版）
 *
 * 后端网关文档（doc/frontend-api.md）暂未给出合约端点，因此当前实现
 * 保留 Mock fallback。下方所有函数签名即为未来接入真实后端时的契约：
 * 一旦后端提供 /api/futures/* 或 /api/exchange/futures/* 路径，
 * 只需把 withLatency(mock, ...) 替换为真实 apiGet/apiPost 调用，
 * 调用方（stores/futures.ts、组件）无需改动。
 * ============================================================ */

const FUTURES_MARKET: Market = 'futures'

/** GET /api/futures/ticker?symbol=BTCUSDT */
export function getFuturesTicker(symbol = DEFAULT_SYMBOL): Promise<FuturesTickerPayload> {
  // TODO: 替换为真实接口：apiGet<BackendFuturesTicker>(`/api/futures/ticker?market=${toMarketId(symbol)}`)
  return withLatency(getMockFuturesTicker(symbol), MOCK_LATENCY_MS)
}

/** GET /api/futures/positions?symbol=BTCUSDT */
export function getFuturesPositions(symbol = DEFAULT_SYMBOL): Promise<Position[]> {
  // TODO: 替换为真实接口：apiGet<BackendPosition[]>(`/api/futures/positions?market=${toMarketId(symbol)}`)
  return withLatency(getMockPositions(symbol), MOCK_LATENCY_MS)
}

export interface SetLeverageResult {
  symbol: string
  leverage: number
}

/** POST /api/futures/leverage */
export function setFuturesLeverage(symbol: string, leverage: number): Promise<SetLeverageResult> {
  // TODO: 替换为真实接口：apiPost<SetLeverageResult>('/api/futures/leverage', { market: toMarketId(symbol), leverage })
  return withLatency({ symbol, leverage }, 150)
}

export interface SetMarginModeResult {
  symbol: string
  marginMode: MarginMode
}

/** POST /api/futures/margin-mode */
export function setFuturesMarginMode(
  symbol: string,
  marginMode: MarginMode,
): Promise<SetMarginModeResult> {
  // TODO: 替换为真实接口：apiPost<SetMarginModeResult>('/api/futures/margin-mode', { market: toMarketId(symbol), margin_mode: marginMode })
  return withLatency({ symbol, marginMode }, 150)
}

/** POST /api/futures/orders */
export function createFuturesOrder(payload: FuturesOrderPayload): Promise<Order> {
  // TODO: 替换为真实接口：apiPost<BackendOrder>('/api/futures/orders', { ... })
  return withLatency(buildMockOrder({ ...payload, market: FUTURES_MARKET }), 300)
}

/** GET /api/futures/orders?market=btcusdt&state=wait */
export function getFuturesOpenOrders(symbol = DEFAULT_SYMBOL): Promise<Order[]> {
  // TODO: 替换为真实接口
  return withLatency(getMockOpenOrders(symbol, FUTURES_MARKET), MOCK_LATENCY_MS)
}

/** GET /api/futures/orders?market=btcusdt&state=done + /api/futures/trades */
export function getFuturesOrderHistory(symbol = DEFAULT_SYMBOL): Promise<OrderHistoryPage> {
  // TODO: 替换为真实接口
  return withLatency(getMockTradesPage(FUTURES_MARKET, symbol), MOCK_LATENCY_MS)
}

/** POST /api/futures/orders/:id/cancel */
export function cancelFuturesOrder(orderId: string): Promise<{ id: string }> {
  // TODO: 替换为真实接口：apiPost<BackendOrder>(`/api/futures/orders/${orderId}/cancel`)
  return withLatency({ id: orderId }, MOCK_LATENCY_MS)
}

/** POST /api/futures/positions/:id/close */
export function closePosition(positionId: string): Promise<{ id: string }> {
  // TODO: 替换为真实接口：apiPost(`/api/futures/positions/${positionId}/close`)
  return withLatency({ id: positionId }, 200)
}
