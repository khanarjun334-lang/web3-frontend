import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { usePrecision } from './usePrecision'

describe('usePrecision', () => {
  it('根据参考价推断展示精度（响应式）', () => {
    const price = ref<number | null>(65320.5)
    const { digits } = usePrecision(price)
    expect(digits.value).toBe(1)
    price.value = 99.9
    expect(digits.value).toBe(2)
    price.value = null
    expect(digits.value).toBe(2)
  })

  it('支持 getter 形式入参', () => {
    const state = { lastPrice: 50000 }
    const { digits } = usePrecision(() => state.lastPrice)
    expect(digits.value).toBe(1)
  })

  it('暴露精度档位选项与换算函数', () => {
    const { options, stepFor, stepLabel } = usePrecision(null)
    expect(options).toHaveLength(3)
    expect(stepFor(2)).toBe(0.01)
    expect(stepLabel(2)).toBe('0.01')
  })
})