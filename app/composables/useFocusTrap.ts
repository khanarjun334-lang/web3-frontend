import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

/**
 * 简单的焦点陷阱：在 active 为 true 时，将 Tab 循环限制在 rootRef 内的可聚焦元素。
 * 同时监听 Escape，触发 onEscape 回调。
 */
export function useFocusTrap(
  rootRef: Ref<HTMLElement | null>,
  active: Ref<boolean>,
  options: { onEscape?: () => void } = {},
) {
  function focusableElements(): HTMLElement[] {
    const root = rootRef.value
    if (!root) return []
    const selector =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
      (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
    )
  }

  function onKeydown(e: KeyboardEvent) {
    if (!active.value) return

    if (e.key === 'Escape') {
      options.onEscape?.()
      return
    }

    if (e.key !== 'Tab') return

    const focusable = focusableElements()
    if (focusable.length === 0) {
      e.preventDefault()
      return
    }

    const first = focusable[0]!
    const last = focusable[focusable.length - 1]!
    const current = document.activeElement as HTMLElement | null

    if (e.shiftKey) {
      if (current === first || !current || !focusable.includes(current)) {
        e.preventDefault()
        last.focus()
      }
    } else {
      if (current === last || !current || !focusable.includes(current)) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  function addListener() {
    document.addEventListener('keydown', onKeydown)
  }

  function removeListener() {
    document.removeEventListener('keydown', onKeydown)
  }

  watch(active, (isActive) => {
    if (isActive) addListener()
    else removeListener()
  })

  onMounted(() => {
    if (active.value) addListener()
  })

  onBeforeUnmount(() => {
    removeListener()
  })
}
