import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { PRICE_PRECISION_STEPS, priceDigitsFor, priceStepFor, priceStepLabel } from '@/utils/precision'

/**
 * 价格精度 hook：根据参考价量级推断展示精度，并提供盘口精度切换相关能力。
 * 收敛了 MarketHeader / OrderForm / RecentTrades 中重复的
 * `price >= 1000 ? 1 : 2` 推断逻辑。
 */
export function usePrecision(price: MaybeRefOrGetter<number | null | undefined>) {
  /** 展示精度（小数位数） */
  const digits = computed(() => priceDigitsFor(toValue(price)))

  /** 当前精度对应的最小步进，如 1 -> 0.1 */
  const step = computed(() => priceStepFor(digits.value))

  return {
    /** 盘口可切换的精度档位列表 */
    options: PRICE_PRECISION_STEPS,
    digits,
    step,
    stepLabel: priceStepLabel,
    stepFor: priceStepFor,
  }
}