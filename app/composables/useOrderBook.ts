import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import type { OrderBook, OrderBookView } from '@/types/market'
import { PRICE_PRECISION_STEPS } from '@/utils/precision'

const ROW_HEIGHT = 26
const MID_PRICE_HEIGHT = 52
const MID_PRICE_HEIGHT_BASE = 30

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
  /** 价格精度（小数位数），可切换 0.1 / 0.01 / 0.001 */
  const precision = ref(1)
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
    const askMax = asks.value.reduce((m, r) => Math.max(m, r.total), 0)
    const bidMax = bids.value.reduce((m, r) => Math.max(m, r.total), 0)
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
    if (mode.value === 'all') {
      const usable = Math.max(0, el.clientHeight - midHeight.value)
      visibleRows.value = Math.max(1, Math.floor(usable / 2 / ROW_HEIGHT))
    } else {
      visibleRows.value = Math.max(1, Math.floor(el.clientHeight / ROW_HEIGHT))
    }
  }

  let observer: ResizeObserver | null = null

  onMounted(() => {
    updateVisibleRows()
    observer = new ResizeObserver(updateVisibleRows)
    if (bookBodyEl.value) observer.observe(bookBodyEl.value)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
  })

  watch(mode, () => updateVisibleRows())
  watch(markPrice, () => updateVisibleRows(), { flush: 'post' })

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