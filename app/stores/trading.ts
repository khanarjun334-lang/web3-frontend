import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  cancelOrder as apiCancelOrder,
  createOrder as apiCreateOrder,
  getOpenOrders,
  getRecentTrades,
  getOrderHistory,
  getTicker,
} from '@/api/trading'
import { apiErrorI18nKey } from '@/api/http'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { useMarket } from '@/composables/useMarket'
import { round } from '@/utils/precision'
import { useToastStore } from './toast'
import type { SubmitOrderPayload } from '@/types/order'

export const useTradingStore = defineStore('trading', () => {
  const toast = useToastStore()
  const submitting = ref(false)

  /** 把后端错误码渲染成面向用户的文案（未激活/等级不足等按文档引导，不暴露内部服务名） */
  function toastApiError(error: unknown) {
    const key = apiErrorI18nKey(error)
    const message = String(useNuxtApp().$i18n.t(key))
    toast.push(message, 'error')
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
    // 现货接入真实行情：轮询时从公开成交接口拉取最新成交
    loadRecentTrades: (symbol) => getRecentTrades(symbol, 30),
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
        stream.openOrders.value.unshift(order)
      } else {
        stream.historyOrders.value.unshift(order)
        stream.historyTrades.value.unshift({
          id: order.id,
          price: order.price,
          amount: order.amount,
          side: order.side,
          market: 'spot',
          time: order.createdAt,
          fee: round(order.price * order.amount * 0.001, 2),
        })
      }
      toast.push('Demo：订单提交成功', 'success')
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
      target.status = 'cancelled'
      stream.openOrders.value = stream.openOrders.value.filter((o) => o.id !== orderId)
      stream.historyOrders.value.unshift({ ...target })
      toast.push('Demo：委托已撤销', 'info')
      return true
    } catch (e) {
      toastApiError(e)
      return false
    }
  }

  return {
    ...stream,
    submitting,
    submitOrder,
    cancelOrder,
    switchSymbol,
  }
})
