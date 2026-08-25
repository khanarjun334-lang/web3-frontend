<script setup lang="ts">
import { computed } from 'vue'
import { usePriceFlash } from '@/composables/usePriceFlash'

const props = withDefaults(
  defineProps<{
    value: number | null | undefined
    digits?: number
    /** 百分比模式：追加 % */
    percent?: boolean
    suffix?: string
    size?: 'sm' | 'md' | 'lg'
  }>(),
  { digits: 2, percent: false, suffix: undefined, size: 'md' },
)

const source = computed(() => (props.value == null ? null : props.value))
const { flash } = usePriceFlash(source)

const display = computed(() => {
  const v = props.value
  if (v === null || v === undefined || !Number.isFinite(v)) return '--'
  const abs = Math.abs(v).toLocaleString('en-US', {
    minimumFractionDigits: props.digits,
    maximumFractionDigits: props.digits,
  })
  const sign = v > 0 ? '+' : v < 0 ? '-' : ''
  return `${sign}${abs}${props.percent ? '%' : ''}${props.suffix ? ` ${props.suffix}` : ''}`
})

const toneClass = computed(() => {
  const v = props.value
  if (v === null || v === undefined || !Number.isFinite(v) || v === 0) return 'tone-neutral'
  return v > 0 ? 'tone-positive' : 'tone-negative'
})
</script>

<template>
  <span class="pnl-display price-flash font-num" :class="[`size-${size}`, toneClass, flash]">{{ display }}</span>
</template>

<style scoped>
.pnl-display {
  display: inline-block;
  font-weight: 600;
  transition: color var(--motion-fast) var(--ease-standard);
}

.size-sm.pnl-display {
  font-size: var(--text-caption);
}

.size-md.pnl-display {
  font-size: var(--text-sm);
}

.size-lg.pnl-display {
  font-size: var(--text-h3);
}

.tone-positive {
  color: var(--color-positive);
}

.tone-negative {
  color: var(--color-negative);
}

.tone-neutral {
  color: var(--color-text-secondary);
}
</style>
