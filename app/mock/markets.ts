import type { MarketTicker } from '@/types/market'
import type { MarketSummary } from '@/api/adapters'
import { round } from '@/utils/precision'
import { getLastPrice, mulberry32 } from './market'

/**
 * ============================================================
 * Mock 多交易对市场定义
 *
 * 后端不可用时的降级数据源：每个交易对拥有独立基准价，
 * BTC 跟随全局 tick 价格引擎，其余币种以 5s 步长做确定性
 * 伪随机微漂移（±0.25%），保证轮询间价格连续变化但不抖动。
 * ============================================================
 */

export interface MockMarketDef {
  /** 大写交易对标识 */
  symbol: string
  base: number
  baseAsset: string
  quoteAsset: string
}

export const MOCK_MARKETS: MockMarketDef[] = [
  { symbol: 'BTCUSDT', base: 65320.5, baseAsset: 'BTC', quoteAsset: 'USDT' },
  { symbol: 'ETHUSDT', base: 3418.6, baseAsset: 'ETH', quoteAsset: 'USDT' },
  { symbol: 'SOLUSDT', base: 158.42, baseAsset: 'SOL', quoteAsset: 'USDT' },
  { symbol: 'BNBUSDT', base: 587.2, baseAsset: 'BNB', quoteAsset: 'USDT' },
  { symbol: 'XRPUSDT', base: 0.6142, baseAsset: 'XRP', quoteAsset: 'USDT' },
  { symbol: 'DOGEUSDT', base: 0.14285, baseAsset: 'DOGE', quoteAsset: 'USDT' },
]

function seedOf(symbol: string): number {
  let h = 2166136261
  const upper = symbol.toUpperCase()
  for (let i = 0; i < upper.length; i++) {
    h ^= upper.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function findDef(symbol: string): MockMarketDef | null {
  const upper = symbol.toUpperCase()
  return MOCK_MARKETS.find((m) => m.symbol === upper) ?? null
}

function decimalsFor(price: number): number {
  if (price >= 100) return 2
  if (price >= 1) return 4
  return 6
}

/** 当前 mock 基准价：BTC 用全局 tick 引擎，其他币种确定性慢漂移 */
export function mockBasePrice(symbol: string): number {
  const def = findDef(symbol)
  if (!def) return getLastPrice()
  if (def.symbol === 'BTCUSDT') return getLastPrice()
  const step = Math.floor(Date.now() / 5000)
  const rand = mulberry32(seedOf(def.symbol) ^ step)
  const drift = (rand() - 0.5) * 0.005
  return Math.max(0.000001, round(def.base * (1 + drift), decimalsFor(def.base)))
}

/** 该交易对是否属于内置 mock 市场（未知 symbol 回退全局 BTC 引擎） */
export function isMockMarket(symbol: string): boolean {
  return findDef(symbol) !== null
}

export function getMockMarketSummaries(): MarketSummary[] {
  return MOCK_MARKETS.map((m) => ({
    symbol: m.symbol,
    name: `${m.baseAsset} / ${m.quoteAsset}`,
    base: m.baseAsset,
    quote: m.quoteAsset,
  }))
}

/** 单市场 ticker：24h 统计每分钟桶内保持稳定，最新价随 mockBasePrice 跳动 */
export function getMockTickerFor(symbol: string): MarketTicker {
  const def = findDef(symbol) ?? {
    symbol: symbol.toUpperCase(),
    base: getLastPrice(),
    baseAsset: symbol.toUpperCase().slice(0, -4),
    quoteAsset: symbol.toUpperCase().slice(-4),
  }
  const lastPrice = mockBasePrice(def.symbol)
  const minuteBucket = Math.floor(Date.now() / 60_000)
  const rand = mulberry32(seedOf(def.symbol) ^ Math.imul(minuteBucket, 2654435761))
  const changePercent = round((rand() - 0.45) * 9, 2)
  const open24h = round(lastPrice / (1 + changePercent / 100), decimalsFor(lastPrice))
  const high24h = round(Math.max(lastPrice, open24h) * (1 + rand() * 0.012), decimalsFor(lastPrice))
  const low24h = round(Math.min(lastPrice, open24h) * (1 - rand() * 0.012), decimalsFor(lastPrice))
  const volume24h = round(8000 + rand() * 24000, 1)
  return {
    symbol: def.symbol,
    lastPrice,
    priceChange24h: round(lastPrice - open24h, 6),
    priceChangePercent24h: changePercent,
    high24h,
    low24h,
    volume24h,
    quoteVolume24h: round(volume24h * lastPrice, 0),
    timestamp: Date.now(),
  }
}

export function getMockAllTickers(): Map<string, MarketTicker> {
  const result = new Map<string, MarketTicker>()
  for (const def of MOCK_MARKETS) {
    result.set(def.symbol, getMockTickerFor(def.symbol))
  }
  return result
}
