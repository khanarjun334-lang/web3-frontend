import type { MarginMode, Position, PositionSide } from '@/types/position'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'
import { getLastPrice } from './market'

export function getMockPositions(symbol = DEFAULT_SYMBOL): Position[] {
  const mark = getLastPrice()
  const entryPrice = 64520.5
  const size = 0.5
  const leverage = 10
  return [
    {
      id: 'demo-pos-001',
      symbol,
      side: 'long',
      size,
      entryPrice,
      markPrice: mark,
      leverage,
      marginMode: 'isolated',
      margin: round((size * entryPrice) / leverage, 2),
      liquidationPrice: round(entryPrice * (1 - 0.9 / leverage), 1),
      unrealizedPnl: round((mark - entryPrice) * size, 2),
      unrealizedPnlPercent: round(((mark - entryPrice) / entryPrice) * leverage * 100, 2),
      realizedPnl: 12.5,
    },
  ]
}

/** 构造一个开仓后的新持仓（市价单立即成交时使用） */
export function buildMockPosition(partial: {
  symbol: string
  side: PositionSide
  size: number
  entryPrice: number
  leverage: number
  marginMode: MarginMode
}): Position {
  return {
    id: `demo-pos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    symbol: partial.symbol,
    side: partial.side,
    size: partial.size,
    entryPrice: partial.entryPrice,
    markPrice: partial.entryPrice,
    leverage: partial.leverage,
    marginMode: partial.marginMode,
    margin: round((partial.size * partial.entryPrice) / partial.leverage, 2),
    liquidationPrice: round(
      partial.side === 'long'
        ? partial.entryPrice * (1 - 0.9 / partial.leverage)
        : partial.entryPrice * (1 + 0.9 / partial.leverage),
      1,
    ),
    unrealizedPnl: 0,
    unrealizedPnlPercent: 0,
    realizedPnl: 0,
  }
}
