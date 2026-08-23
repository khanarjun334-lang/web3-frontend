import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { MAX_TOASTS, TOAST_DURATION_MS } from '@/utils/constants'
import { useToastStore } from './toast'

describe('toast store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('超过上限时只保留最新 MAX_TOASTS 条', () => {
    const toast = useToastStore()
    for (let i = 0; i < MAX_TOASTS + 2; i++) {
      toast.push(`message-${i}`)
    }
    expect(toast.items).toHaveLength(MAX_TOASTS)
    expect(toast.items.at(-1)?.message).toBe(`message-${MAX_TOASTS + 1}`)
  })

  it('到达时长后自动移除', () => {
    const toast = useToastStore()
    toast.push('hi')
    expect(toast.items).toHaveLength(1)

    vi.advanceTimersByTime(TOAST_DURATION_MS + 1)
    expect(toast.items).toHaveLength(0)
  })

  it('remove 可手动移除指定条目', () => {
    const toast = useToastStore()
    toast.push('a')
    toast.push('b')
    const first = toast.items[0]!
    toast.remove(first.id)
    expect(toast.items.map((t) => t.message)).toEqual(['b'])
  })
})
