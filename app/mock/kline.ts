import type { Kline, KlineInterval } from '@/types/market'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'
import { INITIAL_PRICE, mulberry32 } from './market'
import { mockBasePrice } from './markets'

export const KLINE_INTERVAL_SECONDS: Record<KlineInterval, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1H': 3600,
  '4H': 14400,
  '1D': 86400,
}

const KLINE_SEEDS: Record<KlineInterval, number> = {
  '1m': 11,
  '5m': 23,
  '15m': 37,
  '1H': 53,
  '4H': 71,
  '1D': 97,
}

export function getMockKlines(
  interval: KlineInterval,
  symbol = DEFAULT_SYMBOL,
  count = 320,
): { symbol: string; interval: KlineInterval; candles: Kline[] } {
  const rand = mulberry32(KLINE_SEEDS[interval])
  const span = KLINE_INTERVAL_SECONDS[interval]
  const now = Math.floor(Date.now() / 1000)
  const end = Math.floor(now / span) * span
  const start = end - span * count

  let price = INITIAL_PRICE * (0.9 + rand() * 0.2)
  const candles: Kline[] = []

  for (let i = 0; i < count; i++) {
    const time = start + i * span
    const open = round(price, 2)
    const changePct = (rand() - 0.5) * 0.06
    const close = round(Math.max(1, open * (1 + changePct)), 2)
    const high = round(Math.max(open, close) * (1 + rand() * 0.012), 2)
    const low = round(Math.min(open, close) * (1 - rand() * 0.012), 2)
    const volume = round(2 + rand() * 40, 3)
    candles.push({ time, open, high, low, close, volume })
    price = close
  }

  // Align the tail of the series with the live price so the chart looks alive.
  // 非默认交易对按各自 mock 基准价整体缩放，保证 K 线与 ticker 价格一致。
  const anchor = mockBasePrice(symbol)
  const last = candles[candles.length - 1]
  if (last && last.close > 0) {
    const ratio = anchor / last.close
    if (Math.abs(ratio - 1) > 1e-9) {
      for (const candle of candles) {
        candle.open = round(candle.open * ratio, 2)
        candle.high = round(candle.high * ratio, 2)
        candle.low = round(candle.low * ratio, 2)
        candle.close = round(candle.close * ratio, 2)
      }
    }
    last.close = anchor
    last.high = Math.max(last.high, anchor)
    last.low = Math.min(last.low, anchor)
  }

  return { symbol, interval, candles }
}
