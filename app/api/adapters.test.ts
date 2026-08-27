import { describe, expect, it } from 'vitest'
import {
  INTERVAL_TO_PERIOD,
  toBalances,
  toKlines,
  toMarketId,
  toMarketTicker,
  toOrder,
  toOrderBook,
  toPublicTrade,
  toUser,
  unwrapTickerPayload,
} from './adapters'

describe('toMarketId', () => {
  it('市场标识转小写', () => {
    expect(toMarketId('BTCUSDT')).toBe('btcusdt')
    expect(toMarketId('ethusdt')).toBe('ethusdt')
  })
})

describe('toMarketTicker', () => {
  it('映射 Peatio 风格 ticker（字符串数值）', () => {
    const raw = {
      at: 1700000000,
      ticker: {
        open: '100',
        last: '110',
        high: '120',
        low: '90',
        volume: '12.5',
        avg_price: '105',
        price_change_percent: '+10%',
      },
    }
    const t = toMarketTicker(raw, 'BTCUSDT')
    expect(t.lastPrice).toBe(110)
    expect(t.priceChange24h).toBe(10)
    expect(t.priceChangePercent24h).toBe(10)
    expect(t.high24h).toBe(120)
    expect(t.low24h).toBe(90)
    expect(t.volume24h).toBe(12.5)
    expect(t.quoteVolume24h).toBeCloseTo(12.5 * 105, 6)
    expect(t.timestamp).toBe(1700000000)
  })

  it('无 price_change_percent 时按 last/open 计算', () => {
    const raw = { at: 1, ticker: { open: '200', last: '150' } }
    expect(toMarketTicker(raw, 'X').priceChangePercent24h).toBeCloseTo(-25)
  })

  it('顶层结构兜底', () => {
    const raw = { at: 2, open: 10, last: 20 }
    expect(toMarketTicker(raw as never, 'X').lastPrice).toBe(20)
  })
})

describe('unwrapTickerPayload', () => {
  it('解包单市场端点的 { btcusdt: {...} } 键值对结构', () => {
    const raw = { btcusdt: { at: '1700000000', last: '100', open: '90' } }
    const ticker = toMarketTicker(unwrapTickerPayload(raw), 'BTCUSDT')
    expect(ticker.lastPrice).toBe(100)
    expect(ticker.priceChange24h).toBe(10)
  })

  it('已含 last 字段的结构原样透传', () => {
    const raw = { last: '55', open: '50' }
    expect(unwrapTickerPayload(raw)).toBe(raw)
  })

  it('非对象输入返回空对象', () => {
    expect(unwrapTickerPayload(null)).toEqual({})
    expect(unwrapTickerPayload('x')).toEqual({})
  })
})

describe('INTERVAL_TO_PERIOD', () => {
  it('周期映射为分钟', () => {
    expect(INTERVAL_TO_PERIOD['1m']).toBe(1)
    expect(INTERVAL_TO_PERIOD['15m']).toBe(15)
    expect(INTERVAL_TO_PERIOD['1H']).toBe(60)
    expect(INTERVAL_TO_PERIOD['4H']).toBe(240)
    expect(INTERVAL_TO_PERIOD['1D']).toBe(1440)
  })
})

describe('toKlines', () => {
  it('解析 [time,open,high,low,close,volume] 行', () => {
    const rows = [
      [1700000000, '100', '110', '95', '105', '1.5'],
      [1700000060 * 1000, 100, 120, 90, 118, 2],
    ]
    const candles = toKlines(rows)
    expect(candles).toHaveLength(2)
    expect(candles[0]).toEqual({ time: 1700000000, open: 100, high: 110, low: 95, close: 105, volume: 1.5 })
    expect(candles[1]?.time).toBe(1700000060)
    expect(candles[1]?.close).toBe(118)
  })

  it('忽略非法行', () => {
    expect(toKlines([null, [1, 2, 3]])).toEqual([])
  })
})

describe('toOrderBook', () => {
  it('asks 升序、bids 降序并计算累计量', () => {
    const raw = {
      asks: [
        ['102', '2'],
        ['100', '1'],
      ],
      bids: [
        ['99', '3'],
        ['97', '1'],
      ],
      timestamp: 1700000000,
    }
    const book = toOrderBook(raw, 'BTCUSDT')
    expect(book.asks.map((a) => a.price)).toEqual([100, 102])
    expect(book.bids.map((b) => b.price)).toEqual([99, 97])
    expect(book.asks[0]?.total).toBe(1)
    expect(book.asks[1]?.total).toBe(3)
    expect(book.bids[1]?.total).toBe(4)
  })

  it('兼容订单对象形态（当前后端实测结构）', () => {
    const raw = {
      asks: [
        { price: '101.5', remaining_volume: '0.5' },
        { price: '101', remaining_volume: '1.5' },
      ],
      bids: [{ price: '99.9', remaining_volume: '2' }],
    }
    const book = toOrderBook(raw, 'BTCUSDT')
    expect(book.asks.map((a) => a.price)).toEqual([101, 101.5])
    expect(book.asks[0]?.amount).toBe(1.5)
    expect(book.asks[1]?.total).toBe(2)
    expect(book.bids[0]?.total).toBe(2)
  })

  it('剔除价格为 0 或数量为 0 的空档', () => {
    const book = toOrderBook(
      { asks: [{ price: '0', remaining_volume: '1' }, { price: '10', remaining_volume: '0' }] },
      'X',
    )
    expect(book.asks).toEqual([])
  })
})

describe('toPublicTrade', () => {
  it('taker_type 决定方向，created_at 秒级时间', () => {
    const trade = toPublicTrade(
      { id: '7', price: '100', amount: '0.5', created_at: 1700000000, taker_type: 'sell', market: 'btcusdt' },
      'BTCUSDT',
    )
    expect(trade.id).toBe('7')
    expect(trade.side).toBe('sell')
    expect(trade.time).toBe(1700000000)
    expect(trade.market).toBe('spot')
  })
})

describe('toOrder', () => {
  it('状态与类型映射', () => {
    const order = toOrder(
      {
        id: 42,
        market: 'btcusdt',
        side: 'sell',
        ord_type: 'limit',
        price: '100',
        origin_volume: '2',
        executed_volume: '0.5',
        state: 'wait',
        created_at: '2023-11-14T22:13:20Z',
      },
      'BTCUSDT',
    )
    expect(order.id).toBe('42')
    expect(order.status).toBe('open')
    expect(order.type).toBe('limit')
    expect(order.side).toBe('sell')
    expect(order.amount).toBe(2)
    expect(order.filled).toBe(0.5)
    expect(order.symbol).toBe('BTCUSDT')
    expect(order.market).toBe('spot')
    expect(order.createdAt).toBeGreaterThan(0)
  })

  it('done/cancel 状态映射', () => {
    expect(toOrder({ state: 'done' }, 'X').status).toBe('filled')
    expect(toOrder({ state: 'cancel' }, 'X').status).toBe('cancelled')
  })
})

describe('toBalances', () => {
  it('币种大写并汇总总额', () => {
    const balances = toBalances([{ currency: 'btc', balance: '1.5', locked: '0.25' }])
    expect(balances[0]).toEqual({ asset: 'BTC', available: 1.5, frozen: 0.25, total: 1.75 })
  })

  it('非数组返回空列表', () => {
    expect(toBalances(null)).toEqual([])
  })
})

describe('toUser', () => {
  it('uid/email 映射', () => {
    const user = toUser({ uid: 'U1', email: 'a@b.com', nickname: 'A', created_at: 1700000000 })
    expect(user.id).toBe('U1')
    expect(user.username).toBe('a')
    expect(user.nickname).toBe('A')
    expect(user.createdAt).toBe(1700000000)
  })

  it('无昵称时回退邮箱', () => {
    expect(toUser({ uid: 'U1', email: 'a@b.com' }).nickname).toBe('a@b.com')
  })
})
