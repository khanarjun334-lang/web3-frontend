/** 行情域类型：交易对、Ticker、K 线、盘口、行情推送 */
import type { Trade } from './trading'

/** 市场：现货 / 永续合约 */
export type Market = 'spot' | 'futures'

export type KlineInterval = '1m' | '5m' | '15m' | '1H' | '4H' | '1D'

export interface MarketTicker {
  symbol: string
  lastPrice: number
  priceChange24h: number
  priceChangePercent24h: number
  high24h: number
  low24h: number
  volume24h: number
  quoteVolume24h: number
  timestamp: number
}

export interface Kline {
  /** unix timestamp in seconds */
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface OrderBookItem {
  price: number
  amount: number
  total: number
}

export interface OrderBook {
  symbol: string
  /** asks sorted ascending by price */
  asks: OrderBookItem[]
  /** bids sorted descending by price */
  bids: OrderBookItem[]
  timestamp: number
}

/** 盘口展示模式：数量 / 金额（累计） */
export type OrderBookView = 'amount' | 'total'

/** 最近成交（行情推送） */
export type RecentTrade = Trade

export interface KlineResponse {
  symbol: string
  interval: KlineInterval
  candles: Kline[]
}

export interface OrderBookResponse {
  symbol: string
  asks: OrderBookItem[]
  bids: OrderBookItem[]
  timestamp: number
}

export interface TickerResponse {
  symbol: string
  ticker: MarketTicker
}

/** 币种元数据（GET /public/currencies）：充提开关与精度 */
export interface CurrencyInfo {
  id: string
  name: string
  type: 'coin' | 'fiat'
  depositEnabled: boolean
  withdrawalEnabled: boolean
  /** 最小充值额 */
  minDeposit: number
  /** 提现手续费 */
  withdrawFee: number
  /** 最小提现额 */
  minWithdraw: number
  precision: number
}

/** 会员等级权益（GET /public/member-levels）：各操作最低等级 */
export interface MemberLevels {
  deposit: number
  withdraw: number
  trading: number
}