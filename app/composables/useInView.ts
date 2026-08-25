import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/**
 * 监听元素进入视口，用于 Homepage 等氛围动效的受控触发。
 * 默认 threshold 0.1，支持一次性触发（默认）或持续监听。
 * 在 prefers-reduced-motion 下应由消费方直接跳过动画。
 */
export function useInView(
  elRef: Ref<HTMLElement | null>,
  options: IntersectionObserverInit = {},
  once = true,
): Ref<boolean> {
  const inView = ref(false)
  let observer: IntersectionObserver | null = null

  onMounted(() => {
    const el = elRef.value
    if (!el) return
    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        if (entry.isIntersecting) {
          inView.value = true
          if (once && observer) observer.disconnect()
        } else if (!once) {
          inView.value = false
        }
      },
      { threshold: 0.1, ...options },
    )
    observer.observe(el)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
  })

  return inView
}
