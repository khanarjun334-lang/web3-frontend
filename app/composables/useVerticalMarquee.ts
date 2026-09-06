import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * 垂直无缝 marquee（JS 驱动）。
 * 刻意不用 CSS animation 的连续 translateY：亚像素位移会让文字逐帧重新光栅化，
 * 视觉上表现为抖动/忽明忽暗。这里每帧取整像素（translate3d + Math.round），
 * 文字始终落在像素网格上，滚动丝滑且锐利。
 *
 * - 内容需双倍渲染（首尾相接），无缝周期 = 第 N/2 个子元素与第 0 个的顶部距离
 *   （精确到包含复制体之间的 gap，避免每循环半 gap 接缝跳动）
 * - 负速度＝内容向下：位移恒定取 -pos（pos ∈ [0, half)），
 *   pos 回绕时正好位移一个周期，视觉无缝且不露空白
 * - paused 为真 / 页面隐藏时暂停但保留相位；ResizeObserver 跟踪高度变化
 */
export function useVerticalMarquee(
  el: Ref<HTMLElement | null>,
  paused: Ref<boolean>,
  speed = 24,
) {
  let raf = 0
  let last = 0
  let pos = 0
  let half = 0
  let observer: ResizeObserver | null = null

  function measure() {
    const node = el.value
    if (!node) return
    // 无缝周期：第 children/2 个子元素相对第 0 个的偏移（含复制体间 gap）
    const kids = node.children
    const k = Math.floor(kids.length / 2)
    if (kids.length >= 2 && kids[k]) {
      half = (kids[k] as HTMLElement).offsetTop - (kids[0] as HTMLElement).offsetTop
    } else {
      half = node.scrollHeight / 2
    }
    if (half <= 0) half = node.scrollHeight / 2
    pos %= half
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
      // pos 恒定在 [0, half)：正速度向上、负速度向下，回绕处与复制体边界重合，无空白
      pos = ((pos + speed * dt) % half + half) % half
      node.style.transform = `translate3d(0, ${(-Math.round(pos)).toFixed(0)}px, 0)`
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
