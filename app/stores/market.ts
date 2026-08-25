import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { getMarkets } from '@/api/trading'
import type { MarketSummary } from '@/api/adapters'

export type { MarketSummary as MarketMeta }

/**
 * 市场 store（单例）：当前选中的交易对与市场列表。
 * 市场集合来自公开接口 GET /api/exchange/public/markets（动态数据，禁止硬编码）；
 * 行情数据本身由 composables/useMarket 按 symbol 创建，不在此处缓存。
 */
export const useMarketStore = defineStore('market', () => {
  const activeSymbol = ref<string>(DEFAULT_SYMBOL)
  /** null 表示尚未加载 */
  const markets = ref<MarketSummary[] | null>(null)
  const loading = ref(false)

  const marketList = computed<MarketSummary[]>(() => markets.value ?? [])

  async function fetchMarkets() {
    if (loading.value) return
    loading.value = true
    try {
      markets.value = await getMarkets()
    } finally {
      loading.value = false
    }
  }

  function setActiveSymbol(symbol: string) {
    activeSymbol.value = symbol
  }

  return { activeSymbol, markets: marketList, loading, fetchMarkets, setActiveSymbol }
})
