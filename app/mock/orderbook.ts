import type { OrderBook, OrderBookItem } from '@/types/market'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'
import { getLastPrice, mulberry32 } from './market'

/** 模拟完整盘口深度：真实交易所通过 WS 维护数百档，这里模拟 60 档 */
const ORDERBOOK_DEPTH = 60
const PRICE_TICK = 0.1

export function getMockOrderBook(symbol = DEFAULT_SYMBOL, basePrice?: number): OrderBook {
  const rand = mulberry32(Math.floor(Date.now() / 800) + 7)
  const lastPrice = basePrice ?? getLastPrice()
  const asks: OrderBookItem[] = []
  const bids: OrderBookItem[] = []

  let askTotal = 0
  for (let i = 0; i < ORDERBOOK_DEPTH; i++) {
    const price = round(lastPrice + PRICE_TICK * (i + 1) * (1 + rand() * 0.5), 1)
    const amount = round(0.05 + rand() * 0.6 + i * 0.08, 3)
    askTotal += amount
    asks.push({ price, amount, total: round(askTotal, 3) })
  }

  let bidTotal = 0
  for (let i = 0; i < ORDERBOOK_DEPTH; i++) {
    const price = round(lastPrice - PRICE_TICK * (i + 1) * (1 + rand() * 0.5), 1)
    const amount = round(0.05 + rand() * 0.6 + i * 0.08, 3)
    bidTotal += amount
    bids.push({ price, amount, total: round(bidTotal, 3) })
  }

  return {
    symbol,
    asks,
    bids,
    timestamp: Date.now(),
  }
}

export function createEmptyOrderBook(symbol = DEFAULT_SYMBOL): OrderBook {
  return { symbol, asks: [], bids: [], timestamp: Date.now() }
}

export function fetchMockOrderBook(symbol = DEFAULT_SYMBOL, basePrice?: number): Promise<OrderBook> {
  return Promise.resolve(getMockOrderBook(symbol, basePrice))
}
