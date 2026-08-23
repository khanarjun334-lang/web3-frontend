import { describe, expect, it } from 'vitest'
import { formatAmount, formatPercent, formatPrice, formatTime } from './format'

describe('format utils', () => {
  it('formatPrice 千分位 + 固定小数位', () => {
    expect(formatPrice(65320.5, 1)).toBe('65,320.5')
    expect(formatPrice(0.1234, 2)).toBe('0.12')
    expect(formatPrice(null)).toBe('--')
    expect(formatPrice(undefined)).toBe('--')
  })

  it('formatAmount 动态小数位（最多指定位数）', () => {
    expect(formatAmount(0.452, 3)).toBe('0.452')
    expect(formatAmount(12900.9, 4)).toBe('12,900.9')
    expect(formatAmount(NaN)).toBe('--')
  })

  it('formatPercent 正数带 + 号', () => {
    expect(formatPercent(2.5)).toBe('+2.50%')
    expect(formatPercent(-1.25)).toBe('-1.25%')
  })

  it('formatTime 输出 MM-DD HH:mm:ss', () => {
    // 2024-01-02 03:04:05 UTC+8 -> 本地时间戳
    const ts = new Date(2024, 0, 2, 3, 4, 5).getTime()
    expect(formatTime(ts)).toBe('01-02 03:04:05')
  })
})