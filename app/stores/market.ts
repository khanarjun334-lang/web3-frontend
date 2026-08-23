import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { BASE_ASSET, DEFAULT_SYMBOL, QUOTE_ASSET, SUPPORTED_SYMBOLS } from '@/utils/constants'

export interface MarketMeta {
  symbol: string
  base: string
  quote: string
  /** 展示名称，如 BTC/USDT */
  name: string
}

/**
 * 市场 store（单例）：当前选中的交易对与市场列表。
 * 行情数据本身由 composables/useMarket 按 symbol 创建，不在此处缓存。
 */
export const useMarketStore = defineStore('market', () => {
  const activeSymbol = ref<string>(DEFAULT_SYMBOL)

  const markets = computed<MarketMeta[]>(() =>
    SUPPORTED_SYMBOLS.map((symbol) => ({
      symbol,
      base: BASE_ASSET,
      quote: QUOTE_ASSET,
      name: `${BASE_ASSET}/${QUOTE_ASSET}`,
    })),
  )

  function setActiveSymbol(symbol: string) {
    activeSymbol.value = symbol
  }

  return { activeSymbol, markets, setActiveSymbol }
})