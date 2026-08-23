import { useFuturesStore } from '@/stores/futures'
import { useTradingStore } from '@/stores/trading'
import type { Market } from '@/types/market'

/**
 * 交易操作 hook：按市场分发到现货 / 合约 store。
 * 组件无需感知 store 细节，通过 useTrading(market).submitOrder(...) 等统一入口操作。
 */
export function useTrading(market: Market = 'spot') {
  return market === 'futures' ? useFuturesStore() : useTradingStore()
}