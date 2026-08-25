<script setup lang="ts">
import { ref } from 'vue'

export interface ToggleOption {
  value: string
  label: string
}

const props = withDefaults(
  defineProps<{
    options: ToggleOption[]
    modelValue: string
    size?: 'xs' | 'sm'
    block?: boolean
    ariaLabel?: string
  }>(),
  { size: 'sm', block: false, ariaLabel: undefined },
)

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const groupEl = ref<HTMLElement | null>(null)

function pick(value: string) {
  if (value !== props.modelValue) emit('update:modelValue', value)
}

function focusOption(value: string) {
  groupEl.value?.querySelector<HTMLButtonElement>(`[data-value="${value}"]`)?.focus()
}

function onKeydown(e: KeyboardEvent) {
  const values = props.options.map((option) => option.value)
  const i = values.indexOf(props.modelValue)
  let next = -1
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % values.length
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + values.length) % values.length
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = values.length - 1
  else return
  e.preventDefault()
  const value = values[next]
  if (value !== undefined) {
    pick(value)
    focusOption(value)
  }
}
</script>

<template>
  <div
    ref="groupEl"
    class="app-toggle"
    :class="[`size-${size}`, { 'is-block': block }]"
    role="radiogroup"
    :aria-label="ariaLabel"
    @keydown="onKeydown"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      class="toggle-option"
      :class="{ active: option.value === modelValue }"
      role="radio"
      :data-value="option.value"
      :aria-checked="option.value === modelValue"
      :tabindex="option.value === modelValue ? 0 : -1"
      @click="pick(option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.app-toggle {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  background: var(--color-surface-input);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-control);
}

.is-block {
  display: flex;
}

.is-block .toggle-option {
  flex: 1 1 0;
}

.toggle-option {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  font-family: var(--font-base);
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  border-radius: var(--radius-chip);
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.size-sm .toggle-option {
  height: 26px;
  padding: 0 var(--space-3);
  font-size: var(--text-caption);
}

.size-xs .toggle-option {
  height: 22px;
  padding: 0 var(--space-2);
  font-size: var(--text-label);
}

.toggle-option:hover:not(.active) {
  color: var(--color-text-secondary);
}

.toggle-option.active {
  background: var(--color-surface-active);
  color: var(--color-text-primary);
  font-weight: 600;
}

.toggle-option:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}
</style>
