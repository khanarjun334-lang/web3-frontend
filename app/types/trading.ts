/** 交易域类型：成交记录（现货与合约共用） */

/** 与 order.ts 的 OrderSide 保持一致（'buy' | 'sell'） */
export type TradeSide = 'buy' | 'sell'

export interface Trade {
  id: string
  price: number
  amount: number
  side: TradeSide
  time: number
  /** 手续费（本账户成交记录展示用） */
  fee?: number
  /** 所属市场（成交记录区分现货/合约用） */
  market?: 'spot' | 'futures'
}