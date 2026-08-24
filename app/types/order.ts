/** 订单域类型：方向、类型、状态、下单参数、委托/成交记录 */
import type { Market } from './market'
import type { Trade } from './trading'
import type { MarginMode } from './position'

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
  /** 合约专用：杠杆倍数 */
  leverage?: number
  /** 合约专用：保证金模式 */
  marginMode?: MarginMode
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

/** 合约下单参数（区别于现货的 SubmitOrderPayload） */
export interface FuturesOrderPayload {
  symbol: string
  side: 'buy' | 'sell'
  type: 'limit' | 'market'
  price: number
  amount: number
  /** 开仓必填；平仓可由后端或默认值推导 */
  leverage?: number
  /** 开仓必填；平仓可由后端或默认值推导 */
  marginMode?: MarginMode
}