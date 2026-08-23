import { describe, expect, it } from 'vitest'
import {
  APP_NAME,
  BASE_ASSET,
  DEFAULT_SYMBOL,
  MAX_TOASTS,
  QUOTE_ASSET,
  SUPPORTED_SYMBOLS,
} from './constants'

describe('constants', () => {
  it('默认交易对为 BTCUSDT 且为当前唯一支持', () => {
    expect(DEFAULT_SYMBOL).toBe('BTCUSDT')
    expect(SUPPORTED_SYMBOLS).toContain(DEFAULT_SYMBOL)
    expect(SUPPORTED_SYMBOLS).toHaveLength(1)
  })

  it('基准/计价币拼接即默认交易对', () => {
    expect(`${BASE_ASSET}${QUOTE_ASSET}`).toBe(DEFAULT_SYMBOL)
  })

  it('应用名与 Toast 上限有默认值', () => {
    expect(APP_NAME).toBeTruthy()
    expect(MAX_TOASTS).toBeGreaterThan(0)
  })
})