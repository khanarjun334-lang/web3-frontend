import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import type { OrderBook, OrderBookView } from '@/types/market'
import { PRICE_PRECISION_STEPS } from '@/utils/precision'

const ROW_HEIGHT = 24
const MID_PRICE_HEIGHT = 52
const MID_PRICE_HEIGHT_BASE = 30
/** 可见行数硬上限：防止过渡状态下误测出的超大容器高度导致面板溢出 */
const MAX_VISIBLE_ROWS = 40

/** 盘口三种视图（参考 Bitunix）：合盘 / 买盘 / 卖盘 */
type BookMode = 'all' | 'asks' | 'bids'

/**
 * 订单簿 hook：数据层始终持有全量盘口，渲染层按可视窗口切片。
 * 行数通过 ResizeObserver 实时测量容器高度动态计算，窗口变化自动重排。
 * 封装 OrderBook.vue 的全部视图状态与切片逻辑，组件脚本只负责展示。
 */
export function useOrderBook(orderBook: Ref<OrderBook>, markPrice: Ref<number | null | undefined>) {
  const mode = ref<BookMode>('all')
  const view = ref<OrderBookView>('amount')
  /** 价格精度（小数位数），默认 2 档，低价币用户可切到 5/6 */
  const precision = ref(2)
  const bookBodyEl = ref<HTMLElement | null>(null)
  const visibleRows = ref(10)

  /** 盘口可切换的精度档位（与全站精度策略一致） */
  const PRICE_OPTIONS = PRICE_PRECISION_STEPS

  const asks = computed(() => orderBook.value.asks)
  const bids = computed(() => orderBook.value.bids)

  /**
   * 渲染层切片：只取可视窗口（最佳档位优先），行数随容器高度动态变化。
   * 卖盘取 best ask（最低卖价）附近一档，再倒序为「高→低」，
   * 使最靠近中间价的卖价落在底部、紧贴中间价，与买盘交接自然。
   * 买盘保持「高→低」（best bid 在最上方），同样紧贴中间价。
   */
  const displayAsks = computed(() => [...asks.value.slice(0, visibleRows.value)].reverse())
  const displayBids = computed(() => bids.value.slice(0, visibleRows.value))

  const maxTotal = computed(() => {
    const askMax = displayAsks.value.reduce((m, r) => Math.max(m, r.total), 0)
    const bidMax = displayBids.value.reduce((m, r) => Math.max(m, r.total), 0)
    return Math.max(askMax, bidMax, 1)
  })

  const priceDigits = computed(() => precision.value)

  const midHeight = computed(() =>
    markPrice.value != null ? MID_PRICE_HEIGHT : MID_PRICE_HEIGHT_BASE,
  )

  function depthPct(total: number): string {
    return `${Math.min(100, (total / maxTotal.value) * 100)}%`
  }

  /** 根据实际容器高度动态计算可见行数（合盘时中间价占一定高度，其余高度买卖盘各一半） */
  function updateVisibleRows() {
    const el = bookBodyEl.value
    if (!el) return
    const height = el.clientHeight
    // 过渡帧里可能读到 0 或异常值：跳过本轮，等待下一次有效测量
    if (!Number.isFinite(height) || height <= 0) return
    let next: number
    if (mode.value === 'all') {
      const usable = Math.max(0, height - midHeight.value)
      next = Math.min(MAX_VISIBLE_ROWS, Math.max(1, Math.floor(usable / 2 / ROW_HEIGHT)))
    } else {
      next = Math.min(MAX_VISIBLE_ROWS, Math.max(1, Math.floor(height / ROW_HEIGHT)))
    }
    // 防抖：小幅抖动（≤2 行）忽略，避免 height:auto 反馈循环
    if (Math.abs(next - visibleRows.value) <= 2 && next !== 1 && next !== MAX_VISIBLE_ROWS) return
    visibleRows.value = next
  }

  /** rAF 合并多次触发；且保证回调读到的是最终稳定布局的高度 */
  let measureFrame: number | null = null

  function scheduleMeasure() {
    if (measureFrame !== null) cancelAnimationFrame(measureFrame)
    measureFrame = requestAnimationFrame(() => {
      measureFrame = null
      updateVisibleRows()
      // 内容驱动高度的布局（如窄屏单列 height:auto）下，行数变化反过来改变容器高度；
      // 再排一轮测量直至不动点收敛，消除单次测量的时序偏差
      requestAnimationFrame(updateVisibleRows)
    })
  }

  let observer: ResizeObserver | null = null

  function startWatching() {
    stopWatching()
    observer = new ResizeObserver(() => scheduleMeasure())
    if (bookBodyEl.value) observer.observe(bookBodyEl.value)
    // DevTools 开合等场景的最终一帧 resize 落在媒体查询切换与 dvh 重算之后，
    // 监听窗口事件兜底修正观察者可能的漏报
    window.addEventListener('resize', scheduleMeasure)
  }

  function stopWatching() {
    observer?.disconnect()
    observer = null
    window.removeEventListener('resize', scheduleMeasure)
    if (measureFrame !== null) {
      cancelAnimationFrame(measureFrame)
      measureFrame = null
    }
  }

  onMounted(() => {
    updateVisibleRows()
    startWatching()
  })

  onBeforeUnmount(stopWatching)

  // 容器通过 v-if 后挂载时也能被观测到
  watch(bookBodyEl, (el, prev) => {
    if (prev && observer) observer.unobserve(prev)
    if (el && observer) observer.observe(el)
    if (el) scheduleMeasure()
  })

  watch(mode, scheduleMeasure)
  watch(markPrice, scheduleMeasure, { flush: 'post' })

  return {
    mode,
    view,
    precision,
    bookBodyEl,
    visibleRows,
    PRICE_OPTIONS,
    asks,
    bids,
    displayAsks,
    displayBids,
    maxTotal,
    priceDigits,
    midHeight,
    depthPct,
  }
}