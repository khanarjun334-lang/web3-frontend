import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/**
 * 数字滚动计数（统计块）：active 变真时从 0 缓动到目标值。
 * cubic-out 缓动 + rAF；decimals 控制小数位。
 */
export function useCountUp(
  target: number,
  active: Ref<boolean>,
  opts: { decimals?: number; duration?: number } = {},
) {
  const { decimals = 0, duration = 1400 } = opts
  const display = ref((0).toFixed(decimals))
  let started = false
  let disposed = false
  onBeforeUnmount(() => { disposed = true })

  watch(
    active,
    (on) => {
      if (!on || started) return
      started = true
      const start = performance.now()
      function tick(now: number) {
        if (disposed) return
        const p = Math.min(1, (now - start) / duration)
        const eased = 1 - Math.pow(1 - p, 3)
        display.value = (target * eased).toFixed(decimals)
        if (p < 1) requestAnimationFrame(tick)
      }
      if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        requestAnimationFrame(tick)
      } else {
        display.value = target.toFixed(decimals)
      }
    },
    { immediate: true },
  )

  return display
}
