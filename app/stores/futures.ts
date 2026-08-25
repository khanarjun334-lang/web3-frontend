import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  cancelFuturesOrder,
  closePosition as apiClosePosition,
  createFuturesOrder,
  getFuturesOpenOrders,
  getFuturesOrderHistory,
  getFuturesPositions,
  getFuturesTicker,
  setFuturesLeverage,
  setFuturesMarginMode,
} from '@/api/futures'
import { useMarket } from '@/composables/useMarket'
import { buildMockPosition } from '@/mock/positions'
import { round } from '@/utils/precision'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { useToastStore } from './toast'
import type { Order, OrderSide, OrderType } from '@/types/order'
import type { MarginMode, Position, PositionSide } from '@/types/position'

const MAX_LEVERAGE = 50

export const useFuturesStore = defineStore('futures', () => {
  const toast = useToastStore()

  const markPrice = ref<number | null>(null)
  const indexPrice = ref<number | null>(null)
  const fundingRate = ref<number | null>(null)
  const nextFundingTime = ref<number | null>(null)
  const positions = ref<Position[]>([])
  /** 本次会话累计已实现盈亏（全平后仓位被移除，盈亏保留在此处不丢失） */
  const sessionRealizedPnl = ref(0)
  const leverage = ref(10)
  const marginMode = ref<MarginMode>('isolated')
  const submitting = ref(false)

  /** 根据标记价刷新所有持仓的未实现盈亏 */
  function refreshPositionPnl() {
    const mark = markPrice.value
    if (mark === null) return
    for (const p of positions.value) {
      p.markPrice = mark
      p.unrealizedPnl = round(
        p.side === 'long' ? (mark - p.entryPrice) * p.size : (p.entryPrice - mark) * p.size,
        2,
      )
      p.unrealizedPnlPercent = round(
        p.side === 'long'
          ? ((mark - p.entryPrice) / p.entryPrice) * p.leverage * 100
          : ((p.entryPrice - mark) / p.entryPrice) * p.leverage * 100,
        2,
      )
    }
  }

  const stream = useMarket({
    symbol: DEFAULT_SYMBOL,
    loadTicker: async (symbol) => {
      const res = await getFuturesTicker(symbol)
      markPrice.value = res.markPrice
      indexPrice.value = res.indexPrice
      fundingRate.value = res.fundingRate
      nextFundingTime.value = res.nextFundingTime
      return res.ticker
    },
    onTicker: () => refreshPositionPnl(),
    loadOrders: async (symbol) => {
      const [open, history] = await Promise.all([getFuturesOpenOrders(symbol), getFuturesOrderHistory(symbol)])
      return {
        openOrders: open,
        historyOrders: history.orders,
        historyTrades: history.trades,
      }
    },
    // 合约暂无后端端点：启用 mock 价格引擎与本地成交模拟
    simulate: true,
  })

  /** 切换当前交易对（清空状态并停止轮询，随后由调用方重新 init） */
  function switchSymbol(symbol: string) {
    stream.setSymbol(symbol)
  }

  async function fetchPositions() {
    positions.value = await getFuturesPositions(stream.symbol.value)
    refreshPositionPnl()
  }

  async function setLeverage(lev: number): Promise<boolean> {
    const clamped = Math.min(Math.max(1, Math.floor(lev)), MAX_LEVERAGE)
    try {
      await setFuturesLeverage(DEFAULT_SYMBOL, clamped)
      leverage.value = clamped
      return true
    } catch {
      toast.push('Demo：杠杆调整失败，请重试', 'error')
      return false
    }
  }

  async function setMarginMode(mode: MarginMode): Promise<boolean> {
    try {
      await setFuturesMarginMode(DEFAULT_SYMBOL, mode)
      marginMode.value = mode
      return true
    } catch {
      toast.push('Demo：保证金模式切换失败，请重试', 'error')
      return false
    }
  }

  /** 提交合约开仓订单：市价单立即成交并入持仓，限价单进入当前委托 */
  async function submitOrder(payload: {
    symbol: string
    side: OrderSide
    type: OrderType
    price: number
    amount: number
    leverage: number
    marginMode: MarginMode
  }): Promise<boolean> {
    if (submitting.value) return false
    submitting.value = true
    try {
      const order = await createFuturesOrder(payload)
      if (order.status === 'open') {
        stream.openOrders.value.unshift(order)
      } else {
        stream.historyOrders.value.unshift(order)
        stream.historyTrades.value.unshift({
          id: order.id,
          price: order.price,
          amount: order.amount,
          side: order.side,
          market: 'futures',
          time: order.createdAt,
          fee: round(order.price * order.amount * 0.0005, 2),
        })
        applyFilledOrder(order, payload)
      }
      toast.push('Demo：合约订单提交成功', 'success')
      return true
    } catch {
      toast.push('Demo：合约订单提交失败，请重试', 'error')
      return false
    } finally {
      submitting.value = false
    }
  }

  /** 市价单成交后合并/开立持仓（同市场同方向同保证金模式加仓取加权均价） */
  function applyFilledOrder(
    order: Order,
    payload: { side: OrderSide; leverage: number; marginMode: MarginMode },
  ) {
    const posSide: PositionSide = payload.side === 'buy' ? 'long' : 'short'
    const existing = positions.value.find(
      (p) => p.symbol === order.symbol && p.side === posSide && p.marginMode === payload.marginMode,
    )
    if (existing) {
      // 先更新杠杆，再用新杠杆计算保证金，保证两者一致
      existing.leverage = payload.leverage
      const newSize = round(existing.size + order.amount, 4)
      existing.entryPrice = round(
        (existing.entryPrice * existing.size + order.price * order.amount) / newSize,
        2,
      )
      existing.size = newSize
      existing.margin = round((newSize * existing.entryPrice) / existing.leverage, 2)
    } else {
      positions.value.push(
        buildMockPosition({
          symbol: order.symbol,
          side: posSide,
          size: order.amount,
          entryPrice: order.price,
          leverage: payload.leverage,
          marginMode: payload.marginMode,
        }),
      )
    }
    refreshPositionPnl()
  }

  /** 平仓委托：市价单立即成交（减少/关闭对应持仓），限价单进入当前委托 */
  async function submitCloseOrder(payload: {
    symbol: string
    side: OrderSide
    type: OrderType
    price: number
    amount: number
  }): Promise<boolean> {
    if (submitting.value) return false
    submitting.value = true
    try {
      const order = await createFuturesOrder(payload)
      if (order.status === 'open') {
        stream.openOrders.value.unshift(order)
      } else {
        stream.historyOrders.value.unshift(order)
        stream.historyTrades.value.unshift({
          id: order.id,
          price: order.price,
          amount: order.amount,
          side: order.side,
          market: 'futures',
          time: order.createdAt,
          fee: round(order.price * order.amount * 0.0005, 2),
        })
        reducePosition(payload.symbol, payload.side, order.amount)
      }
      toast.push('Demo：平仓委托提交成功', 'success')
      return true
    } catch {
      toast.push('Demo：平仓失败，请重试', 'error')
      return false
    } finally {
      submitting.value = false
    }
  }

  /**
   * 市价平仓成交：减少对应方向持仓，数量不足则全部平掉；
   * 平仓盈亏（含部分平仓）一律累计进仓位已实现盈亏与会话已实现盈亏。
   */
  function reducePosition(symbol: string, side: OrderSide, amount: number) {
    const posSide: PositionSide = side === 'sell' ? 'long' : 'short'
    const pos = positions.value.find((p) => p.symbol === symbol && p.side === posSide)
    if (!pos) return
    const closedQty = Math.min(amount, pos.size)
    const mark = pos.markPrice || pos.entryPrice
    const closedPnl = round(
      (pos.side === 'long' ? mark - pos.entryPrice : pos.entryPrice - mark) * closedQty,
      2,
    )
    const rest = round(pos.size - amount, 4)
    sessionRealizedPnl.value = round(sessionRealizedPnl.value + closedPnl, 2)
    pos.realizedPnl = round(pos.realizedPnl + closedPnl, 2)
    if (rest <= 0.000001) {
      positions.value = positions.value.filter((p) => p.id !== pos.id)
    } else {
      pos.size = rest
      pos.margin = round((rest * pos.entryPrice) / pos.leverage, 2)
    }
    refreshPositionPnl()
  }

  async function closePosition(positionId: string): Promise<boolean> {
    const target = positions.value.find((p) => p.id === positionId)
    if (!target) return false
    try {
      await apiClosePosition(positionId)
      // 一键平仓按当前标记价全平：浮动盈亏落袋为已实现盈亏
      const mark = target.markPrice || target.entryPrice
      const closePnl = round(
        (target.side === 'long'
          ? mark - target.entryPrice
          : target.entryPrice - mark) *
          target.size +
          target.realizedPnl,
        2,
      )
      sessionRealizedPnl.value = round(sessionRealizedPnl.value + closePnl, 2)
      positions.value = positions.value.filter((p) => p.id !== positionId)
      toast.push('Demo：仓位已平仓', 'info')
      return true
    } catch {
      toast.push('Demo：平仓失败，请重试', 'error')
      return false
    }
  }

  async function cancelOrder(orderId: string): Promise<boolean> {
    const target = stream.openOrders.value.find((o) => o.id === orderId)
    if (!target) return false
    try {
      await cancelFuturesOrder(orderId)
      target.status = 'cancelled'
      stream.openOrders.value = stream.openOrders.value.filter((o) => o.id !== orderId)
      stream.historyOrders.value.unshift({ ...target })
      toast.push('Demo：委托已撤销', 'info')
      return true
    } catch {
      toast.push('Demo：撤销失败，请重试', 'error')
      return false
    }
  }

  async function init() {
    await Promise.allSettled([stream.init(), fetchPositions()])
  }

  return {
    ...stream,
    markPrice,
    indexPrice,
    fundingRate,
    nextFundingTime,
    positions,
    sessionRealizedPnl,
    leverage,
    marginMode,
    submitting,
    init,
    fetchPositions,
    setLeverage,
    setMarginMode,
    refreshPositionPnl,
    submitOrder,
    submitCloseOrder,
    reducePosition,
    closePosition,
    cancelOrder,
    switchSymbol,
  }
})
