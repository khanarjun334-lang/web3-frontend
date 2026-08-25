import { computed, ref } from 'vue'
import type { AccountBalance } from '@/types/account'
import type { Kline, KlineInterval, MarketTicker, OrderBook } from '@/types/market'
import type { Order } from '@/types/order'
import type { Trade } from '@/types/trading'
import { getMockNewTrades, getMockTrades } from '@/mock/trades'
import { createEmptyOrderBook } from '@/mock/orderbook'
import { getLastPrice, tick } from '@/mock/market'
import { mockBasePrice } from '@/mock/markets'
import { getAccountBalances } from '@/api/account'
import { getKlines, getOrderBook, getRecentTrades, getTicker } from '@/api/trading'
import { MARKET_POLL_INTERVAL_MS } from '@/utils/constants'

const DEFAULT_INTERVAL: KlineInterval = '1m'
const RECENT_TRADES_LIMIT = 30

export interface OrderPage {
  openOrders: Order[]
  historyOrders: Order[]
  historyTrades: Trade[]
}

export interface MarketStreamDeps {
  symbol: string
  /** 拉取最新行情（现货取 ticker，合约取 ticker+标记/指数/资金费率）；参数为当前交易对 */
  loadTicker: (symbol: string) => Promise<MarketTicker>
  /** ticker 写入后的钩子（合约用来刷新持仓盈亏） */
  onTicker?: (ticker: MarketTicker) => void
  /** 拉取当前市场下账户的委托/成交；参数为当前交易对 */
  loadOrders: (symbol: string) => Promise<OrderPage>
  /**
   * 拉取最新成交（接入真实后端时由现货 store 提供 REST 实现）。
   * 缺省时退回 Mock 引擎生成，用于合约等尚无后端端点的市场。
   */
  loadRecentTrades?: (symbol: string) => Promise<Trade[]>
  /**
   * 模拟模式：启用 mock 价格引擎（tick 驱动价格跳动、本地生成成交）。
   * 仅合约等后端暂无端点的市场开启；现货/真实行情一律关闭。
   */
  simulate?: boolean
}

/**
 * 现货 / 合约共用的市场数据流：行情、K 线、盘口、实时成交、账户余额。
 * 定时轮询模拟 WebSocket 推送，内部统一驱动 mock 价格引擎 tick()。
 * 两个 Store 各自注入 loadTicker / loadOrders，只保留业务差异。
 * 支持运行时 setSymbol 切换交易对（重置状态 + 重启轮询由调用方触发 init）。
 */
export function createMarketStream(deps: MarketStreamDeps) {
  const symbol = ref<string>(deps.symbol)
  const ticker = ref<MarketTicker | null>(null)
  const klines = ref<Kline[]>([])
  const klineInterval = ref<KlineInterval>(DEFAULT_INTERVAL)
  const orderBook = ref<OrderBook>(createEmptyOrderBook(deps.symbol))
  const recentTrades = ref<Trade[]>([])
  const balances = ref<AccountBalance[]>([])
  const openOrders = ref<Order[]>([])
  const historyOrders = ref<Order[]>([])
  const historyTrades = ref<Trade[]>([])
  const loadingTicker = ref(false)
  const loadingKlines = ref(false)
  const loadingOrderBook = ref(false)
  const loadingOrders = ref(false)
  const error = ref<Error | null>(null)

  let pollTimer: ReturnType<typeof setInterval> | null = null
  /** K 线请求序号：快速切换周期时丢弃过期响应，防止旧数据覆盖新数据 */
  let klineReqSeq = 0

  const lastPrice = computed(() => (ticker.value ? ticker.value.lastPrice : null))
  const isUp = computed(() => (ticker.value ? ticker.value.priceChangePercent24h >= 0 : true))
  const hasError = computed(() => error.value !== null)

  function balanceOf(asset: string): AccountBalance | null {
    return balances.value.find((b) => b.asset === asset) ?? null
  }

  async function fetchTicker() {
    loadingTicker.value = true
    try {
      const t = await deps.loadTicker(symbol.value)
      ticker.value = t
      deps.onTicker?.(t)
      error.value = null
    } catch (err) {
      console.warn('[marketStream] ticker 加载失败', err)
      error.value = err instanceof Error ? err : new Error(String(err))
    } finally {
      loadingTicker.value = false
    }
  }

  async function fetchKlines(interval: KlineInterval) {
    klineInterval.value = interval
    const seq = ++klineReqSeq
    loadingKlines.value = true
    try {
      const res = await getKlines(symbol.value, interval, 320)
      if (seq !== klineReqSeq) return
      klines.value = res.candles
      error.value = null
    } catch (err) {
      console.warn('[marketStream] klines 加载失败', err)
      error.value = err instanceof Error ? err : new Error(String(err))
    } finally {
      if (seq === klineReqSeq) loadingKlines.value = false
    }
  }

  async function fetchOrderBook() {
    loadingOrderBook.value = true
    try {
      const res = await getOrderBook(symbol.value)
      orderBook.value = {
        symbol: res.symbol,
        asks: res.asks,
        bids: res.bids,
        timestamp: res.timestamp,
      }
      error.value = null
    } catch (err) {
      console.warn('[marketStream] orderbook 加载失败', err)
      error.value = err instanceof Error ? err : new Error(String(err))
    } finally {
      loadingOrderBook.value = false
    }
  }

  async function fetchRecentTrades() {
    try {
      if (deps.loadRecentTrades) {
        recentTrades.value = await deps.loadRecentTrades(symbol.value)
      } else if (deps.simulate) {
        recentTrades.value = getMockTrades(symbol.value, RECENT_TRADES_LIMIT)
      } else {
        recentTrades.value = await getRecentTrades(symbol.value)
      }
    } catch (error) {
      console.warn('[marketStream] recent trades 加载失败', error)
    }
  }

  async function fetchOrders() {
    loadingOrders.value = true
    try {
      const page = await deps.loadOrders(symbol.value)
      openOrders.value = page.openOrders
      historyOrders.value = page.historyOrders
      historyTrades.value = page.historyTrades
      error.value = null
    } catch (err) {
      console.warn('[marketStream] orders 加载失败', err)
      error.value = err instanceof Error ? err : new Error(String(err))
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

  /**
   * 用最新价更新当前时间周期 K 线的最后一根，制造“实时跳动”效果。
   * 只随最新价修正 close/high/low；真实行情下不虚构成交量。
   */
  function touchLastKline() {
    if (klines.value.length === 0) return
    const last = klines.value[klines.value.length - 1]
    if (!last) return
    const price =
      ticker.value?.lastPrice ?? (deps.simulate ? mockBasePrice(symbol.value) || getLastPrice() : null)
    if (price === null) return
    const updated = {
      ...last,
      close: price,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
    }
    klines.value = [...klines.value.slice(0, -1), updated]
  }

  /** 将新生成的成交前置插入最近成交列表，保留最近 N 条 */
  function pushLiveTrades() {
    const basePrice = ticker.value?.lastPrice ?? undefined
    recentTrades.value = [...getMockNewTrades(undefined, basePrice), ...recentTrades.value].slice(
      0,
      RECENT_TRADES_LIMIT,
    )
  }

  function startPolling() {
    if (pollTimer) return
    pollTimer = setInterval(() => {
      // 页面不可见时跳过本轮，避免后台空转与请求堆积
      if (typeof document !== 'undefined' && document.hidden) return
      // 模拟模式（合约）用 mock 引擎推进价格；真实模式直接以接口数据为准
      const price = deps.simulate ? tick() : undefined
      loadingTicker.value = true
      loadingOrderBook.value = true
      const currentSymbol = symbol.value
      const liveTrades =
        deps.loadRecentTrades !== undefined
          ? deps.loadRecentTrades(currentSymbol)
          : Promise.resolve(null)
      Promise.all([getTicker(currentSymbol, price), getOrderBook(currentSymbol, price), liveTrades])
        .then(([tickerRes, orderBookRes, trades]) => {
          if (currentSymbol !== symbol.value) return
          ticker.value = tickerRes.ticker
          deps.onTicker?.(tickerRes.ticker)
          orderBook.value = {
            symbol: orderBookRes.symbol,
            asks: orderBookRes.asks,
            bids: orderBookRes.bids,
            timestamp: orderBookRes.timestamp,
          }
          if (trades) {
            recentTrades.value = trades.slice(0, RECENT_TRADES_LIMIT)
          } else if (deps.simulate) {
            // 无真实成交来源的模拟市场由本地引擎生成成交
            pushLiveTrades()
          }
          touchLastKline()
          error.value = null
        })
        .catch((err) => {
          console.warn('[marketStream] 行情轮询失败', err)
          error.value = err instanceof Error ? err : new Error(String(err))
        })
        .finally(() => {
          if (currentSymbol === symbol.value) {
            loadingTicker.value = false
            loadingOrderBook.value = false
          }
        })
    }, MARKET_POLL_INTERVAL_MS)
  }

  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  /**
   * 切换交易对：停止轮询并清空全部市场状态。
   * 调用方需随后重新调用 init() 拉取新交易对数据并重启轮询。
   */
  function setSymbol(next: string) {
    if (next === symbol.value) return
    stopPolling()
    symbol.value = next
    ticker.value = null
    klines.value = []
    orderBook.value = createEmptyOrderBook(next)
    recentTrades.value = []
    openOrders.value = []
    historyOrders.value = []
    historyTrades.value = []
    error.value = null
    klineReqSeq++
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
    hasError,
    error,
    balanceOf,
    fetchTicker,
    fetchKlines,
    fetchOrderBook,
    fetchOrders,
    pushLiveTrades,
    touchLastKline,
    startPolling,
    stopPolling,
    setSymbol,
    init,
  }
}
