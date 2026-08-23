/** 合约持仓域类型：方向、保证金模式、持仓 */
export type PositionSide = 'long' | 'short'

export type MarginMode = 'cross' | 'isolated'

/** 持仓 */
export interface Position {
  id: string
  symbol: string
  side: PositionSide
  /** 持仓数量（币） */
  size: number
  /** 开仓均价 */
  entryPrice: number
  /** 当前标记价格 */
  markPrice: number
  leverage: number
  marginMode: MarginMode
  /** 占用保证金 */
  margin: number
  /** 预估强平价格 */
  liquidationPrice: number
  /** 未实现盈亏 */
  unrealizedPnl: number
  /** 未实现盈亏（按保证金收益率 %） */
  unrealizedPnlPercent: number
  /** 已实现盈亏（模拟值） */
  realizedPnl: number
}