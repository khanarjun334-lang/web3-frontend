import type { Trade, TradeSide } from '@/types/trading'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'
import { mulberry32 } from './market'
import { mockBasePrice } from './markets'

const TRADE_SIDES: TradeSide[] = ['buy', 'sell']

let tradeSeq = 0

/** 每次轮询调用：生成 1~3 条“刚刚发生”的成交，用于模拟实时行情推送 */
export function getMockNewTrades(count?: number, basePrice?: number): Trade[] {
  const n = count ?? 1 + Math.floor(Math.random() * 2)
  const now = Date.now()
  const lastPrice = basePrice ?? mockBasePrice(DEFAULT_SYMBOL)
  const trades: Trade[] = []
  for (let i = 0; i < n; i++) {
    const side = TRADE_SIDES[Math.floor(Math.random() * 2)]!
    const amount = round(0.01 + Math.random() * 1.5, 3)
    const jitter = Math.max(0.01, lastPrice * 0.00006)
    trades.push({
      id: `demo-live-${now}-${tradeSeq++}`,
      price: round(lastPrice + (Math.random() - 0.5) * 2 * jitter, decimalsOf(lastPrice)),
      amount,
      side,
      time: now,
    })
  }
  return trades
}

function decimalsOf(price: number): number {
  if (price >= 100) return 1
  if (price >= 1) return 3
  return 5
}

export function getMockTrades(symbol = DEFAULT_SYMBOL, count = 40): Trade[] {
  // 各交易对以自身 mock 基准价为中心生成成交序列
  const rand = mulberry32(Math.floor(Date.now() / 1000))
  const trades: Trade[] = []
  const now = Date.now()
  let price = mockBasePrice(symbol)
  const jitterUnit = Math.max(0.01, price * 0.00003)
  const digits = decimalsOf(price)

  for (let i = 0; i < count; i++) {
    const side = TRADE_SIDES[Math.floor(rand() * 2)]!
    const amount = round(0.01 + rand() * 1.5, 3)
    price = Math.max(0.000001, round(price + (side === 'buy' ? 1 : -1) * rand() * jitterUnit, digits))
    trades.push({
      id: `${now - i * 37}-${i}`,
      price: round(price, digits),
      amount,
      side,
      time: now - i * 1240,
    })
  }

  return trades
}
