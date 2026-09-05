import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * 垂直无缝 marquee（JS 驱动）。
 * 刻意不用 CSS animation 的连续 translateY：亚像素位移会让文字逐帧重新光栅化，
 * 视觉上表现为抖动/忽明忽暗。这里每帧取整像素（translate3d + Math.round），
 * 文字始终落在像素网格上，滚动丝滑且锐利。
 *
 * - 内容需双倍渲染（首尾相接），位移对 half 高度取模即无缝循环
 * - paused 为真 / 页面隐藏时暂停但保留相位；ResizeObserver 跟踪高度变化
 */
export function useVerticalMarquee(
  el: Ref<HTMLElement | null>,
  paused: Ref<boolean>,
  speed = 24,
) {
  let raf = 0
  let last = 0
  let offset = 0
  let half = 0
  let observer: ResizeObserver | null = null

  function measure() {
    const node = el.value
    if (!node) return
    half = node.scrollHeight / 2
    if (offset >= half && half > 0) offset %= half
  }

  function frame(now: number) {
    raf = 0
    const node = el.value
    if (!node) return
    if (!last) last = now
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const hidden = typeof document !== 'undefined' && document.hidden
    if (!paused.value && !hidden && half > 0) {
      offset = (offset + speed * dt) % half
      // 整数像素位移：文字不重新光栅化，无抖动
      node.style.transform = `translate3d(0, ${(-Math.round(offset)).toFixed(0)}px, 0)`
    }
    raf = requestAnimationFrame(frame)
  }

  onMounted(() => {
    measure()
    observer = new ResizeObserver(() => measure())
    if (el.value) observer.observe(el.value)
    window.addEventListener('resize', measure)
    raf = requestAnimationFrame(frame)
  })

  onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    window.removeEventListener('resize', measure)
    observer?.disconnect()
    observer = null
  })
}
