import { onBeforeUnmount, onMounted, type Ref } from 'vue'

/**
 * 3D 倾斜交互（产品大卡）：pointer 跟随 rotateX/rotateY。
 * prefers-reduced-motion 用户自动禁用；rAF 合帧避免高频重排。
 */
export function useTilt(el: Ref<HTMLElement | null>, max = 6) {
  let raf = 0

  function onMove(e: PointerEvent) {
    const node = el.value
    if (!node) return
    const r = node.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    cancelAnimationFrame(raf)
    raf = requestAnimationFrame(() => {
      node.style.transform = `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg)`
    })
  }

  function onLeave() {
    const node = el.value
    if (!node) return
    cancelAnimationFrame(raf)
    node.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)'
  }

  onMounted(() => {
    const node = el.value
    if (!node) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    node.addEventListener('pointermove', onMove)
    node.addEventListener('pointerleave', onLeave)
  })

  onBeforeUnmount(() => {
    const node = el.value
    if (node) {
      node.removeEventListener('pointermove', onMove)
      node.removeEventListener('pointerleave', onLeave)
    }
    cancelAnimationFrame(raf)
  })
}
