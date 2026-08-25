<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

export interface TabItem {
  key: string
  label: string
}

const props = withDefaults(
  defineProps<{
    tabs: TabItem[]
    modelValue: string
    size?: 'sm' | 'md'
  }>(),
  { size: 'md' },
)

const emit = defineEmits<{ (e: 'update:modelValue', key: string): void }>()

const listEl = ref<HTMLElement | null>(null)
const indicator = ref<{ x: number; w: number; ready: boolean }>({ x: 0, w: 0, ready: false })
let resizeObserver: ResizeObserver | null = null

function measure() {
  const list = listEl.value
  if (!list) return
  const active = list.querySelector<HTMLButtonElement>('.tab.active')
  if (!active) {
    indicator.value = { x: 0, w: 0, ready: false }
    return
  }
  indicator.value = { x: active.offsetLeft, w: active.offsetWidth, ready: true }
}

watch(
  () => props.modelValue,
  () => nextTick(measure),
)

watch(
  () => props.tabs,
  () => nextTick(measure),
  { deep: true },
)

onMounted(() => {
  measure()
  resizeObserver = new ResizeObserver(() => measure())
  if (listEl.value) resizeObserver.observe(listEl.value)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

function select(key: string) {
  if (key !== props.modelValue) emit('update:modelValue', key)
}

function onKeydown(e: KeyboardEvent) {
  const keys = props.tabs.map((tab) => tab.key)
  const i = keys.indexOf(props.modelValue)
  let next = -1
  if (e.key === 'ArrowRight') next = (i + 1) % keys.length
  else if (e.key === 'ArrowLeft') next = (i - 1 + keys.length) % keys.length
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = keys.length - 1
  else return
  e.preventDefault()
  const key = keys[next]
  if (key !== undefined) {
    select(key)
    listEl.value?.querySelector<HTMLButtonElement>(`[data-key="${key}"]`)?.focus()
  }
}
</script>

<template>
  <div ref="listEl" class="app-tabs" :class="`size-${size}`" role="tablist" @keydown="onKeydown">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      class="tab"
      :class="{ active: tab.key === modelValue }"
      role="tab"
      :data-key="tab.key"
      :aria-selected="tab.key === modelValue"
      :tabindex="tab.key === modelValue ? 0 : -1"
      @click="select(tab.key)"
    >
      {{ tab.label }}
    </button>

    <span
      v-if="indicator.ready"
      class="indicator"
      aria-hidden="true"
      :style="{ transform: `translateX(${indicator.x}px)`, width: `${indicator.w}px` }"
    ></span>
  </div>
</template>

<style scoped>
.app-tabs {
  position: relative;
  display: inline-flex;
  gap: var(--space-1);
  border-bottom: 1px solid var(--color-border);
}

.tab {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-family: var(--font-base);
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  border-radius: var(--radius-control) var(--radius-control) 0 0;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.size-md .tab {
  padding: var(--space-2) var(--space-3);
  font-size: var(--text-sm);
}

.size-sm .tab {
  height: 26px;
  padding: 0 var(--space-2);
  font-size: var(--text-caption);
}

.tab:hover:not(.active) {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.tab.active {
  color: var(--color-text-primary);
  font-weight: 600;
}

.tab:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

/* 滑动指示条：仅 transform/width，插入时已在最终位置（无入场滑动） */
.indicator {
  position: absolute;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: var(--color-brand);
  border-radius: 1px;
  transition:
    transform var(--motion-base) var(--ease-standard),
    width var(--motion-base) var(--ease-standard);
  will-change: transform;
}
</style>
