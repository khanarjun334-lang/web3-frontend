import type { MarketTicker } from '@/types/market'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'

export const INITIAL_PRICE = 65320.5
const INITIAL_VOLUME24H = 15230.4

let lastPrice = INITIAL_PRICE
const open24h = INITIAL_PRICE
let high24h = INITIAL_PRICE * 1.012
let low24h = INITIAL_PRICE * 0.986
let volume24h = INITIAL_VOLUME24H

/** Deterministic PRNG so mock series are stable per seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Advance the simulated market by one tick (random walk). Returns the new last price. */
export function tick(): number {
  const drift = (Math.random() - 0.5) * 6
  const next = lastPrice + drift
  lastPrice = Math.max(1, round(next, 1))
  high24h = Math.max(high24h, lastPrice)
  low24h = Math.min(low24h, lastPrice)
  const flow = 0.5 + Math.random() * 1.5
  volume24h = round(volume24h + flow, 1)
  return lastPrice
}

/** Latest price used across all mock generators. */
export function getLastPrice(): number {
  return lastPrice
}

export function getMockTicker(symbol = DEFAULT_SYMBOL, basePrice?: number): MarketTicker {
  const price = basePrice ?? lastPrice
  return {
    symbol,
    lastPrice: price,
    priceChange24h: round(price - open24h, 1),
    priceChangePercent24h: round(((price - open24h) / open24h) * 100, 2),
    high24h: round(high24h, 1),
    low24h: round(low24h, 1),
    volume24h,
    quoteVolume24h: round(volume24h * price, 0),
    timestamp: Date.now(),
  }
}
