import type { Trade, TradeSide } from '@/types/trading'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'
import { getLastPrice, mulberry32 } from './market'

const TRADE_SIDES: TradeSide[] = ['buy', 'sell']

let tradeSeq = 0

/** 每次轮询调用：生成 1~3 条“刚刚发生”的成交，用于模拟实时行情推送 */
export function getMockNewTrades(count?: number): Trade[] {
  const n = count ?? 1 + Math.floor(Math.random() * 2)
  const now = Date.now()
  const lastPrice = getLastPrice()
  const trades: Trade[] = []
  for (let i = 0; i < n; i++) {
    const side = TRADE_SIDES[Math.floor(Math.random() * 2)]!
    const amount = round(0.01 + Math.random() * 1.5, 3)
    trades.push({
      id: `demo-live-${now}-${tradeSeq++}`,
      price: round(lastPrice + (Math.random() - 0.5) * 4, 1),
      amount,
      side,
      time: now,
    })
  }
  return trades
}

export function getMockTrades(_symbol = DEFAULT_SYMBOL, count = 40): Trade[] {
  // 当前 Mock 引擎全交易对共用同一价格序列，symbol 仅保留接口一致性
  const rand = mulberry32(Math.floor(Date.now() / 1000))
  const trades: Trade[] = []
  const now = Date.now()
  let price = getLastPrice()

  for (let i = 0; i < count; i++) {
    const side = TRADE_SIDES[Math.floor(rand() * 2)]!
    const amount = round(0.01 + rand() * 1.5, 3)
    price = Math.max(1, round(price + (side === 'buy' ? 1 : -1) * rand() * 2, 1))
    trades.push({
      id: `${now - i * 37}-${i}`,
      price: round(price, 1),
      amount,
      side,
      time: now - i * 1240,
    })
  }

  return trades
}
