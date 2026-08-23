import { computed, ref } from 'vue'
import type { AccountBalance } from '@/types/account'
import type { Kline, KlineInterval, MarketTicker, OrderBook } from '@/types/market'
import type { Order } from '@/types/order'
import type { Trade } from '@/types/trading'
import { getMockNewTrades } from '@/mock/trades'
import { createEmptyOrderBook } from '@/mock/orderbook'
import { getLastPrice, tick } from '@/mock/market'
import { getAccountBalances } from '@/api/account'
import { getKlines, getOrderBook, getRecentTrades, getTicker } from '@/api/trading'
import { MARKET_POLL_INTERVAL_MS } from '@/utils/constants'
import { round } from '@/utils/precision'

const DEFAULT_INTERVAL: KlineInterval = '1m'
const RECENT_TRADES_LIMIT = 30

export interface OrderPage {
  openOrders: Order[]
  historyOrders: Order[]
  historyTrades: Trade[]
}

export interface MarketStreamDeps {
  symbol: string
  /** 拉取最新行情（现货取 ticker，合约取 ticker+标记/指数/资金费率） */
  loadTicker: () => Promise<MarketTicker>
  /** ticker 写入后的钩子（合约用来刷新持仓盈亏） */
  onTicker?: (ticker: MarketTicker) => void
  /** 拉取当前市场下账户的委托/成交 */
  loadOrders: () => Promise<OrderPage>
}

/**
 * 现货 / 合约共用的市场数据流：行情、K 线、盘口、实时成交、账户余额。
 * 定时轮询模拟 WebSocket 推送，内部统一驱动 mock 价格引擎 tick()。
 * 两个 Store 各自注入 loadTicker / loadOrders，只保留业务差异。
 */
export function createMarketStream(deps: MarketStreamDeps) {
  const symbol = deps.symbol
  const ticker = ref<MarketTicker | null>(null)
  const klines = ref<Kline[]>([])
  const klineInterval = ref<KlineInterval>(DEFAULT_INTERVAL)
  const orderBook = ref<OrderBook>(createEmptyOrderBook())
  const recentTrades = ref<Trade[]>([])
  const balances = ref<AccountBalance[]>([])
  const openOrders = ref<Order[]>([])
  const historyOrders = ref<Order[]>([])
  const historyTrades = ref<Trade[]>([])
  const loadingTicker = ref(false)
  const loadingKlines = ref(false)
  const loadingOrderBook = ref(false)
  const loadingOrders = ref(false)

  let pollTimer: ReturnType<typeof setInterval> | null = null
  /** K 线请求序号：快速切换周期时丢弃过期响应，防止旧数据覆盖新数据 */
  let klineReqSeq = 0

  const lastPrice = computed(() => (ticker.value ? ticker.value.lastPrice : null))
  const isUp = computed(() => (ticker.value ? ticker.value.priceChangePercent24h >= 0 : true))

  function balanceOf(asset: string): AccountBalance | null {
    return balances.value.find((b) => b.asset === asset) ?? null
  }

  async function fetchTicker() {
    loadingTicker.value = true
    try {
      const t = await deps.loadTicker()
      ticker.value = t
      deps.onTicker?.(t)
    } catch (error) {
      console.warn('[marketStream] ticker 加载失败', error)
    } finally {
      loadingTicker.value = false
    }
  }

  async function fetchKlines(interval: KlineInterval) {
    klineInterval.value = interval
    const seq = ++klineReqSeq
    loadingKlines.value = true
    try {
      const res = await getKlines(deps.symbol, interval, 320)
      if (seq !== klineReqSeq) return
      klines.value = res.candles
    } catch (error) {
      console.warn('[marketStream] klines 加载失败', error)
    } finally {
      if (seq === klineReqSeq) loadingKlines.value = false
    }
  }

  async function fetchOrderBook() {
    loadingOrderBook.value = true
    try {
      const res = await getOrderBook(deps.symbol)
      orderBook.value = {
        symbol: res.symbol,
        asks: res.asks,
        bids: res.bids,
        timestamp: res.timestamp,
      }
    } catch (error) {
      console.warn('[marketStream] orderbook 加载失败', error)
    } finally {
      loadingOrderBook.value = false
    }
  }

  async function fetchRecentTrades() {
    try {
      recentTrades.value = await getRecentTrades(deps.symbol)
    } catch (error) {
      console.warn('[marketStream] recent trades 加载失败', error)
    }
  }

  async function fetchOrders() {
    loadingOrders.value = true
    try {
      const page = await deps.loadOrders()
      openOrders.value = page.openOrders
      historyOrders.value = page.historyOrders
      historyTrades.value = page.historyTrades
    } catch (error) {
      console.warn('[marketStream] orders 加载失败', error)
    } finally {
      loadingOrders.value = false
    }
  }

  async function fetchBalances() {
    try {
      balances.value = await getAccountBalances()
    } catch (error) {
      console.warn('[marketStream] balances 加载失败', error)
    }
  }

  /** 用最新价更新当前时间周期 K 线的最后一根，制造“实时跳动”效果 */
  function touchLastKline() {
    if (klines.value.length === 0) return
    const last = klines.value[klines.value.length - 1]
    if (!last) return
    const price = ticker.value?.lastPrice ?? getLastPrice()
    const updated = {
      ...last,
      close: price,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      volume: round(last.volume + Math.random() * 0.4, 3),
    }
    klines.value = [...klines.value.slice(0, -1), updated]
  }

  /** 将新生成的成交前置插入最近成交列表，保留最近 N 条 */
  function pushLiveTrades() {
    recentTrades.value = [...getMockNewTrades(), ...recentTrades.value].slice(
      0,
      RECENT_TRADES_LIMIT,
    )
  }

  function startPolling() {
    if (pollTimer) return
    pollTimer = setInterval(() => {
      // 页面不可见时跳过本轮，避免后台空转与请求堆积
      if (typeof document !== 'undefined' && document.hidden) return
      // 用同一价格快照同时驱动 ticker 与 orderbook，保证盘口中间价与最新价不会漂移
      const price = tick()
      loadingTicker.value = true
      loadingOrderBook.value = true
      Promise.all([getTicker(symbol, price), getOrderBook(symbol, price)])
        .then(([tickerRes, orderBookRes]) => {
          ticker.value = tickerRes.ticker
          deps.onTicker?.(tickerRes.ticker)
          orderBook.value = {
            symbol: orderBookRes.symbol,
            asks: orderBookRes.asks,
            bids: orderBookRes.bids,
            timestamp: orderBookRes.timestamp,
          }
          pushLiveTrades()
          touchLastKline()
        })
        .catch((error) => {
          console.warn('[marketStream] 行情轮询失败', error)
        })
        .finally(() => {
          loadingTicker.value = false
          loadingOrderBook.value = false
        })
    }, MARKET_POLL_INTERVAL_MS)
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  async function init() {
    await Promise.allSettled([
      fetchTicker(),
      fetchKlines(klineInterval.value),
      fetchOrderBook(),
      fetchRecentTrades(),
      fetchOrders(),
      fetchBalances(),
    ])
    startPolling()
  }

  return {
    symbol,
    ticker,
    klines,
    klineInterval,
    orderBook,
    recentTrades,
    balances,
    openOrders,
    historyOrders,
    historyTrades,
    loadingTicker,
    loadingKlines,
    loadingOrderBook,
    loadingOrders,
    lastPrice,
    isUp,
    balanceOf,
    fetchTicker,
    fetchKlines,
    fetchOrderBook,
    fetchOrders,
    pushLiveTrades,
    touchLastKline,
    startPolling,
    stopPolling,
    init,
  }
}
