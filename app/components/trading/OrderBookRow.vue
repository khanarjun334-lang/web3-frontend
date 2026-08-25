<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { formatAmount, formatPrice } from '@/utils/format'
import type { OrderBookItem } from '@/types/market'

const props = defineProps<{
  item: OrderBookItem
  view: 'amount' | 'total'
  priceDigits: number
  maxTotal: number
  side: 'buy' | 'sell'
}>()

const emit = defineEmits<{ click: [] }>()

const flash = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

function triggerFlash() {
  flash.value = true
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => {
    flash.value = false
  }, 120)
}

watch(() => props.item.price, (v, old) => { if (old !== undefined && v !== old) triggerFlash() })
watch(() => props.item.amount, (v, old) => { if (old !== undefined && v !== old) triggerFlash() })
watch(() => props.item.total, (v, old) => { if (old !== undefined && v !== old) triggerFlash() })

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})

function displayValue(): string {
  return props.view === 'amount'
    ? formatAmount(props.item.amount, 3)
    : formatAmount(props.item.total, 3)
}

const depthScale = computed(() => {
  const denom = Math.max(1, props.maxTotal)
  return Math.min(1, props.item.total / denom)
})
</script>

<template>
  <button type="button" class="book-row" :class="[side, { flash }]" @click="emit('click')">
    <span class="depth-cell" aria-hidden="true">
      <span
        class="depth-fill"
        :class="side"
        :style="{ transform: `scaleX(${depthScale})` }"
      ></span>
    </span>
    <span class="cell price" :class="side">{{ formatPrice(item.price, priceDigits) }}</span>
    <span class="cell">{{ displayValue() }}</span>
    <span class="cell total">{{ formatAmount(item.total, 3) }}</span>
  </button>
</template>

<style scoped>
.book-row {
  flex: 0 0 var(--space-6);
  height: var(--space-6);
  min-height: var(--space-6);
  display: grid;
  grid-template-columns: minmax(82px, 1.1fr) minmax(62px, 1fr) minmax(54px, 0.9fr);
  gap: 0 var(--space-2);
  align-items: center;
  padding: 0 var(--space-3);
  position: relative;
  cursor: pointer;
  font-size: var(--text-caption);
  line-height: var(--space-6);
  overflow: hidden;
  contain: paint;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  width: 100%;
  transition: background-color var(--motion-fast) var(--ease-standard);
}

.book-row:hover {
  background: var(--color-surface-hover);
}

.book-row.buy.flash {
  background: var(--color-positive-soft);
}

.book-row.sell.flash {
  background: var(--color-negative-soft);
}

.depth-cell {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.depth-fill {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: right center;
  opacity: 0.14;
  transition: transform var(--motion-fast) var(--ease-standard);
  will-change: transform;
}

.depth-fill.sell {
  background: var(--color-negative);
}

.depth-fill.buy {
  background: var(--color-positive);
}

.cell {
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

.cell.price {
  text-align: left;
  font-weight: 500;
}

.cell.total {
  color: var(--color-text-muted);
}

.price.sell {
  color: var(--color-negative);
}

.price.buy {
  color: var(--color-positive);
}
</style>
