<script setup lang="ts">
import { computed } from 'vue'
import { formatPrice } from '@/utils/format'
import { usePriceFlash } from '@/composables/usePriceFlash'

const props = withDefaults(
  defineProps<{
    value: number | null
    digits?: number
    /** md = 20px（H2），lg = 28px（H1） */
    size?: 'md' | 'lg'
    /** 按最近变化方向着色；默认中性 + flash */
    colorize?: boolean
  }>(),
  { digits: 2, size: 'md', colorize: false },
)

const source = computed(() => props.value)
const { flash, direction } = usePriceFlash(source)

/** 拆分整数/小数：整数 primary、小数 secondary，建立数字层级 */
const parts = computed(() => {
  const formatted = formatPrice(props.value, props.digits)
  if (formatted === '--') return null
  const i = formatted.lastIndexOf('.')
  if (i === -1) return { int: formatted, frac: '' }
  return { int: formatted.slice(0, i), frac: formatted.slice(i) }
})
</script>

<template>
  <span
    class="price-display price-flash font-num"
    :class="[`size-${size}`, flash, { 'dir-up': colorize && direction === 'up', 'dir-down': colorize && direction === 'down' }]"
  >
    <template v-if="parts">
      <span class="int">{{ parts.int }}</span><span class="frac">{{ parts.frac }}</span>
    </template>
    <span v-else class="empty">--</span>
  </span>
</template>

<style scoped>
.price-display {
  display: inline-block;
  font-weight: 700;
  line-height: var(--leading-tight);
}

.size-md.price-display {
  font-size: var(--text-h2);
}

.size-lg.price-display {
  font-size: var(--text-h1);
}

.int {
  color: var(--color-text-primary);
}

.frac {
  color: var(--color-text-secondary);
}

.empty {
  color: var(--color-text-muted);
}

.dir-up {
  color: var(--color-positive);
}

.dir-down {
  color: var(--color-negative);
}
</style>
