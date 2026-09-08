import { describe, expect, it } from 'vitest'
import {
  PRICE_PRECISION_STEPS,
  priceDigitsFor,
  priceStepFor,
  priceStepLabel,
  round,
} from './precision'

describe('precision utils', () => {
  it('round 四舍五入到指定小数位', () => {
    expect(round(1.23456, 2)).toBe(1.23)
    expect(round(1.235, 2)).toBe(1.24)
    expect(round(65320.5, 1)).toBe(65320.5)
    expect(round(65320.5, 0)).toBe(65321)
  })

  it('priceStepFor 计算最小价格步进', () => {
    expect(priceStepFor(1)).toBe(0.1)
    expect(priceStepFor(2)).toBe(0.01)
    expect(priceStepFor(3)).toBe(0.001)
  })

  it('priceStepLabel 生成精度档位标签', () => {
    expect(priceStepLabel(1)).toBe('0.1')
    expect(priceStepLabel(2)).toBe('0.01')
    expect(priceStepLabel(3)).toBe('0.001')
  })

  it('priceDigitsFor 按价格量级推断精度', () => {
    expect(priceDigitsFor(65320.5)).toBe(1)
    expect(priceDigitsFor(999.99)).toBe(2)
    expect(priceDigitsFor(null)).toBe(2)
    expect(priceDigitsFor(undefined)).toBe(2)
  })

  it('PRICE_PRECISION_STEPS 覆盖 0~6（低价币到高价币）', () => {
    expect([...PRICE_PRECISION_STEPS]).toEqual([0, 1, 2, 3, 4, 5, 6])
  })
})