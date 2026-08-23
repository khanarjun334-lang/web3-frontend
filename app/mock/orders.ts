import type { Market } from '@/types/market'
import type { Order, OrderHistoryPage, OrderSide, OrderType } from '@/types/order'
import type { Trade } from '@/types/trading'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { getLastPrice } from './market'

/** 每次读取时基于当前时间生成，避免 dev server 长开导致时间戳陈旧 */
function spotOpenOrders(now: number): Order[] {
  return [
    {
      id: 'demo-open-001',
      symbol: DEFAULT_SYMBOL,
      market: 'spot',
      side: 'buy',
      type: 'limit',
      price: 64800,
      amount: 0.1,
      filled: 0,
      status: 'open',
      createdAt: now - 12 * 60 * 1000,
    },
    {
      id: 'demo-open-002',
      symbol: DEFAULT_SYMBOL,
      market: 'spot',
      side: 'sell',
      type: 'limit',
      price: 66200,
      amount: 0.05,
      filled: 0,
      status: 'open',
      createdAt: now - 42 * 60 * 1000,
    },
  ]
}

function futuresOpenOrders(now: number): Order[] {
  return [
    {
      id: 'demo-fut-open-001',
      symbol: DEFAULT_SYMBOL,
      market: 'futures',
      side: 'sell',
      type: 'limit',
      price: 65650,
      amount: 0.2,
      filled: 0,
      status: 'open',
      createdAt: now - 18 * 60 * 1000,
    },
    {
      id: 'demo-fut-open-002',
      symbol: DEFAULT_SYMBOL,
      market: 'futures',
      side: 'buy',
      type: 'limit',
      price: 64120,
      amount: 0.15,
      filled: 0,
      status: 'open',
      createdAt: now - 3 * 60 * 60 * 1000,
    },
  ]
}

function spotHistoryOrders(now: number): Order[] {
  return [
    {
      id: 'demo-history-001',
      symbol: DEFAULT_SYMBOL,
      market: 'spot',
      side: 'buy',
      type: 'market',
      price: 65010.2,
      amount: 0.2,
      filled: 0.2,
      status: 'filled',
      createdAt: now - 2 * 60 * 60 * 1000,
    },
    {
      id: 'demo-history-002',
      symbol: DEFAULT_SYMBOL,
      market: 'spot',
      side: 'sell',
      type: 'limit',
      price: 65888,
      amount: 0.08,
      filled: 0,
      status: 'cancelled',
      createdAt: now - 5 * 60 * 60 * 1000,
    },
    {
      id: 'demo-history-003',
      symbol: DEFAULT_SYMBOL,
      market: 'spot',
      side: 'buy',
      type: 'limit',
      price: 63999,
      amount: 0.15,
      filled: 0.15,
      status: 'filled',
      createdAt: now - 8 * 60 * 60 * 1000,
    },
  ]
}

function futuresHistoryOrders(now: number): Order[] {
  return [
    {
      id: 'demo-fut-history-001',
      symbol: DEFAULT_SYMBOL,
      market: 'futures',
      side: 'buy',
      type: 'market',
      price: 64520.5,
      amount: 0.5,
      filled: 0.5,
      status: 'filled',
      createdAt: now - 26 * 60 * 60 * 1000,
    },
    {
      id: 'demo-fut-history-002',
      symbol: DEFAULT_SYMBOL,
      market: 'futures',
      side: 'sell',
      type: 'limit',
      price: 67000,
      amount: 0.1,
      filled: 0,
      status: 'cancelled',
      createdAt: now - 40 * 60 * 60 * 1000,
    },
  ]
}

function filledTrades(now: number): Trade[] {
  return [
    {
      id: 'demo-trade-001',
      price: 65010.2,
      amount: 0.12,
      side: 'buy',
      market: 'spot',
      time: now - 2 * 60 * 60 * 1000,
      fee: 7.8,
    },
    {
      id: 'demo-trade-002',
      price: 64988.1,
      amount: 0.08,
      side: 'buy',
      market: 'spot',
      time: now - 2 * 60 * 60 * 1000 - 5000,
      fee: 5.2,
    },
    {
      id: 'demo-trade-003',
      price: 65888,
      amount: 0.08,
      side: 'sell',
      market: 'spot',
      time: now - 5 * 60 * 60 * 1000,
      fee: 5.27,
    },
    {
      id: 'demo-trade-004',
      price: 64520.5,
      amount: 0.5,
      side: 'buy',
      market: 'futures',
      time: now - 26 * 60 * 60 * 1000,
      fee: 16.13,
    },
  ]
}

export function getMockOpenOrders(symbol = DEFAULT_SYMBOL, market: Market = 'spot'): Order[] {
  const source = market === 'futures' ? futuresOpenOrders : spotOpenOrders
  return source(Date.now())
    .filter((o) => o.symbol === symbol)
    .map((o) => ({ ...o }))
}

export function getMockHistoryOrders(symbol = DEFAULT_SYMBOL, market: Market = 'spot'): Order[] {
  const source = market === 'futures' ? futuresHistoryOrders : spotHistoryOrders
  return source(Date.now())
    .filter((o) => o.symbol === symbol)
    .map((o) => ({ ...o }))
}

export function getMockTradesPage(market: Market = 'spot', symbol?: string): OrderHistoryPage {
  return {
    orders: getMockHistoryOrders(symbol ?? DEFAULT_SYMBOL, market),
    trades: filledTrades(Date.now())
      .filter((t) => t.market === market)
      .map((t) => ({ ...t })),
  }
}

export function buildMockOrder(partial: {
  side: OrderSide
  type: OrderType
  price: number
  amount: number
  symbol?: string
  market?: Market
}): Order {
  const id = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const isMarket = partial.type === 'market'
  return {
    id,
    symbol: partial.symbol ?? DEFAULT_SYMBOL,
    market: partial.market ?? 'spot',
    side: partial.side,
    type: partial.type,
    price: isMarket ? getLastPrice() : partial.price,
    amount: partial.amount,
    filled: isMarket ? partial.amount : 0,
    status: isMarket ? 'filled' : 'open',
    createdAt: Date.now(),
  }
}
