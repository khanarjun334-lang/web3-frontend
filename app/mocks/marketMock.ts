/**
 * 纯前端 Mock 市场数据工厂（无后端依赖）
 * 基于真实价格量级生成可交互的 Ticker/K线/盘口/成交
 * 供永续/杠杆/策略等占位页复用，视觉与现货终端同规格
 */
import type { Kline, KlineInterval, MarketTicker, OrderBook, OrderBookItem } from '@/types/market'
import type { Trade } from '@/types/trading'
import { round } from '@/utils/precision'

// 基准价表（贴近真实行情，方便演示）
const BASE_PRICES: Record<string, number> = {
  BTCUSDT: 67240,
  ETHUSDT: 3420,
  SOLUSDT: 168,
  BNBUSDT: 605,
  XRPUSDT: 0.52,
  DOGEUSDT: 0.13,
  ADAUSDT: 0.45,
  AVAXUSDT: 34.2,
  DOTUSDT: 6.8,
  MATICUSDT: 0.52,
  LINKUSDT: 14.2,
  LTCUSDT: 82.5,
  SHIBUSDT: 0.000023,
  UNIUSDT: 7.2,
  APTUSDT: 8.9,
}

function basePriceOf(symbol: string): number {
  return BASE_PRICES[symbol.toUpperCase()] ?? 100 + (hashCode(symbol) % 900)
}

function hashCode(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function randomWalk(current: number, volatility = 0.0015): number {
  const change = (Math.random() * 2 - 1) * volatility
  return round(current * (1 + change), 6)
}

export function createMockTicker(symbol: string, last?: number): MarketTicker {
  const base = last ?? basePriceOf(symbol)
  const price = randomWalk(base)
  const open = price * (1 + (Math.random() * 0.02 - 0.01))
  const high = Math.max(price, open) * (1 + Math.random() * 0.008)
  const low = Math.min(price, open) * (1 - Math.random() * 0.008)
  const change = price - open
  const changePct = (change / open) * 100
  const vol = 1000 + Math.random() * 50000
  return {
    symbol: symbol.toUpperCase(),
    lastPrice: round(price, 6),
    priceChange24h: round(change, 6),
    priceChangePercent24h: round(changePct, 2),
    high24h: round(high, 6),
    low24h: round(low, 6),
    volume24h: round(vol, 2),
    quoteVolume24h: round(vol * price, 2),
    timestamp: Math.floor(Date.now() / 1000),
  }
}

export function createMockKlines(symbol: string, interval: KlineInterval = '1m', count = 120, endPrice?: number): Kline[] {
  const base = endPrice ?? basePriceOf(symbol)
  const stepSec: Record<KlineInterval, number> = { '1m': 60, '5m': 300, '15m': 900, '1H': 3600, '4H': 14400, '1D': 86400 }
  const step = stepSec[interval] ?? 60
  const now = Math.floor(Date.now() / 1000 / step) * step
  const klines: Kline[] = []
  let price = base * 0.98
  for (let i = count - 1; i >= 0; i--) {
    const time = now - i * step
    const open = price
    const close = randomWalk(open, 0.004)
    const high = Math.max(open, close) * (1 + Math.random() * 0.003)
    const low = Math.min(open, close) * (1 - Math.random() * 0.003)
    const volume = 10 + Math.random() * 500
    klines.push({ time, open: round(open, 6), high: round(high, 6), low: round(low, 6), close: round(close, 6), volume: round(volume, 2) })
    price = close
  }
  return klines
}

export function createMockOrderBook(symbol: string, last?: number): OrderBook {
  const mid = last ?? basePriceOf(symbol)
  const asks: OrderBookItem[] = []
  const bids: OrderBookItem[] = []
  let askPrice = mid * 1.0005
  let bidPrice = mid * 0.9995
  let askTotal = 0
  let bidTotal = 0
  for (let i = 0; i < 30; i++) {
    const askAmt = round(0.05 + Math.random() * 2, 4)
    askTotal = round(askTotal + askAmt, 4)
    asks.push({ price: round(askPrice, 2), amount: askAmt, total: askTotal })
    askPrice = round(askPrice * (1 + Math.random() * 0.0008), 2)

    const bidAmt = round(0.05 + Math.random() * 2, 4)
    bidTotal = round(bidTotal + bidAmt, 4)
    bids.push({ price: round(bidPrice, 2), amount: bidAmt, total: bidTotal })
    bidPrice = round(bidPrice * (1 - Math.random() * 0.0008), 2)
  }
  // asks 按升序已天然升序，bids 按降序首项最高
  return { symbol: symbol.toUpperCase(), asks, bids, timestamp: Date.now() }
}

export function createMockTrades(symbol: string, count = 24, last?: number): Trade[] {
  const mid = last ?? basePriceOf(symbol)
  const now = Math.floor(Date.now() / 1000)
  const trades: Trade[] = []
  let price = mid
  for (let i = 0; i < count; i++) {
    price = randomWalk(price, 0.0008)
    trades.push({
      id: String(now - i) + String(i).padStart(2, '0'),
      price: round(price, 2),
      amount: round(0.001 + Math.random() * 1.5, 4),
      side: Math.random() > 0.5 ? 'buy' : 'sell',
      time: now - i * 3 - Math.floor(Math.random() * 2),
      market: 'spot',
    })
  }
  return trades
}

// 策略/杠杆等资金类 mock
export interface MockStrategy {
  id: string
  name: string
  type: 'grid' | 'dca' | 'rebalance'
  symbol: string
  status: 'running' | 'paused' | 'stopped'
  apr: number
  profit: number
  createdAt: number
}

export function createMockStrategies(): MockStrategy[] {
  return [
    { id: 's1', name: 'BTC 网格 · 震荡套利', type: 'grid', symbol: 'BTCUSDT', status: 'running', apr: 18.5, profit: 342.21, createdAt: Date.now() - 86400000 * 3 },
    { id: 's2', name: 'ETH 定投 · 每周三', type: 'dca', symbol: 'ETHUSDT', status: 'running', apr: 12.3, profit: 128.5, createdAt: Date.now() - 86400000 * 12 },
    { id: 's3', name: 'SOL 动态再平衡', type: 'rebalance', symbol: 'SOLUSDT', status: 'paused', apr: 9.8, profit: -12.4, createdAt: Date.now() - 86400000 * 5 },
  ]
}

export interface MockEarnProduct {
  id: string
  name: string
  asset: string
  apr: string
  duration: string
  risk: 'low' | 'medium' | 'high'
  minAmount: string
}

export function createMockEarnProducts(): MockEarnProduct[] {
  return [
    { id: 'e1', name: '活期理财 · USDT', asset: 'USDT', apr: '4.2%', duration: '灵活', risk: 'low', minAmount: '1 USDT' },
    { id: 'e2', name: '定期 30 天 · BTC', asset: 'BTC', apr: '6.8%', duration: '30天', risk: 'low', minAmount: '0.001 BTC' },
    { id: 'e3', name: '双币投资 · BTC-USDT', asset: 'BTC', apr: '22-45%', duration: '7天', risk: 'medium', minAmount: '0.01 BTC' },
    { id: 'e4', name: '活期 · ETH', asset: 'ETH', apr: '3.9%', duration: '灵活', risk: 'low', minAmount: '0.01 ETH' },
  ]
}
