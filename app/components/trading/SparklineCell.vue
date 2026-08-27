<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { getKlines } from '@/api/trading'
import Sparkline from '@/components/trading/Sparkline.vue'

/**
 * 行情表「24h 走势」单元格：进入视口才请求该交易对的 24 根 1H K 线，
 * 模块级缓存跨行/翻页复用，避免整页同时打爆后端。
 */
const props = defineProps<{
  symbol: string
}>()

type SparkState = { status: 'idle' | 'loading' | 'done' | 'error'; values: number[] }

const cache = new Map<string, SparkState>()

const el = ref<HTMLElement | null>(null)
const state = ref<SparkState>({ status: 'idle', values: [] })
let observer: IntersectionObserver | null = null

async function load() {
  const cached = cache.get(props.symbol)
  if (cached && cached.status === 'done') {
    state.value = cached
    return
  }
  if (cached?.status === 'loading') return
  cache.set(props.symbol, { status: 'loading', values: [] })
  state.value = { status: 'loading', values: [] }
  try {
    const res = await getKlines(props.symbol, '1H', 24)
    const next: SparkState = { status: 'done', values: res.candles.map((c) => c.close) }
    cache.set(props.symbol, next)
    state.value = next
  } catch {
    const next: SparkState = { status: 'error', values: [] }
    cache.set(props.symbol, next)
    state.value = next
  } finally {
    observer?.disconnect()
    observer = null
  }
}

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined') {
    void load()
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          void load()
          break
        }
      }
    },
    { rootMargin: '120px' },
  )
  if (el.value) observer.observe(el.value)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
})
</script>

<template>
  <div ref="el" class="sparkline-cell">
    <Sparkline v-if="state.status === 'done' && state.values.length > 1" :values="state.values" />
    <span v-else class="sparkline-placeholder" aria-hidden="true"></span>
  </div>
</template>

<style scoped>
.sparkline-cell {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 28px;
}

.sparkline-placeholder {
  display: block;
  width: 96px;
  height: 1px;
  background: var(--color-border);
}
</style>
