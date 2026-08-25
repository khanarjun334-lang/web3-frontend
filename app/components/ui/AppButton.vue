<script setup lang="ts">
import { computed } from 'vue'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'positive' | 'negative'
type ButtonSize = 'sm' | 'md' | 'lg'

const props = withDefaults(
  defineProps<{
    variant?: ButtonVariant
    size?: ButtonSize
    type?: 'button' | 'submit'
    disabled?: boolean
    loading?: boolean
    block?: boolean
  }>(),
  {
    variant: 'secondary',
    size: 'md',
    type: 'button',
    disabled: false,
    loading: false,
    block: false,
  },
)

const isDisabled = computed(() => props.disabled || props.loading)
</script>

<template>
  <button
    class="app-btn"
    :class="[`variant-${variant}`, `size-${size}`, { 'is-block': block, 'is-loading': loading }]"
    :type="type"
    :disabled="isDisabled"
    :aria-busy="loading || undefined"
  >
    <span class="btn-label"><slot /></span>
    <span v-if="loading" class="btn-spinner" aria-hidden="true"></span>
  </button>
</template>

<style scoped>
.app-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-field);
  font-family: var(--font-base);
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    opacity var(--motion-fast) var(--ease-standard);
}

.app-btn:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.app-btn:active:not(:disabled) {
  filter: brightness(0.92);
}

.app-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ---------- Sizes ---------- */
.size-sm {
  height: var(--control-height-sm);
  padding: 0 var(--space-3);
  font-size: var(--text-caption);
}

.size-md {
  height: var(--control-height);
  padding: 0 var(--space-4);
  font-size: var(--text-sm);
}

.size-lg {
  height: var(--space-12);
  padding: 0 var(--space-6);
  font-size: var(--text-body);
}

/* ---------- Variants ---------- */
.variant-primary {
  background: var(--color-brand);
  color: var(--color-bg);
}

.variant-primary:hover:not(:disabled) {
  background: var(--color-brand-hover);
}

.variant-primary:active:not(:disabled) {
  background: var(--color-brand-active);
}

.variant-secondary {
  background: transparent;
  border-color: var(--color-border-strong);
  color: var(--color-text-primary);
}

.variant-secondary:hover:not(:disabled) {
  background: var(--color-surface-hover);
}

.variant-secondary:active:not(:disabled) {
  background: var(--color-surface-active);
}

.variant-ghost {
  background: transparent;
  color: var(--color-text-secondary);
}

.variant-ghost:hover:not(:disabled) {
  background: var(--color-surface-hover);
  color: var(--color-text-primary);
}

.variant-ghost:active:not(:disabled) {
  background: var(--color-surface-active);
}

.variant-positive {
  background: var(--color-positive);
  color: var(--color-bg);
}

.variant-positive:hover:not(:disabled) {
  background: var(--color-positive-hover);
}

.variant-negative {
  background: var(--color-negative);
  color: var(--color-bg);
}

.variant-negative:hover:not(:disabled) {
  background: var(--color-negative-hover);
}

/* danger = negative 语义别名（删除/撤销类操作） */
.variant-danger {
  background: var(--color-negative);
  color: var(--color-bg);
}

.variant-danger:hover:not(:disabled) {
  background: var(--color-negative-hover);
}

/* ---------- Loading：文字隐藏保宽，spinner 居中覆盖 ---------- */
.btn-label {
  display: inline-flex;
  align-items: center;
  gap: inherit;
  transition: opacity var(--motion-fast) var(--ease-standard);
}

.is-loading .btn-label {
  opacity: 0;
}

.btn-spinner {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 14px;
  height: 14px;
  margin: -7px 0 0 -7px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: btn-spin 0.8s linear infinite;
}

@keyframes btn-spin {
  to {
    transform: rotate(360deg);
  }
}

.is-block {
  display: flex;
  width: 100%;
}
</style>
