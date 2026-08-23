/** 价格精度工具：所有交易 / 行情组件共享同一套精度策略 */

/** 盘口可切换的精度档位（小数位数），如 [1, 2, 3] 对应 0.1 / 0.01 / 0.001 */
export const PRICE_PRECISION_STEPS = [1, 2, 3] as const

/** 精度档位对应的最小价格步进，如 2 -> 0.01 */
export function priceStepFor(digits: number): number {
  return 1 / 10 ** digits
}

/** 精度档位的展示标签，如 2 -> "0.01" */
export function priceStepLabel(digits: number): string {
  return priceStepFor(digits).toFixed(digits)
}

/** 按价格量级推断展示精度：>=1000 用 1 位小数，其余用 2 位 */
export function priceDigitsFor(price: number | null | undefined): number {
  return price !== null && price !== undefined && price >= 1000 ? 1 : 2
}

/** 四舍五入到指定小数位（默认 2 位） */
export function round(n: number, digits = 2): number {
  const p = 10 ** digits
  return Math.round(n * p) / p
}