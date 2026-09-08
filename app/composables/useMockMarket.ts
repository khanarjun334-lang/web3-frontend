import { onBeforeUnmount, onMounted, ref, shallowRef, computed } from 'vue'
import type { Kline, KlineInterval, MarketTicker, OrderBook } from '@/types/market'
import type { Trade } from '@/types/trading'
import { createMockKlines, createMockOrderBook, createMockTicker, createMockTrades } from '@/mocks/marketMock'

const _INTERVAL_MS: Record<KlineInterval, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '15m': 900_000,
  '1H': 3600000,
  '4H': 14400000,
  '1D': 86400000,
}

/**
 * 纯前端 Mock 市场流（对标 marketStream 接口，但无网络）
 * 每 1s 自动 randomWalk 推送 ticker/orderbook/trades，K线尾根随价跳动
 */
export function useMockMarket(symbol: string, interval: KlineInterval = '1m') {
  const ticker = shallowRef<MarketTicker>(createMockTicker(symbol))
  const klines = shallowRef<Kline[]>(createMockKlines(symbol, interval, 180, ticker.value.lastPrice))
  const orderBook = shallowRef<OrderBook>(createMockOrderBook(symbol, ticker.value.lastPrice))
  const trades = shallowRef<Trade[]>(createMockTrades(symbol, 30, ticker.value.lastPrice))
  const klineInterval = ref<KlineInterval>(interval)

  const lastPrice = computed(() => ticker.value.lastPrice)
  const isUp = computed(() => ticker.value.priceChangePercent24h >= 0)

  let timer: ReturnType<typeof setInterval> | null = null
  let klineTimer: ReturnType<typeof setInterval> | null = null
  /** 成交 id 单调序列：避免同秒+同随机导致的 TransitionGroup Duplicate keys */
  let mockTradeSeq = 0

  function tick() {
    const next = createMockTicker(symbol, ticker.value.lastPrice)
    ticker.value = next
    orderBook.value = createMockOrderBook(symbol, next.lastPrice)
    // 成交追加 0-2 笔
    const add = Math.random() > 0.3 ? 1 : 0
    if (add > 0) {
      const now = Math.floor(Date.now() / 1000)
      const newTrades: Trade[] = Array.from({ length: add }, () => ({
        id: `${now}-${mockTradeSeq++}`,
        price: next.lastPrice + (Math.random() - 0.5) * (next.lastPrice * 0.0005),
        amount: 0.01 + Math.random() * 1.2,
        side: Math.random() > 0.5 ? 'buy' : 'sell',
        time: now,
        market: 'spot' as const,
      }))
      trades.value = [...newTrades, ...trades.value].slice(0, 30)
    }
    // K线尾根随價
    const last = klines.value[klines.value.length - 1]
    if (last) {
      const updated = { ...last, close: next.lastPrice, high: Math.max(last.high, next.lastPrice), low: Math.min(last.low, next.lastPrice) }
      klines.value = [...klines.value.slice(0, -1), updated]
    }
  }

  function start() {
    if (timer) return
    timer = setInterval(tick, 1000)
  }

  function stop() {
    if (timer) clearInterval(timer)
    timer = null
    if (klineTimer) clearInterval(klineTimer)
    klineTimer = null
  }

  function setIntervalAndReload(next: KlineInterval) {
    klineInterval.value = next
    klines.value = createMockKlines(symbol, next, 180, ticker.value.lastPrice)
  }

  function setSymbol(nextSymbol: string) {
    symbol = nextSymbol
    const nextTicker = createMockTicker(nextSymbol)
    ticker.value = nextTicker
    klines.value = createMockKlines(nextSymbol, klineInterval.value, 180, nextTicker.lastPrice)
    orderBook.value = createMockOrderBook(nextSymbol, nextTicker.lastPrice)
    trades.value = createMockTrades(nextSymbol, 30, nextTicker.lastPrice)
  }

  onMounted(start)
  onBeforeUnmount(stop)

  return {
    ticker,
    klines,
    orderBook,
    trades,
    lastPrice,
    isUp,
    klineInterval,
    setInterval: setIntervalAndReload,
    setSymbol,
    start,
    stop,
  }
}
