<script setup lang="ts">
import { computed } from 'vue'

/**
 * 轻量走势迷你图：纯 SVG polyline，无图表库、无交互，
 * 仅表达 24h 价格轨迹与涨跌方向（premium-ui：细节而非特效）。
 */
const props = withDefaults(
  defineProps<{
    values: number[]
    width?: number
    height?: number
  }>(),
  { width: 96, height: 28 },
)

const geometry = computed(() => {
  const { values, width, height } = props
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const padX = 2
  const padY = 3
  const stepX = (width - padX * 2) / (values.length - 1)
  const points = values
    .map((v, i) => {
      const x = padX + i * stepX
      const y = padY + (1 - (v - min) / range) * (height - padY * 2)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  return { points, up: values[values.length - 1]! >= values[0]! }
})

const stroke = computed(() => {
  if (!geometry.value) return 'var(--color-text-muted)'
  return geometry.value.up ? 'var(--color-positive)' : 'var(--color-negative)'
})
</script>

<template>
  <svg
    v-if="geometry"
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    class="sparkline"
    aria-hidden="true"
  >
    <polyline
      :points="geometry.points"
      fill="none"
      :stroke="stroke"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<style scoped>
.sparkline {
  display: block;
}
</style>
