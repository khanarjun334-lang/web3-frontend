import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  cancelAllOrders as apiCancelAllOrders,
  cancelOrder as apiCancelOrder,
  createOrder as apiCreateOrder,
  getOpenOrders,
  getOrderHistory,
  getTicker,
} from '@/api/trading'
import { apiErrorI18nKey } from '@/api/http'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { useMarket } from '@/composables/useMarket'
import { useToastStore } from './toast'
import type { Order, SubmitOrderPayload } from '@/types/order'

export const useTradingStore = defineStore('trading', () => {
  const toast = useToastStore()
  const submitting = ref(false)

  function t(key: string, params?: Record<string, unknown>): string {
    return String(useNuxtApp().$i18n.t(key, params ?? {}))
  }

  /** 把后端错误码渲染成面向用户的文案（未激活/等级不足等按文档引导，不暴露内部服务名） */
  function toastApiError(error: unknown) {
    const key = apiErrorI18nKey(error)
    toast.push(t(key), 'error')
  }

  const stream = useMarket({
    symbol: DEFAULT_SYMBOL,
    loadTicker: async (symbol) => {
      const res = await getTicker(symbol)
      return res.ticker
    },
    loadOrders: async (symbol) => {
      const [open, history] = await Promise.all([getOpenOrders(symbol), getOrderHistory(symbol)])
      return {
        openOrders: open,
        historyOrders: history.orders,
        historyTrades: history.trades,
      }
    },
  })

  /** 切换当前交易对（清空状态并停止轮询，随后由调用方重新 init） */
  function switchSymbol(symbol: string) {
    stream.setSymbol(symbol)
  }

  /** 提交现货订单：限价单进入「当前委托」，市价单立即成交进入「历史委托」 */
  async function submitOrder(payload: SubmitOrderPayload): Promise<boolean> {
    if (submitting.value) return false
    submitting.value = true
    try {
      const order = await apiCreateOrder({ ...payload, market: 'spot' })
      if (order.status === 'open') {
        // shallowRef 数据层：整组替换触发更新，禁止 unshift/push 原地变更
        stream.openOrders.value = [order, ...stream.openOrders.value]
      } else {
        stream.historyOrders.value = [order, ...stream.historyOrders.value]
        // fee 由服务端成交记录回拉为准，本地不估算（费率随等级变化）
        stream.historyTrades.value = [
          {
            id: order.id,
            price: order.price,
            amount: order.amount,
            side: order.side,
            market: 'spot',
            time: order.createdAt,
            fee: undefined,
          },
          ...stream.historyTrades.value,
        ]
        // 后台刷新一次以获取真实 fee
        void stream.fetchOrders()
      }
      toast.push(t('trading.orderSubmitted'), 'success')
      return true
    } catch (e) {
      // 后端错误码（未激活/等级不足/校验失败等）统一映射为引导型文案
      toastApiError(e)
      return false
    } finally {
      submitting.value = false
    }
  }

  async function cancelOrder(orderId: string): Promise<boolean> {
    const target = stream.openOrders.value.find((o) => o.id === orderId)
    if (!target) return false
    try {
      await apiCancelOrder(orderId)
      const cancelled: Order = { ...target, status: 'cancelled' }
      stream.openOrders.value = stream.openOrders.value.filter((o) => o.id !== orderId)
      stream.historyOrders.value = [cancelled, ...stream.historyOrders.value]
      toast.push(t('trading.orders.cancelledOne'), 'info')
      return true
    } catch (e) {
      toastApiError(e)
      return false
    }
  }

  /**
   * 撤销当前用户全部未成交委托（跨市场）。
   * 二次确认由调用方 UI 负责；返回撤销数量。
   * 不再依赖本地缓存判空，刷新后无缓存但服务端有单也需发请求。
   */
  async function cancelAllOrders(): Promise<number> {
    try {
      const count = await apiCancelAllOrders()
      stream.openOrders.value = []
      // 撤单后委托状态以服务端为准：同步拉取避免与乐观更新竞态
      await stream.fetchOrders()
      toast.push(t('trading.orders.cancelledCount', { count }), 'info')
      return count
    } catch (e) {
      toastApiError(e)
      return 0
    }
  }

  return {
    ...stream,
    submitting,
    submitOrder,
    cancelOrder,
    cancelAllOrders,
    switchSymbol,
  }
})
