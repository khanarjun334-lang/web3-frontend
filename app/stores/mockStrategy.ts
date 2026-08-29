import { defineStore } from 'pinia'
import { ref } from 'vue'
import { createMockStrategies, type MockStrategy } from '@/mocks/marketMock'
import { useToastStore } from './toast'

function load(): MockStrategy[] {
  if (typeof localStorage === 'undefined') return createMockStrategies()
  try {
    const raw = localStorage.getItem('mock:strategies')
    return raw ? JSON.parse(raw) : createMockStrategies()
  } catch { return createMockStrategies() }
}

export const useMockStrategyStore = defineStore('mockStrategy', () => {
  const toast = useToastStore()
  const strategies = ref<MockStrategy[]>(load())
  const creating = ref(false)

  function persist() {
    localStorage.setItem('mock:strategies', JSON.stringify(strategies.value))
  }

  async function createStrategy(input: Pick<MockStrategy, 'name' | 'type' | 'symbol'>) {
    creating.value = true
    await new Promise((r) => setTimeout(r, 700))
    const s: MockStrategy = {
      id: Date.now().toString(36),
      name: input.name,
      type: input.type,
      symbol: input.symbol,
      status: 'running',
      apr: Math.round((8 + Math.random() * 18) * 10) / 10,
      profit: Math.round((Math.random() * 200 - 20) * 100) / 100,
      createdAt: Date.now(),
    }
    strategies.value = [s, ...strategies.value]
    persist()
    creating.value = false
    toast.push('策略已创建（本地模拟）', 'success')
    return s
  }

  function toggle(id: string) {
    strategies.value = strategies.value.map((s) => s.id === id ? { ...s, status: s.status === 'running' ? 'paused' : 'running' } as MockStrategy : s)
    persist()
  }

  function remove(id: string) {
    strategies.value = strategies.value.filter((s) => s.id !== id)
    persist()
    toast.push('策略已删除', 'info')
  }

  return { strategies, creating, createStrategy, toggle, remove }
})
