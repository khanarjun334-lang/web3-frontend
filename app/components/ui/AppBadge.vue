<script setup lang="ts">
import { computed } from 'vue'

type BadgeVariant = 'neutral' | 'brand' | 'positive' | 'negative' | 'warning' | 'info'

const props = withDefaults(
  defineProps<{
    variant?: BadgeVariant
    dot?: boolean
    size?: 'sm' | 'md'
  }>(),
  { variant: 'neutral', dot: false, size: 'sm' },
)

const styleVars = computed(() => {
  const map: Record<BadgeVariant, { bg: string; fg: string }> = {
    neutral: { bg: 'var(--color-surface-hover)', fg: 'var(--color-text-secondary)' },
    brand: { bg: 'var(--color-brand-soft)', fg: 'var(--color-brand)' },
    positive: { bg: 'var(--color-positive-soft)', fg: 'var(--color-positive)' },
    negative: { bg: 'var(--color-negative-soft)', fg: 'var(--color-negative)' },
    warning: { bg: 'var(--color-warning-soft)', fg: 'var(--color-warning)' },
    info: { bg: 'var(--color-info-soft)', fg: 'var(--color-info)' },
  }
  return map[props.variant]
})
</script>

<template>
  <span
    class="app-badge"
    :class="[`size-${size}`]"
    :style="{ background: styleVars.bg, color: styleVars.fg }"
  >
    <span v-if="dot" class="badge-dot" aria-hidden="true"></span>
    <slot />
  </span>
</template>

<style scoped>
.app-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: var(--radius-chip);
  font-family: var(--font-base);
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.size-sm {
  padding: 1px var(--space-1);
  font-size: var(--text-label);
  line-height: var(--leading-snug);
}

.size-md {
  padding: 2px var(--space-2);
  font-size: var(--text-caption);
  line-height: var(--leading-snug);
}

.badge-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  flex: 0 0 auto;
}
</style>
