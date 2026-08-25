import { describe, expect, it } from 'vitest'
import {
  APP_NAME,
  BASE_ASSET,
  DEFAULT_SYMBOL,
  MAX_TOASTS,
  QUOTE_ASSET,
  isValidSymbolFormat,
} from './constants'

describe('constants', () => {
  it('默认交易对为 BTCUSDT', () => {
    expect(DEFAULT_SYMBOL).toBe('BTCUSDT')
  })

  it('基准/计价币拼接即默认交易对', () => {
    expect(`${BASE_ASSET}${QUOTE_ASSET}`).toBe(DEFAULT_SYMBOL)
  })

  it('应用名与 Toast 上限有默认值', () => {
    expect(APP_NAME).toBeTruthy()
    expect(MAX_TOASTS).toBeGreaterThan(0)
  })
})

describe('isValidSymbolFormat', () => {
  it('放行合法交易对格式', () => {
    expect(isValidSymbolFormat('BTCUSDT')).toBe(true)
    expect(isValidSymbolFormat('ETHUSDC')).toBe(true)
    expect(isValidSymbolFormat('SHIB1000USDT')).toBe(true)
  })

  it('拒绝非法格式', () => {
    expect(isValidSymbolFormat('BTC')).toBe(false)
    expect(isValidSymbolFormat('btcusdt')).toBe(false)
    expect(isValidSymbolFormat('BTC-USDT')).toBe(false)
    expect(isValidSymbolFormat('')).toBe(false)
    expect(isValidSymbolFormat('A'.repeat(21))).toBe(false)
  })
})
