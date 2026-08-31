/**
 * 合约（永续）域类型。
 * 后端合约接口尚未提供：本文件为前端契约，组件按此渲染；
 * 接入时 api/futures.ts 的占位实现替换为真实请求即可，组件零改动。
 */

/** 保证金模式 */
export type MarginMode = 'cross' | 'isolated'

/** 仓位方向 */
export type PositionSide = 'long' | 'short'

/** 开仓/平仓模式 */
export type PositionMode = 'open' | 'close'

/** 资金费率信息（后端接入前 rate/nextFundingTime 为 null，UI 显示 --） */
export interface FundingInfo {
  /** 当前资金费率（如 0.0001 = 0.01%） */
  rate: number | null
  /** 下次结算时间（unix 毫秒） */
  nextFundingTime: number | null
}

/** 合约仓位 */
export interface FuturesPosition {
  id: string
  symbol: string
  side: PositionSide
  marginMode: MarginMode
  /** 仓位数量（币本位） */
  amount: number
  /** 开仓均价 */
  entryPrice: number
  /** 当前标记价 */
  markPrice: number
  /** 预估强平价 */
  liquidationPrice: number | null
  /** 杠杆倍数 */
  leverage: number
  /** 保证金（USDT） */
  margin: number
  /** 未实现盈亏（USDT，带符号） */
  unrealizedPnl: number
  /** 未实现收益率（0.01 = 1%） */
  roe: number
  /** 开仓时间（unix 秒） */
  openedAt: number
}

/** 合约下单入参（契约） */
export interface FuturesOrderPayload {
  symbol: string
  side: 'buy' | 'sell'
  /** 开多/开空由 side + positionMode 推导 */
  positionMode: PositionMode
  marginMode: MarginMode
  orderType: 'limit' | 'market'
  price: number | null
  amount: number
  leverage: number
  /** 止盈触发价（可选） */
  takeProfit: number | null
  /** 止损触发价（可选） */
  stopLoss: number | null
}

/** 合约账户资产摘要（后端接入前数值为 0/空） */
export interface FuturesAccountSummary {
  /** 账户权益（USDT） */
  equity: number
  /** 可用保证金（USDT） */
  available: number
  /** 全仓未实现盈亏（USDT，带符号） */
  unrealizedPnl: number
}
