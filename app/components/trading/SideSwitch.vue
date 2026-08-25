<script setup lang="ts">
/**
 * 交易方向切换（买/卖、开多/开空共用）。
 * 选中态用 positive/negative 语义色整块染色 —— 方向必须一眼可辨。
 * 仅展示组件：值与标签由消费方给定，不绑定业务枚举。
 */
const props = defineProps<{
  modelValue: string
  /** 正向值（买入 buy / 做多 long） */
  positiveValue: string
  /** 反向值（卖出 sell / 做空 short） */
  negativeValue: string
  positiveLabel: string
  negativeLabel: string
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

function pick(value: string) {
  if (value !== props.modelValue) emit('update:modelValue', value)
}
</script>

<template>
  <div class="side-switch" role="radiogroup" :aria-label="positiveLabel">
    <button
      type="button"
      class="side-option"
      :class="{ active: modelValue === positiveValue }"
      role="radio"
      :aria-checked="modelValue === positiveValue"
      @click="pick(positiveValue)"
    >
      {{ positiveLabel }}
    </button>
    <button
      type="button"
      class="side-option tone-negative"
      :class="{ active: modelValue === negativeValue }"
      role="radio"
      :aria-checked="modelValue === negativeValue"
      @click="pick(negativeValue)"
    >
      {{ negativeLabel }}
    </button>
  </div>
</template>

<style scoped>
.side-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.side-option {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-family: var(--font-base);
  font-size: var(--text-body);
  font-weight: 600;
  height: var(--control-height);
  cursor: pointer;
  white-space: nowrap;
  box-shadow: inset 0 -2px 0 transparent;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);
}

.side-option:hover:not(.active) {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.side-option:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.side-option.active {
  background: var(--color-positive-soft);
  color: var(--color-positive);
  box-shadow: inset 0 -2px 0 var(--color-positive);
}

.side-option.tone-negative.active {
  background: var(--color-negative-soft);
  color: var(--color-negative);
  box-shadow: inset 0 -2px 0 var(--color-negative);
}
</style>
