/** 订单域类型：方向、类型、状态、下单参数、委托/成交记录 */
import type { Market } from './market'
import type { Trade } from './trading'

export type OrderSide = 'buy' | 'sell'

export type OrderType = 'limit' | 'market'

export type OrderStatus = 'open' | 'filled' | 'cancelled'

export interface SubmitOrderPayload {
  symbol: string
  side: OrderSide
  type: OrderType
  price: number
  amount: number
  /** 现货 / 永续合约 */
  market?: Market
}

export interface Order {
  id: string
  symbol: string
  side: OrderSide
  type: OrderType
  price: number
  amount: number
  filled: number
  status: OrderStatus
  createdAt: number
  /** 所属市场：现货 / 永续合约 */
  market: Market
}

export interface OrderHistoryPage {
  orders: Order[]
  trades: Trade[]
}
