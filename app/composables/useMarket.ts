import { createMarketStream, type MarketStreamDeps } from './marketStream'

/**
 * 行情 hook：按依赖注入创建市场数据流（行情 / K 线 / 盘口 / 成交 / 账户）。
 * 现货与合约 store 均通过本 hook 获取数据层，业务差异仅体现在 deps 中。
 */
export function useMarket(deps: MarketStreamDeps) {
  return createMarketStream(deps)
}