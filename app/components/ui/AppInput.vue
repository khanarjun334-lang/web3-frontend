<script setup lang="ts">
import { useId, ref } from 'vue'

withDefaults(
  defineProps<{
    label?: string
    type?: string
    placeholder?: string
    error?: string
    disabled?: boolean
    /** 数字输入：右对齐 + mono + tabular-nums */
    numeric?: boolean
    size?: 'sm' | 'md'
    step?: number | string
    min?: number | string
    max?: number | string
    name?: string
    autocomplete?: string
    inputmode?: 'decimal' | 'numeric' | 'text' | 'email' | 'tel' | 'url'
    maxlength?: number | string
  }>(),
  {
    label: undefined,
    type: 'text',
    placeholder: undefined,
    error: undefined,
    disabled: false,
    numeric: false,
    size: 'md',
    step: undefined,
    min: undefined,
    max: undefined,
    name: undefined,
    autocomplete: undefined,
    inputmode: undefined,
    maxlength: undefined,
  },
)

const model = defineModel<string>({ default: '' })

const inputId = useId()
const errorId = useId()

/** 供弹层打开后聚焦等场景调用 */
const inputEl = ref<HTMLInputElement | null>(null)

function focus() {
  inputEl.value?.focus()
}

defineExpose({ focus })</script>

<template>
  <div class="app-input" :class="{ 'is-disabled': disabled }">
    <label v-if="label" class="input-label" :for="inputId">{{ label }}</label>

    <div
      class="input-shell"
      :class="[`size-${size}`, { 'has-error': !!error, 'is-numeric': numeric }]"
    >
      <div v-if="$slots.prefix" class="input-addon">
        <slot name="prefix" />
      </div>

      <input
        :id="inputId"
        ref="inputEl"
        v-model="model"
        :type="type"
        :name="name"
        :placeholder="placeholder"
        :disabled="disabled"
        :step="step"
        :min="min"
        :max="max"
        :maxlength="maxlength"
        :autocomplete="autocomplete"
        :inputmode="inputmode"
        :aria-invalid="!!error || undefined"
        :aria-describedby="error ? errorId : undefined"
      />

      <div v-if="$slots.suffix" class="input-addon suffix">
        <slot name="suffix" />
      </div>
    </div>

    <p v-if="error" :id="errorId" class="input-error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.app-input {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.is-disabled {
  opacity: 0.55;
}

.input-label {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
}

/* ---------- Shell ---------- */
.input-shell {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  background: var(--color-surface-input);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-field);
  padding: 0 var(--space-3);
  transition: border-color var(--motion-fast) var(--ease-standard);
}

.size-md.input-shell {
  height: var(--control-height);
}

.size-sm.input-shell {
  height: var(--control-height-sm);
}

.input-shell:focus-within {
  border-color: var(--color-brand);
  box-shadow: var(--focus-ring);
}

.has-error.input-shell {
  border-color: var(--color-negative);
}

.has-error.input-shell:focus-within {
  border-color: var(--color-negative);
  box-shadow: var(--focus-ring);
}

/* ---------- Native input ---------- */
.input-shell input {
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--color-text-primary);
  font-family: var(--font-base);
  font-size: var(--text-body);
}

.input-shell input:focus-visible {
  outline: none;
  box-shadow: none;
}

.input-shell input::placeholder {
  color: var(--color-text-muted);
}

.input-shell input:disabled {
  cursor: not-allowed;
}

.is-numeric input {
  text-align: right;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

/* ---------- Addons / error ---------- */
/* 文本单位 addon 徽章化：数字输入旁的 USDT/BTC 计价单位
   （终端惯例：mono 小标签与数值同栏对齐，非普通文本） */
.input-addon {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  font-size: var(--text-label);
  letter-spacing: 0.02em;
}

.input-error {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-negative);
}
</style>
