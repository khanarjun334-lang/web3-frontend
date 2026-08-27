<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ChevronDown as ChevronDownData, ChevronUp as ChevronUpData, Search } from 'lucide'
import { getAllTickers, getMarkets } from '@/api/trading'
import { formatPercent, formatPrice } from '@/utils/format'
import AppInput from '@/components/ui/AppInput.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import CommonMorphIcon from '@/components/common/MorphIcon.vue'
import type { MarketTicker } from '@/types/market'
import type { MarketSummary } from '@/api/adapters'

/**
 * 市场切换弹层（币安式）：点击交易对弹出搜索 + 实时行情列表，点击行跳转交易页。
 * 数据首次打开时加载并缓存；行情按成交额降序（主流币前置）。
 */

const props = defineProps<{
  symbol: string
}>()

const { t } = useI18n()
const localePath = useLocalePath()

const open = ref(false)
const loading = ref(false)
const loadError = ref(false)
const search = ref('')

interface MarketRow extends MarketSummary {
  ticker: MarketTicker | null
}

const rows = ref<MarketRow[]>([])
let loaded = false

async function load() {
  if (loading.value) return
  loading.value = true
  loadError.value = false
  try {
    const [summaries, tickers] = await Promise.all([getMarkets(), getAllTickers()])
    rows.value = summaries
      .map((summary) => ({ ...summary, ticker: tickers.get(summary.symbol) ?? null }))
      .sort((a, b) => (b.ticker?.quoteVolume24h ?? 0) - (a.ticker?.quoteVolume24h ?? 0))
    loaded = true
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return rows.value
  return rows.value.filter(
    (r) => r.name.toLowerCase().includes(q) || r.symbol.toLowerCase().includes(q),
  )
})

function toggle() {
  open.value = !open.value
  if (open.value && !loaded) void load()
}

function goTrade(row: MarketRow) {
  if (row.symbol === props.symbol) {
    open.value = false
    return
  }
  open.value = false
  void navigateTo(localePath(`/trade/spot/${row.symbol}`))
}

/* ---------- 外点关闭 + Esc 关闭 ---------- */
const rootEl = ref<HTMLElement | null>(null)
const searchEl = ref<InstanceType<typeof AppInput> | null>(null)

function onDocClick(event: MouseEvent) {
  if (!open.value) return
  if (rootEl.value && event.target instanceof Node && rootEl.value.contains(event.target)) return
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    open.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeydown)
})

watch(open, async (isOpen) => {
  if (isOpen) {
    search.value = ''
    await nextTick()
    searchEl.value?.focus?.()
  }
})

/** 价格小数位按数量级自适应（与行情页同规则） */
function priceDigits(value: number | null | undefined): number {
  const v = Math.abs(value ?? 0)
  if (v === 0) return 2
  if (v < 0.01) return 6
  if (v < 1) return 5
  if (v < 100) return 3
  return 2
}

function changeClass(ticker: MarketTicker | null): string {
  if (!ticker) return 'neutral'
  return ticker.priceChangePercent24h >= 0 ? 'up' : 'down'
}
</script>

<template>
  <div ref="rootEl" class="market-switcher">
    <button
      type="button"
      class="switcher-trigger"
      :aria-expanded="open"
      :title="t('markets.switchHint')"
      @click="toggle"
    >
      <span class="trigger-inner">
        <slot />
      </span>
      <CommonMorphIcon
        class="chevron"
        :data="open ? ChevronUpData : ChevronDownData"
        :size="16"
      />
    </button>

    <Transition name="switcher-pop">
      <div v-if="open" class="switcher-popover" role="dialog" :aria-label="t('markets.title')">
        <AppInput
          ref="searchEl"
          v-model="search"
          class="switcher-search"
          size="sm"
          :placeholder="t('markets.findCoin')"
        >
          <template #prefix>
            <Search :size="14" />
          </template>
        </AppInput>

        <div class="switcher-head">
          <span>{{ t('markets.pair') }}</span>
          <span>{{ t('markets.lastPrice') }}</span>
          <span>{{ t('markets.change24h') }}</span>
        </div>

        <div class="switcher-list">
          <div v-if="loading && rows.length === 0" class="switcher-skeleton">
            <AppSkeleton v-for="n in 6" :key="n" variant="text" width="100%" height="28px" />
          </div>

          <div v-else-if="loadError" class="switcher-state" @click="load()">
            {{ t('common.loadFailed') }}
          </div>

          <div v-else-if="filtered.length === 0" class="switcher-state">
            {{ t('common.empty') }}
          </div>

          <button
            v-for="row in filtered"
            v-else
            :key="row.symbol"
            type="button"
            class="switcher-row"
            :class="{ active: row.symbol === symbol }"
            @click="goTrade(row)"
          >
            <span class="row-pair">
              <CoinIcon :asset="row.base" :size="20" />
              <span class="row-name">{{ row.name }}</span>
              <span class="row-symbol">{{ row.symbol }}</span>
            </span>
            <span class="row-price font-num">
              {{ formatPrice(row.ticker?.lastPrice, priceDigits(row.ticker?.lastPrice)) }}
            </span>
            <span class="row-change font-num" :class="changeClass(row.ticker)">
              {{ formatPercent(row.ticker?.priceChangePercent24h) }}
            </span>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.market-switcher {
  position: relative;
  display: inline-flex;
}

.switcher-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  color: inherit;
  font: inherit;
}

.trigger-inner {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.chevron {
  color: var(--color-text-muted);
  transition: color var(--motion-fast) var(--ease-standard);
}

.switcher-trigger:hover .chevron {
  color: var(--color-text-primary);
}

/* ---------- 弹层 ---------- */
.switcher-popover {
  position: absolute;
  top: calc(100% + var(--space-2));
  left: 0;
  z-index: 60;
  width: min(360px, calc(100vw - var(--space-6)));
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  box-shadow: var(--shadow-2);
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.switcher-pop-enter-active,
.switcher-pop-leave-active {
  transition:
    opacity var(--motion-fast) var(--ease-standard),
    transform var(--motion-fast) var(--ease-standard);
}

.switcher-pop-enter-from,
.switcher-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.switcher-head,
.switcher-row {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(70px, 1fr) minmax(64px, 0.9fr);
  gap: 0 var(--space-3);
  align-items: center;
}

.switcher-head {
  font-size: var(--text-label);
  color: var(--color-text-muted);
  padding: 0 var(--space-2);
}

.switcher-head span:nth-child(n + 2) {
  text-align: right;
}

.switcher-list {
  max-height: 320px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.switcher-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-2);
}

.switcher-state {
  padding: var(--space-6) var(--space-2);
  text-align: center;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  cursor: pointer;
}

.switcher-row {
  border: none;
  background: transparent;
  padding: var(--space-2);
  border-radius: var(--radius-field);
  cursor: pointer;
  text-align: left;
  transition: background-color var(--motion-fast) var(--ease-standard);
}

.switcher-row:hover {
  background: var(--color-surface-hover);
}

.switcher-row.active {
  background: var(--color-brand-soft);
}

.row-pair {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
}

.row-name {
  font-size: var(--text-caption);
  color: var(--color-text-primary);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-symbol {
  font-size: var(--text-label);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.row-price {
  text-align: right;
  font-size: var(--text-caption);
  color: var(--color-text-primary);
}

.row-change {
  text-align: right;
  font-size: var(--text-caption);
}

.row-change.up {
  color: var(--color-positive);
}

.row-change.down {
  color: var(--color-negative);
}

.row-change.neutral {
  color: var(--color-text-muted);
}
</style>
