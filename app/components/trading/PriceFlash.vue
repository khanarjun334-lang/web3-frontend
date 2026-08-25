<script setup lang="ts">
import { computed } from 'vue'
import { usePriceFlash } from '@/composables/usePriceFlash'

const props = withDefaults(
  defineProps<{
    value: number | null
    /** 预格式化文本；未传时按 digits 兜底输出 */
    text?: string
    digits?: number
    /** 按最近变化方向给文字着色（默认只做背景 flash，不着色） */
    colorize?: boolean
  }>(),
  { text: undefined, digits: 2, colorize: false },
)

const source = computed(() => props.value)
const { flash, direction } = usePriceFlash(source)

const display = computed(() => {
  if (props.text !== undefined) return props.text
  if (props.value === null || !Number.isFinite(props.value)) return '--'
  return props.value.toFixed(props.digits)
})
</script>

<template>
  <span
    class="price-flash font-num"
    :class="[
      flash,
      {
        'dir-up': colorize && direction === 'up',
        'dir-down': colorize && direction === 'down',
      },
    ]"
    >{{ display }}</span
  >
</template>

<style scoped>
.dir-up {
  color: var(--color-positive);
}

.dir-down {
  color: var(--color-negative);
}
</style>
