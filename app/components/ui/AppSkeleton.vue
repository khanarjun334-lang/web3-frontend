<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    variant?: 'text' | 'rect' | 'circle'
    width?: string
    height?: string
    radius?: string
  }>(),
  { variant: 'rect', width: undefined, height: undefined, radius: undefined },
)

const style = computed(() => {
  const s: Record<string, string> = {}
  if (props.width) s.width = props.width
  if (props.height) s.height = props.height
  if (props.radius) s.borderRadius = props.radius
  return s
})
</script>

<template>
  <span class="app-skeleton" :class="`variant-${variant}`" :style="style" aria-hidden="true"></span>
</template>

<style scoped>
.app-skeleton {
  display: block;
  position: relative;
  overflow: hidden;
  background: var(--color-surface-hover);
  pointer-events: none;
}

.variant-text {
  height: 12px;
  width: 100%;
  border-radius: var(--radius-chip);
}

.variant-rect {
  border-radius: var(--radius-field);
}

.variant-circle {
  width: 32px;
  height: 32px;
  aspect-ratio: 1 / 1;
  border-radius: 50%;
}

/* shimmer：transform 合成层动画，不触发 layout */
.app-skeleton::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(
    90deg,
    transparent,
    var(--color-surface-active),
    transparent
  );
  animation: skeleton-shimmer 1.4s var(--ease-standard) infinite;
}

@keyframes skeleton-shimmer {
  to {
    transform: translateX(100%);
  }
}
</style>
