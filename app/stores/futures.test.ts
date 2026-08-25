import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Order, OrderSide, OrderType } from '@/types/order'
import type { MarginMode } from '@/types/position'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'
import { createFuturesOrder } from '@/api/futures'

vi.mock('@/api/futures', () => ({
  createFuturesOrder: vi.fn(),
  getFuturesTicker: vi.fn(),
  getFuturesPositions: vi.fn(async () => []),
  setFuturesLeverage: vi.fn(async (symbol: string, leverage: number) => ({ symbol, leverage })),
  setFuturesMarginMode: vi.fn(async (symbol: string, marginMode: MarginMode) => ({
    symbol,
    marginMode,
  })),
  getFuturesOpenOrders: vi.fn(async () => []),
  getFuturesOrderHistory: vi.fn(async () => ({ orders: [], trades: [] })),
  cancelFuturesOrder: vi.fn(async (id: string) => ({ id })),
  closePosition: vi.fn(async (id: string) => ({ id })),
}))

vi.mock('@/api/trading', () => ({
  getTicker: vi.fn(),
  getKlines: vi.fn(),
  getOrderBook: vi.fn(),
  getRecentTrades: vi.fn(async () => []),
  createOrder: vi.fn(),
  getOpenOrders: vi.fn(async () => []),
  getOrderHistory: vi.fn(async () => ({ orders: [], trades: [] })),
  cancelOrder: vi.fn(),
}))

import { useFuturesStore } from './futures'

const mockedCreate = vi.mocked(createFuturesOrder)

function makeFilledOrder(payload: {
  side: OrderSide
  type: OrderType
  price: number
  amount: number
}): Order {
  return {
    id: `test-${Math.random().toString(36).slice(2, 8)}`,
    symbol: DEFAULT_SYMBOL,
    market: 'futures',
    side: payload.side,
    type: payload.type,
    price: payload.price,
    amount: payload.amount,
    filled: payload.amount,
    status: 'filled',
    createdAt: Date.now(),
  }
}

async function openLong(price: number, amount: number, leverage: number) {
  await useFuturesStore().submitOrder({
    symbol: DEFAULT_SYMBOL,
    side: 'buy',
    type: 'market',
    price,
    amount,
    leverage,
    marginMode: 'isolated',
  })
}

describe('futures store 持仓逻辑', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mockedCreate.mockReset()
    mockedCreate.mockImplementation(async (payload) => makeFilledOrder(payload))
  })

  it('市价开仓立即生成持仓，保证金 = 仓位价值 / 杠杆', async () => {
    const store = useFuturesStore()
    await openLong(64520.5, 0.5, 10)

    expect(store.positions).toHaveLength(1)
    const pos = store.positions[0]!
    expect(pos.side).toBe('long')
    expect(pos.size).toBe(0.5)
    expect(pos.leverage).toBe(10)
    expect(pos.margin).toBe(round((0.5 * 64520.5) / 10, 2))
  })

  it('同向同模式加仓：加权均价 + 先更新杠杆再算保证金', async () => {
    const store = useFuturesStore()
    await openLong(64520.5, 0.5, 10)
    await openLong(65000, 0.25, 20)

    expect(store.positions).toHaveLength(1)
    const pos = store.positions[0]!
    const expectedEntry = round((64520.5 * 0.5 + 65000 * 0.25) / 0.75, 2)
    expect(pos.entryPrice).toBe(expectedEntry)
    expect(pos.size).toBe(0.75)
    // 杠杆已更新为 20x，保证金必须按新杠杆计算
    expect(pos.leverage).toBe(20)
    expect(pos.margin).toBe(round((0.75 * expectedEntry) / 20, 2))
  })

  it('不同保证金模式分开建仓，不互相合并', async () => {
    const store = useFuturesStore()
    await openLong(64520.5, 0.5, 10)
    await store.submitOrder({
      symbol: DEFAULT_SYMBOL,
      side: 'buy',
      type: 'market',
      price: 64600,
      amount: 0.2,
      leverage: 10,
      marginMode: 'cross',
    })

    expect(store.positions).toHaveLength(2)
    expect(store.positions.map((p) => p.marginMode).sort()).toEqual(['cross', 'isolated'])
  })

  it('部分平仓：数量减少且盈亏记入已实现盈亏', async () => {
    const store = useFuturesStore()
    await openLong(64520.5, 0.5, 10)
    const pos = store.positions[0]!
    pos.markPrice = 65520.5

    store.reducePosition('BTCUSDT', 'sell', 0.2)

    expect(store.positions).toHaveLength(1)
    const rest = store.positions[0]!
    expect(rest.size).toBe(0.3)
    expect(rest.realizedPnl).toBe(round((65520.5 - 64520.5) * 0.2, 2))
    expect(rest.margin).toBe(round((0.3 * 64520.5) / 10, 2))
  })

  it('超额平仓视为全部平掉，持仓清空', async () => {
    const store = useFuturesStore()
    await openLong(64520.5, 0.5, 10)

    store.reducePosition('BTCUSDT', 'sell', 10)

    expect(store.positions).toHaveLength(0)
  })
})
