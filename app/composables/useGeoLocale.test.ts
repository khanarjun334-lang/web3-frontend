import { describe, expect, it, vi } from 'vitest'
import { countryToLocale, detectByBrowser } from './useGeoLocale'

describe('useGeoLocale', () => {
  describe('countryToLocale', () => {
    it('maps Chinese regions to zh', () => {
      expect(countryToLocale('CN')).toBe('zh')
      expect(countryToLocale('HK')).toBe('zh')
      expect(countryToLocale('MO')).toBe('zh')
      expect(countryToLocale('TW')).toBe('zh')
      expect(countryToLocale('SG')).toBe('zh')
    })

    it('maps other regions to en', () => {
      expect(countryToLocale('US')).toBe('en')
      expect(countryToLocale('JP')).toBe('en')
      expect(countryToLocale(null)).toBe('en')
    })
  })

  describe('detectByBrowser', () => {
    it('detects zh from Chinese browser language', () => {
      const original = navigator.language
      vi.stubGlobal('navigator', { language: 'zh-CN' })
      expect(detectByBrowser()).toBe('zh')
      vi.stubGlobal('navigator', { language: original })
    })

    it('falls back to en for non-Chinese language', () => {
      const original = navigator.language
      vi.stubGlobal('navigator', { language: 'en-US' })
      expect(detectByBrowser()).toBe('en')
      vi.stubGlobal('navigator', { language: original })
    })
  })
})
