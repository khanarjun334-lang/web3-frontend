import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useToastStore } from './toast'

export interface LeveragePosition {
  id: string
  symbol: string
  side: 'long' | 'short'
  leverage: number
  margin: number
  entry: number
  mark: number
  pnl: number
  roe: number
}

function loadPositions(): LeveragePosition[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem('mock:leveragePositions')
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

export const useMockLeverageStore = defineStore('mockLeverage', () => {
  const toast = useToastStore()
  const positions = ref<LeveragePosition[]>(loadPositions())
  const submitting = ref(false)

  const hasPositions = computed(() => positions.value.length > 0)

  function persist() {
    localStorage.setItem('mock:leveragePositions', JSON.stringify(positions.value))
  }

  async function openPosition(p: Omit<LeveragePosition, 'id' | 'pnl' | 'roe' | 'mark' | 'entry'> & { price: number }) {
    if (submitting.value) return false
    submitting.value = true
    await new Promise((r) => setTimeout(r, 600))
    const id = Date.now().toString(36)
    const mark = p.price
    const pnl = 0
    const roe = 0
    positions.value = [{ id, symbol: p.symbol, side: p.side, leverage: p.leverage, margin: p.margin, entry: p.price, mark, pnl, roe }, ...positions.value]
    persist()
    submitting.value = false
    toast.push('杠杆仓位已创建（本地模拟）', 'success')
    return true
  }

  function closePosition(id: string) {
    positions.value = positions.value.filter((p) => p.id !== id)
    persist()
    toast.push('仓位已平仓（本地模拟）', 'info')
  }

  function tick(markPrice: number) {
    // 随标记价刷新浮动盈亏（前端演示）
    positions.value = positions.value.map((p) => {
      const diff = p.side === 'long' ? markPrice - p.entry : p.entry - markPrice
      const pnl = diff * (p.margin * p.leverage / p.entry)
      const roe = p.margin ? (pnl / p.margin) * 100 : 0
      return { ...p, mark: markPrice, pnl: Math.round(pnl * 100) / 100, roe: Math.round(roe * 100) / 100 }
    })
  }

  return { positions, hasPositions, submitting, openPosition, closePosition, tick }
})
