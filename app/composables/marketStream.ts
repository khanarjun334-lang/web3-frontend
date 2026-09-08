import { computed, ref, shallowRef } from 'vue'
import type { AccountBalance } from '@/types/account'
import type { Kline, KlineInterval, MarketTicker, OrderBook } from '@/types/market'
import type { Order } from '@/types/order'
import type { Trade } from '@/types/trading'
import { getAccountBalances } from '@/api/account'
import { getKlines, getOrderBook, getRecentTrades, getTicker } from '@/api/trading'
import { createMarketWs, type WsStatus } from '@/api/ws'
import { toMarketId, toMarketTicker } from '@/api/adapters'
import { MARKET_POLL_INTERVAL_MS } from '@/utils/constants'
import { useAuthStore } from '@/stores/auth'
import { isBypassEnabled } from '@/composables/useBypassAuth'

/**
 * Mock 兜底仅限开发环境（isBypassEnabled 门禁）：生产构建后端失败时展示错误态，
 * 绝不静默渲染虚构价格；动态导入保证 mock 不进生产主包。
 */
async function mockFallback<T>(make: (m: typeof import('@/mocks/marketMock')) => T): Promise<T | null> {
  if (!isBypassEnabled()) return null
  const m = await import('@/mocks/marketMock')
  return make(m)
}

const DEFAULT_INTERVAL: KlineInterval = '1m'
const RECENT_TRADES_LIMIT = 30
/** 本地滚动新蜡烛的周期长度（秒） */
const INTERVAL_SECONDS: Record<KlineInterval, number> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1H': 3600,
  '4H': 14400,
  '1D': 86400,
}
/** K 线周期性对账间隔：补齐服务器端新蜡烛与真实成交量 */
const KLINE_RECONCILE_MS = 30_000
/** K 线本地节流：逐笔改写没必要，250ms 一帧足够顺滑，且大幅降低响应式与 GC 开销 */
const KLINE_TOUCH_THROTTLE_MS = 250

export interface OrderPage {
  openOrders: Order[]
  historyOrders: Order[]
  historyTrades: Trade[]
}

export interface MarketStreamDeps {
  symbol: string
  /** 拉取最新行情；参数为当前交易对 */
  loadTicker: (symbol: string) => Promise<MarketTicker>
  /** ticker 写入后的钩子（预留） */
  onTicker?: (ticker: MarketTicker) => void
  /** 拉取当前市场下账户的委托/成交；参数为当前交易对 */
  loadOrders: (symbol: string) => Promise<OrderPage>
}

function emptyOrderBook(symbol: string): OrderBook {
  return { symbol, asks: [], bids: [], timestamp: 0 }
}

/** WS 成交帧条目：{ tid, date, price, amount, taker_type } */
interface WsTrade {
  tid?: unknown
  date?: unknown
  price?: unknown
  amount?: unknown
  taker_type?: unknown
}

/**
 * 现货市场数据流：行情、K 线、盘口、实时成交、账户余额。
 *
 * 实时性策略（实测网关协议）：
 * - 成交：WS `{market}.trades` 逐笔推送（毫秒级），WS 断开时回退轮询
 * - 行情：WS `global.tickers` 约 5s 全量推送 + 1s REST 轮询兜底
 * - 盘口：网关无对应推送流，1s REST 轮询
 * 支持运行时 setSymbol 切换交易对（重置状态 + 重建 WS + 重启轮询）。
 */
export function createMarketStream(deps: MarketStreamDeps) {
  const symbol = ref<string>(deps.symbol)
  /* 高频数据用 shallowRef：整组替换触发更新，元素不被 proxy 包装（P2c）。
   * 消费方均按数组/对象整体读取，无深层 watch 依赖。 */
  const ticker = shallowRef<MarketTicker | null>(null)
  const klines = shallowRef<Kline[]>([])
  const klineInterval = ref<KlineInterval>(DEFAULT_INTERVAL)
  const orderBook = shallowRef<OrderBook>(emptyOrderBook(deps.symbol))
  const recentTrades = shallowRef<Trade[]>([])
  const balances = shallowRef<AccountBalance[]>([])
  const openOrders = shallowRef<Order[]>([])
  const historyOrders = shallowRef<Order[]>([])
  const historyTrades = shallowRef<Trade[]>([])
  const loadingTicker = ref(false)
  const loadingKlines = ref(false)
  const loadingOrderBook = ref(false)
  const loadingOrders = ref(false)
  const wsStatus = ref<WsStatus>('disconnected')
  const error = ref<Error | null>(null)

  let pollTimer: ReturnType<typeof setInterval> | null = null
  /** K 线请求序号：快速切换周期时丢弃过期响应，防止旧数据覆盖新数据 */
  let klineReqSeq = 0
  /** K 线全量数据版本：每次服务器全量返回（含周期性对账）自增，图表据此走全量重绘 */
  const klineVersion = ref(0)
  /** 已见最大成交 id（tid）：WS 增量去重 */
  let lastTradeId = 0
  let ws: ReturnType<typeof createMarketWs> | null = null

  const lastPrice = computed(() => (ticker.value ? ticker.value.lastPrice : null))
  const isUp = computed(() => (ticker.value ? ticker.value.priceChangePercent24h >= 0 : true))
  const hasError = computed(() => error.value !== null)

  function balanceOf(asset: string): AccountBalance | null {
    return balances.value.find((b) => b.asset === asset) ?? null
  }

  function marketId(): string {
    return toMarketId(symbol.value)
  }

  /* ---------- WS 推送处理：合帧泵（rAF coalescing） ----------
   * 高频行情下一条消息一轮响应式级联是卡顿根源。
   * 消息先写入缓冲，requestAnimationFrame 里一次性提交：
   * - ticker 后写覆盖前写（只有最新快照有意义）
   * - 同帧多批成交合并为一次列表更新
   * 无论上游多疯狂，每帧至多做一次状态级联。 */

  interface PendingFrame {
    ticker: MarketTicker | null
    tradeBatches: WsTrade[][]
  }

  let pending: PendingFrame | null = null
  let pumpHandle: number | null = null

  function queueFrame(patch: Partial<PendingFrame>) {
    if (!pending) pending = { ticker: null, tradeBatches: [] }
    if (patch.ticker) {
      const next = patch.ticker as MarketTicker
      if (next.lastPrice > 0) pending.ticker = next
    }
    if (patch.tradeBatches) pending.tradeBatches.push(...patch.tradeBatches)
    if (pumpHandle === null) {
      pumpHandle = requestAnimationFrame(flushPending)
    }
  }

  function flushPending() {
    pumpHandle = null
    const frame = pending
    pending = null
    if (!frame) return

    if (frame.ticker) applyTicker(frame.ticker)
    if (frame.tradeBatches.length > 0) handleTradesBatches(frame.tradeBatches)
  }

  function stopPump() {
    if (pumpHandle !== null) {
      cancelAnimationFrame(pumpHandle)
      pumpHandle = null
    }
    pending = null
  }

  function applyTicker(next: MarketTicker) {
    ticker.value = next
    deps.onTicker?.(next)
    scheduleTouchLastKline()
  }

  /** flush 时统一处理本帧全部成交批次：一次映射、一次排序、一次列表替换 */
  function handleTradesBatches(batches: WsTrade[][]) {
    const incoming = batches
      .flat()
      .map((row) => ({
        id: String(row.tid ?? ''),
        seq: Number(row.tid ?? NaN),
        price: Number(row.price ?? 0),
        amount: Number(row.amount ?? 0),
        side: (row.taker_type === 'sell' ? 'sell' : 'buy') as Trade['side'],
        time: Number(row.date ?? 0),
      }))
      .filter((t) => t.id !== '' && Number.isFinite(t.seq) && t.seq > lastTradeId && t.price > 0)

    // 批次间可能重复/乱序：按 seq 去重后升序，保证回放顺序正确
    const seen = new Set<number>()
    const deduped = incoming
      .filter((t) => (seen.has(t.seq) ? false : (seen.add(t.seq), true)))
      .sort((a, b) => a.seq - b.seq)
    if (deduped.length === 0) return

    lastTradeId = deduped[deduped.length - 1]!.seq
    const mapped: Trade[] = deduped.map((t) => ({
      id: t.id,
      price: t.price,
      amount: t.amount,
      side: t.side,
      time: t.time,
      market: 'spot',
    }))
    recentTrades.value = [...mapped.reverse(), ...recentTrades.value].slice(0, RECENT_TRADES_LIMIT)
    // 最新成交价即时反映到行情头与 K 线最后一根（24h 统计仍由 ticker 帧刷新）
    const latest = mapped[mapped.length - 1]
    if (ticker.value && latest) {
      applyTicker({ ...ticker.value, lastPrice: latest.price })
    }
  }

  function handleWsTrades(data: unknown) {
    const trades = (data as { trades?: WsTrade[] } | null)?.trades
    if (!Array.isArray(trades) || trades.length === 0) return
    queueFrame({ tradeBatches: [trades] })
  }

  function handleWsTickers(data: unknown) {
    if (data == null || typeof data !== 'object') return
    // global.tickers 帧包含全市场映射，只取当前交易对条目
    const entry = (data as Record<string, unknown>)[marketId()]
    if (entry == null || typeof entry !== 'object') return
    queueFrame({ ticker: toMarketTicker(entry as Parameters<typeof toMarketTicker>[0], symbol.value) })
  }

  function connectWs() {
    ws?.close()
    ws = createMarketWs({
      streams: ['global.tickers', `${marketId()}.trades`],
      onMessage: (streamName, data) => {
        if (streamName === `${marketId()}.trades`) {
          handleWsTrades(data)
        } else if (streamName === 'global.tickers') {
          handleWsTickers(data)
        }
      },
      onStatusChange: (status) => {
        wsStatus.value = status
      },
    })
  }

  /* ---------- REST 拉取 ---------- */

  async function fetchTicker() {
    const current = symbol.value
    loadingTicker.value = true
    try {
      const t = await deps.loadTicker(current)
      if (current !== symbol.value) return
      applyTicker(t)
      error.value = null
    } catch (err) {
      if (current !== symbol.value) return
      console.warn('[marketStream] ticker 加载失败', err)
      // 开发环境兜底：无后端时展示 Mock 行情，避免全页空态；生产走错误态
      const mock = await mockFallback((m) => m.createMockTicker(symbol.value, ticker.value?.lastPrice ?? undefined))
      if (current !== symbol.value) return
      if (mock !== null) {
        applyTicker(mock)
        error.value = null
      } else {
        error.value = err instanceof Error ? err : new Error('ticker load failed')
      }
    } finally {
      if (current === symbol.value) loadingTicker.value = false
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
      // 全量替换（含 30s 对账）：通知图表做一次全量重绘，历史蜡烛的修正才能上图
      klineVersion.value++
      error.value = null
    } catch (err) {
      console.warn('[marketStream] klines 加载失败', err)
      if (seq !== klineReqSeq) return
      const mock = await mockFallback((m) => m.createMockKlines(symbol.value, interval, 180, ticker.value?.lastPrice ?? undefined))
      if (mock !== null) {
        klines.value = mock
        klineVersion.value++
        error.value = null
      } else {
        error.value = err instanceof Error ? err : new Error('klines load failed')
      }
    } finally {
      if (seq === klineReqSeq) loadingKlines.value = false
    }
  }

  async function fetchOrderBook() {
    const current = symbol.value
    loadingOrderBook.value = true
    try {
      const res = await getOrderBook(current)
      if (current !== symbol.value) return
      orderBook.value = {
        symbol: res.symbol,
        asks: res.asks,
        bids: res.bids,
        timestamp: res.timestamp,
      }
      error.value = null
    } catch (err) {
      if (current !== symbol.value) return
      console.warn('[marketStream] orderbook 加载失败', err)
      const mock = await mockFallback((m) => m.createMockOrderBook(symbol.value, ticker.value?.lastPrice ?? undefined))
      if (current !== symbol.value) return
      if (mock !== null) {
        orderBook.value = mock
        error.value = null
      } else {
        // 生产：保留旧数据渲染，标记错误态（error 由消费方呈现）
        error.value = err instanceof Error ? err : new Error('orderbook load failed')
      }
    } finally {
      if (current === symbol.value) loadingOrderBook.value = false
    }
  }

  async function fetchRecentTrades() {
    const current = symbol.value
    try {
      const list = await getRecentTrades(current, RECENT_TRADES_LIMIT)
      if (current !== symbol.value) return
      recentTrades.value = list
      const seqs = list.map((t) => Number(t.id)).filter((n) => Number.isFinite(n))
      lastTradeId = seqs.length > 0 ? Math.max(lastTradeId, ...seqs) : lastTradeId
    } catch (error) {
      if (current !== symbol.value) return
      // 生产：保留现有列表（可能为空）；开发环境用 Mock 兜底
      console.warn('[marketStream] recent trades 加载失败', error)
      const mock = await mockFallback((m) => m.createMockTrades(symbol.value, RECENT_TRADES_LIMIT, ticker.value?.lastPrice ?? undefined))
      if (current !== symbol.value) return
      if (mock !== null) {
        recentTrades.value = mock
        const seqs = mock.map((t) => Number(t.id)).filter((n) => Number.isFinite(n))
        lastTradeId = seqs.length > 0 ? Math.max(lastTradeId, ...seqs) : lastTradeId
      }
    }
  }

  async function fetchOrders() {
    // 未登录访客不发私有请求：行情/盘口/成交是公开数据，委托面板呈现空态即可
    if (!useAuthStore().isAuthenticated) return
    loadingOrders.value = true
    try {
      const page = await deps.loadOrders(symbol.value)
      openOrders.value = page.openOrders
      historyOrders.value = page.historyOrders
      historyTrades.value = page.historyTrades
    } catch (err) {
      // 委托接口需要登录态：失败不作为行情错误上报，面板自行呈现空态
      console.warn('[marketStream] orders 加载失败', err)
    } finally {
      loadingOrders.value = false
    }
  }

  async function fetchBalances() {
    if (!useAuthStore().isAuthenticated) return
    try {
      balances.value = await getAccountBalances()
    } catch (error) {
      // 同上：余额需要登录态，失败静默跳过
      console.warn('[marketStream] balances 加载失败', error)
    }
  }

  /**
  /**
   * 用最新价驱动 K 线最后一根（WS 成交帧 + 轮询都会触发）：
   * - 时间仍在当前周期内：修正 close/high/low，不虚构成交量
   * - 已跨过周期边界：本地滚动出新一根蜡烛（o=h=l=c=最新价），等待对账时被服务器数据替换
   */
  function touchLastKline() {
    const price = ticker.value?.lastPrice ?? null
    if (price === null) return
    const last = klines.value[klines.value.length - 1]
    if (!last) return

    const step = INTERVAL_SECONDS[klineInterval.value] ?? 60
    const nowSec = Math.floor(Date.now() / 1000)
    if (nowSec >= last.time + step) {
      // 跨周期：追加新蜡烛而非继续改旧蜡烛，避免时间轴长期停滞
      const barTime = (Math.floor(nowSec / step)) * step
      klines.value = [
        ...klines.value.slice(-(320 - 1)),
        { time: barTime, open: price, high: price, low: price, close: price, volume: 0 },
      ]
      return
    }

    // 价格无变化时跳过数组复制（高频静止盘面的主要节省点）
    if (
      last.close === price &&
      last.high >= price &&
      last.low <= price
    ) return

    const updated = {
      ...last,
      close: price,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
    }
    klines.value = [...klines.value.slice(0, -1), updated]
  }

  /* ---------- touchLastKline 节流（尾沿保证静止后收最后一次价） ---------- */
  let lastKlineTouchAt = 0
  let klineTouchTimer: ReturnType<typeof setTimeout> | null = null

  function scheduleTouchLastKline() {
    const now = Date.now()
    const elapsed = now - lastKlineTouchAt
    if (elapsed >= KLINE_TOUCH_THROTTLE_MS) {
      lastKlineTouchAt = now
      touchLastKline()
      return
    }
    if (klineTouchTimer) return
    klineTouchTimer = setTimeout(() => {
      klineTouchTimer = null
      lastKlineTouchAt = Date.now()
      touchLastKline()
    }, KLINE_TOUCH_THROTTLE_MS - elapsed)
  }

  function stopKlineTouchThrottle() {
    if (klineTouchTimer) {
      clearTimeout(klineTouchTimer)
      klineTouchTimer = null
    }
  }

  let klineReconcileAt = 0
  /** 轮询失败退避：连续失败 3 次后跳拍，最长放缓到 8 倍间隔；成功即恢复 */
  let pollFailStreak = 0

  function pollBackoffUntil(): number {
    if (pollFailStreak < 3) return 0
    const multiplier = Math.min(8, 2 ** (pollFailStreak - 2))
    return MARKET_POLL_INTERVAL_MS * multiplier
  }

  function startPolling() {
    if (pollTimer) return
    // 进入页面立即安排一次对账，之后按固定节拍补齐服务器端蜡烛
    klineReconcileAt = Date.now() + KLINE_RECONCILE_MS
    let lastTickAt = Date.now()
    pollTimer = setInterval(() => {
      // 页面不可见时跳过本轮，避免后台空转与请求堆积
      if (typeof document !== 'undefined' && document.hidden) return
      // 失败退避：跳拍不发请求
      const backoff = pollBackoffUntil()
      if (backoff > 0 && Date.now() - lastTickAt < backoff) return
      lastTickAt = Date.now()
      const currentSymbol = symbol.value
      loadingTicker.value = true
      loadingOrderBook.value = true
      if (Date.now() >= klineReconcileAt) {
        klineReconcileAt = Date.now() + KLINE_RECONCILE_MS
        void fetchKlines(klineInterval.value)
      }
      // WS 在线时成交由推送驱动，轮询只负责行情 + 盘口
      const tradesTask: Promise<Trade[]> | null =
        wsStatus.value !== 'connected' ? getRecentTrades(currentSymbol, RECENT_TRADES_LIMIT) : null
      Promise.allSettled([
        getTicker(currentSymbol),
        getOrderBook(currentSymbol),
        tradesTask,
      ] as const).then(async ([tickerRes, bookRes, tradesRes]) => {
        if (currentSymbol !== symbol.value) return
        // Mock 兜底仅限开发环境；生产失败保留旧数据并进入错误态
        const mockOk = isBypassEnabled()
        if (tickerRes.status === 'fulfilled') {
          applyTicker(tickerRes.value.ticker)
        } else if (mockOk) {
          console.warn('[marketStream] 行情轮询失败，Mock 兜底', tickerRes.reason)
          const mock = await mockFallback((m) => m.createMockTicker(currentSymbol, ticker.value?.lastPrice ?? undefined))
          if (mock !== null) applyTicker(mock)
        } else {
          console.warn('[marketStream] 行情轮询失败', tickerRes.reason)
        }
        if (bookRes.status === 'fulfilled') {
          const res = bookRes.value
          orderBook.value = { symbol: res.symbol, asks: res.asks, bids: res.bids, timestamp: res.timestamp }
        } else if (mockOk) {
          console.warn('[marketStream] 盘口轮询失败，Mock 兜底', bookRes.reason)
          const mock = await mockFallback((m) => m.createMockOrderBook(currentSymbol, ticker.value?.lastPrice ?? undefined))
          if (mock !== null) orderBook.value = mock
        } else {
          console.warn('[marketStream] 盘口轮询失败', bookRes.reason)
        }
        if (tradesRes.status === 'fulfilled') {
          const list = tradesRes.value
          if (list) {
            recentTrades.value = list
            const seqs = list.map((t) => Number(t.id)).filter((n) => Number.isFinite(n))
            lastTradeId = seqs.length > 0 ? Math.max(lastTradeId, ...seqs) : lastTradeId
          }
        } else if (tradesTask !== null && mockOk) {
          console.warn('[marketStream] 成交轮询失败，Mock 兜底', tradesRes.reason)
          const mock = await mockFallback((m) => m.createMockTrades(currentSymbol, RECENT_TRADES_LIMIT, ticker.value?.lastPrice ?? undefined))
          if (mock !== null) {
            recentTrades.value = mock
            const seqs = mock.map((t) => Number(t.id)).filter((n) => Number.isFinite(n))
            lastTradeId = seqs.length > 0 ? Math.max(lastTradeId, ...seqs) : lastTradeId
          }
        } else if (tradesTask !== null) {
          console.warn('[marketStream] 成交轮询失败', tradesRes.reason)
        }
        const hadFailure = tickerRes.status === 'rejected' || bookRes.status === 'rejected' || tradesRes?.status === 'rejected'
        if (hadFailure) pollFailStreak++
        else pollFailStreak = 0
        touchLastKline()
        // 生产环境任一子请求失败都标记错误态；开发环境有 Mock 兜底则视为正常
        error.value = hadFailure && !mockOk ? new Error('market poll failed') : null
      }).finally(() => {
        if (currentSymbol === symbol.value) {
          loadingTicker.value = false
          loadingOrderBook.value = false
        }
      })
    }, MARKET_POLL_INTERVAL_MS)
  }

  function stopPolling() {
    stopPump()
    stopKlineTouchThrottle()
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
    ws?.close()
    ws = null
    wsStatus.value = 'disconnected'
  }

  /**
   * 切换交易对：停止轮询/WS 并清空全部市场状态。
   * 调用方需随后重新调用 init() 拉取新交易对数据并重启数据流。
   */
  function setSymbol(next: string) {
    if (next === symbol.value) return
    stopPolling()
    symbol.value = next
    ticker.value = null
    klines.value = []
    orderBook.value = emptyOrderBook(next)
    recentTrades.value = []
    lastTradeId = 0
    openOrders.value = []
    historyOrders.value = []
    historyTrades.value = []
    error.value = null
    klineReqSeq++
  }

  async function init() {
    connectWs()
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
    klineVersion,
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
    wsStatus,
    lastPrice,
    isUp,
    hasError,
    error,
    balanceOf,
    fetchTicker,
    fetchKlines,
    fetchOrderBook,
    fetchOrders,
    touchLastKline,
    startPolling,
    stopPolling,
    setSymbol,
    init,
  }
}
