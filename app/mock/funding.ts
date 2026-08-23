import type { FuturesTickerPayload } from '@/types/market'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { round } from '@/utils/precision'
import { getLastPrice, getMockTicker } from './market'

/**
 * 永续合约资金费率 Mock。
 * 与现货共用同一行情引擎（getLastPrice），在此基础上衍生标记价/指数价/资金费率。
 */

/** 下一次资金费结算时间：UTC 0/8/16 点（每 8 小时一次） */
export function getNextFundingTime(): number {
  const now = new Date()
  const targets = [0, 8, 16]
  let next = targets.find((h) => h > now.getUTCHours())
  const candidate = new Date(now)
  if (next === undefined) {
    next = 0
    candidate.setUTCDate(candidate.getUTCDate() + 1)
  }
  candidate.setUTCHours(next, 0, 0, 0)
  return candidate.getTime()
}

export function getMockFuturesTicker(symbol = DEFAULT_SYMBOL): FuturesTickerPayload {
  const last = getLastPrice()
  const markPrice = round(last * (1 + (Math.random() - 0.5) * 0.0004), 1)
  const indexPrice = round(last * (1 + (Math.random() - 0.5) * 0.0002), 1)
  const fundingRate = round((0.0001 + Math.random() * 0.0004) * 100, 4) / 100 // 0.01% ~ 0.05%
  return {
    symbol,
    ticker: getMockTicker(symbol),
    markPrice,
    indexPrice,
    fundingRate,
    nextFundingTime: getNextFundingTime(),
  }
}
