import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getFuturesPositions } from '@/api/futures'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from './toast'
import type { FuturesAccountSummary, FuturesPosition } from '@/types/futures'

/**
 * 合约 store（诚实占位版）。
 *
 * 后端合约接口未上线，因此：
 * - 行情（K线/盘口/成交/标记价）：**没有数据源**。绝不借用现货接口的数据冒充，
 *   终端各数据区呈现「暂未接入」空态（见 FuturesTerminal 的占位卡）。
 * - 仓位/下单：契约占位（空态 / not_implemented 提示）。
 * 后端就绪日：在此接入合约行情与私有接口，组件层零改动。
 */
export const useFuturesStore = defineStore('futures', () => {
  const toast = useToastStore()
  const submitting = ref(false)

  /** 合约 symbol（路由驱动；不再持有任何行情数据流） */
  const symbol = ref(DEFAULT_SYMBOL)

  /** 行情占位：统一为 null，由终端渲染 '--' / 空态 */
  const lastPrice = computed(() => null)

  /** 仓位（契约占位）：后端就绪前恒为空态 */
  const positions = ref<FuturesPosition[]>([])

  /** 合约账户摘要（契约占位）：后端接入前权益/可用为 0 */
  const accountSummary = ref<FuturesAccountSummary>({
    equity: 0,
    available: 0,
    unrealizedPnl: 0,
  })

  async function fetchPositions() {
    if (!useAuthStore().isAuthenticated) return
    try {
      positions.value = await getFuturesPositions()
    } catch {
      // 占位接口静默失败，面板呈现空态
    }
  }

  /** 切换当前合约（路由已驱动 symbol，此处仅对齐内部状态） */
  function switchSymbol(next: string) {
    symbol.value = next
  }

  /**
   * 合约下单（占位）：后端未实现，toast 引导「即将上线」。
   * 入参按 FuturesOrderPayload 契约对齐，接入日替换为 submitFuturesOrder。
   */
  async function submitOrder(_payload: {
    symbol: string
    side: 'buy' | 'sell'
    orderType: 'limit' | 'market'
    price: number | null
    amount: number
    leverage: number
    takeProfit: number | null
    stopLoss: number | null
  }): Promise<boolean> {
    if (submitting.value) return false
    submitting.value = true
    try {
      toast.push(String(useNuxtApp().$i18n.t('errors.futuresNotImplemented')), 'warning')
      return false
    } finally {
      submitting.value = false
    }
  }

  return {
    symbol,
    lastPrice,
    positions,
    accountSummary,
    submitting,
    fetchPositions,
    switchSymbol,
    submitOrder,
  }
})
