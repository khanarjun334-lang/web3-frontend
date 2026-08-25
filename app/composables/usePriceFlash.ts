import { onScopeDispose, ref, watch, type Ref } from 'vue'

export type FlashDirection = 'up' | 'down'
export type FlashClass = '' | 'flash-up' | 'flash-down'

/**
 * 数值变化时的局部高亮反馈（Trading Data Motion 基座）。
 *
 * 规则：
 * - 首次赋值与相等值不触发；
 * - 变化时按方向输出 `flash-up` / `flash-down` class，
 *   由 CSS transition 完成 paint（只动 background-color）；
 * - 高频连续变化时高亮保持（表达数据活跃），流停止后 duration 内自动淡出；
 * - 不使用 motion-v / JS 动画实例，单元素零重建。
 */
export function usePriceFlash(
  source: Ref<number | null | undefined>,
  duration = 120,
): { flash: Ref<FlashClass>; direction: Ref<FlashDirection | null> } {
  const flash = ref<FlashClass>('')
  const direction = ref<FlashDirection | null>(null)
  let timer: ReturnType<typeof setTimeout> | null = null
  let prev: number | null = null

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  watch(source, (value) => {
    if (value === null || value === undefined || !Number.isFinite(value)) return
    if (prev !== null && value !== prev) {
      direction.value = value > prev ? 'up' : 'down'
      flash.value = direction.value === 'up' ? 'flash-up' : 'flash-down'
      clearTimer()
      timer = setTimeout(() => {
        flash.value = ''
      }, duration)
    }
    prev = value
  })

  onScopeDispose(clearTimer)

  return { flash, direction }
}
