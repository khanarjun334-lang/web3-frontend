import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getTicker, getOrderHistory } from '@/api/trading'
import { getFuturesPositions } from '@/api/futures'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { useMarket } from '@/composables/useMarket'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from './toast'
import type { FuturesPosition } from '@/types/futures'

/**
 * 合约终端 store。
 * - 公开行情（tickers/klines/盘口/成交/历史）复用 useMarket 真实数据管线
 * - 仓位为契约占位：后端未实现，接口层返回空态；未登录不发私有请求
 */
export const useFuturesStore = defineStore('futures', () => {
  const toast = useToastStore()
  const submitting = ref(false)

  const stream = useMarket({
    symbol: DEFAULT_SYMBOL,
    loadTicker: async (symbol) => {
      const res = await getTicker(symbol)
      return res.ticker
    },
    loadOrders: async (symbol) => {
      // 合约页不显示现货挂单；历史委托/成交走真实接口
      const history = await getOrderHistory(symbol)
      return {
        openOrders: [],
        historyOrders: history.orders,
        historyTrades: history.trades,
      }
    },
  })

  /** 仓位（契约占位）：后端就绪前恒为空态 */
  const positions = ref<FuturesPosition[]>([])

  async function fetchPositions() {
    if (!useAuthStore().isAuthenticated) return
    try {
      positions.value = await getFuturesPositions()
    } catch {
      // 占位接口静默失败，面板呈现空态
    }
  }

  /** 切换当前合约 */
  function switchSymbol(symbol: string) {
    stream.setSymbol(symbol)
  }

  /**
   * 合约下单（占位）：后端未实现，toast 引导「即将上线」。
   * 入参已按 FuturesOrderPayload 契约对齐，接入日替换为 submitFuturesOrder。
   */
  async function submitOrder(_payload: {
    symbol: string
    side: 'buy' | 'sell'
    orderType: 'limit' | 'market'
    price: number | null
    amount: number
    leverage: number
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
    ...stream,
    positions,
    submitting,
    fetchPositions,
    switchSymbol,
    submitOrder,
  }
})
