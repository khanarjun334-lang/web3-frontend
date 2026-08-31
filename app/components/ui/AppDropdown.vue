<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ChevronDown } from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    label?: string
    align?: 'start' | 'center' | 'end'
    disabled?: boolean
  }>(),
  { label: undefined, align: 'start', disabled: false },
)

const open = ref(false)
const rootEl = ref<HTMLElement | null>(null)
const triggerEl = ref<HTMLButtonElement | null>(null)
const menuEl = ref<HTMLElement | null>(null)

function openMenu() {
  if (props.disabled) return
  open.value = true
  // 全局单开：通知其他下拉关闭
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-dropdown-open', { detail: rootEl.value }))
  }
}

function close(refocusTrigger = false) {
  if (!open.value) return
  open.value = false
  if (refocusTrigger) triggerEl.value?.focus()
}

function toggle() {
  if (open.value) close(true)
  else openMenu()
}

function itemElements(): HTMLElement[] {
  const list = menuEl.value?.querySelectorAll<HTMLElement>('[role="menuitem"]')
  return list ? Array.from(list) : []
}

function focusItemAt(index: number) {
  const items = itemElements()
  items[index]?.focus()
}

function openAndFocusFirst() {
  openMenu()
  requestAnimationFrame(() => focusItemAt(0))
}

function focusAdjacent(current: HTMLElement, offset: number) {
  const items = itemElements()
  const i = items.indexOf(current)
  if (i === -1) return
  const next = (i + offset + items.length) % items.length
  items[next]?.focus()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close(true)
    return
  }
  const target = e.target as HTMLElement
  const inMenu = menuEl.value?.contains(target) ?? false
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (inMenu) focusAdjacent(target, 1)
    else openAndFocusFirst()
  } else if (e.key === 'ArrowUp' && inMenu) {
    e.preventDefault()
    focusAdjacent(target, -1)
  } else if (e.key === 'Home' && inMenu) {
    e.preventDefault()
    focusItemAt(0)
  } else if (e.key === 'End' && inMenu) {
    e.preventDefault()
    focusItemAt(itemElements().length - 1)
  }
}

function onMenuClick(e: MouseEvent) {
  const target = e.target as HTMLElement
  if (target.closest('[role="menuitem"], a, button')) close()
}

function onDocumentPointerDown(e: PointerEvent) {
  if (open.value && rootEl.value && !rootEl.value.contains(e.target as Node)) close()
}

function onGlobalOpen(e: Event) {
  const detail = (e as CustomEvent).detail as HTMLElement | null
  if (detail !== rootEl.value && open.value) close()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  window.addEventListener('app-dropdown-open', onGlobalOpen as EventListener)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  window.removeEventListener('app-dropdown-open', onGlobalOpen as EventListener)
})
</script>

<template>
  <div ref="rootEl" class="app-dropdown" @keydown="onKeydown">
    <button
      ref="triggerEl"
      type="button"
      class="dd-trigger"
      :disabled="disabled"
      aria-haspopup="menu"
      :aria-expanded="open"
      @click="toggle"
      @keydown.down.prevent="openAndFocusFirst"
    >
      <slot name="trigger">
        <span class="dd-label">{{ label }}</span>
        <ChevronDown class="dd-caret" :size="14" :class="{ open }" aria-hidden="true" />
      </slot>
    </button>

    <Transition name="dd">
      <div v-if="open" ref="menuEl" class="dd-menu" :class="`align-${align}`" role="menu" @click="onMenuClick">
        <slot />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.app-dropdown {
  position: relative;
  display: inline-flex;
}

.dd-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  height: var(--control-height-sm);
  padding: 0 var(--space-3);
  background: transparent;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-control);
  color: var(--color-text-secondary);
  font-family: var(--font-base);
  font-size: var(--text-caption);
  font-weight: 600;
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.dd-trigger:hover:not(:disabled) {
  color: var(--color-text-primary);
  border-color: var(--color-text-muted);
}

.dd-trigger:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.dd-trigger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.dd-caret {
  flex: 0 0 auto;
  transition: transform var(--motion-fast) var(--ease-standard);
}

.dd-caret.open {
  transform: rotate(180deg);
}

/* 浮层：raised surface + shadow-2；z-index 走 token — 支持 start/center/end 三档对齐 */
.dd-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: max(100%, 140px);
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--space-1);
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-field);
  box-shadow: var(--shadow-2);
  z-index: var(--z-dropdown);
}

.dd-menu.align-center {
  left: 50%;
  right: auto;
  transform: translateX(-50%);
}

.dd-menu.align-end {
  left: auto;
  right: 0;
}

/* 进出场：CSS 微交互（P4 起可换 motion-v 弹簧） */
.dd-enter-active,
.dd-leave-active {
  transition:
    opacity var(--motion-fast) var(--ease-standard),
    transform var(--motion-fast) var(--ease-exit);
}

.dd-enter-from,
.dd-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>

<style>
/* 菜单项样式暴露给 slot 消费方（AppDropdownItem 使用同规格） */
.app-dropdown-item {
  appearance: none;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  width: 100%;
  border: none;
  background: transparent;
  text-align: left;
  padding: var(--space-2) var(--space-2);
  border-radius: var(--radius-chip);
  color: var(--color-text-secondary);
  font-family: var(--font-base);
  font-size: var(--text-caption);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.app-dropdown-item:hover:not(:disabled) {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.app-dropdown-item:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.app-dropdown-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.app-dropdown-item.is-danger {
  color: var(--color-negative);
}
</style>
