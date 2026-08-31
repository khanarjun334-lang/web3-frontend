<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ArrowLeftRight, Loader2 } from '@lucide/vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import { formatAmount } from '@/utils/format'
import { priceDigitsFor } from '@/utils/precision'
import type { Trade } from '@/types/trading'

const props = withDefaults(
  defineProps<{
    trades: Trade[]
    lastPrice: number | null
    loading?: boolean
    /** 基准币名称，用于表头（如 BTC） */
    baseAsset?: string
  }>(),
  { loading: false, baseAsset: 'BTC' },
)

const { t } = useI18n()

const priceDigits = computed(() => priceDigitsFor(props.lastPrice))

/** 最新一条成交 ID：用于首行一次 soft flash */
const latestId = ref<string | number>('')
let latestTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => props.trades[0]?.id,
  (id, oldId) => {
    if (id !== undefined && id !== oldId) {
      latestId.value = id
      if (latestTimer) clearTimeout(latestTimer)
      latestTimer = setTimeout(() => {
        if (latestId.value === id) latestId.value = ''
        latestTimer = null
      }, 120)
    }
  },
)

/** 秒级时间戳 → HH:MM:SS，LRU 缓存避免每帧 new Date（30 行×1Hz） */
const timeCache = new Map<number, string>()
const TIME_CACHE_LIMIT = 120
function timeOf(ts: number): string {
  const cached = timeCache.get(ts)
  if (cached) return cached
  const d = new Date(ts * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  const str = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  timeCache.set(ts, str)
  if (timeCache.size > TIME_CACHE_LIMIT) {
    const first = timeCache.keys().next().value
    if (first !== undefined) timeCache.delete(first)
  }
  return str
}

onBeforeUnmount(() => {
  if (latestTimer) clearTimeout(latestTimer)
})
</script>

<template>
  <UiAppPanel class="recent-trades-panel" :title="t('trading.recentTrades')" flush>
    <template #actions>
      <UiAppBadge variant="positive" size="sm" dot>LIVE</UiAppBadge>
    </template>

    <div class="col-head">
      <span>{{ t('trading.price') }}(USDT)</span>
      <span>{{ t('trading.amountLabel') }}({{ baseAsset }})</span>
      <span>{{ t('trading.time') }}</span>
      <span>{{ t('trading.side') }}</span>
    </div>

    <div class="trades-body">
      <div v-if="loading && trades.length === 0" class="trades-loading" aria-hidden="true">
        <Loader2 class="spin-icon" :size="24" aria-hidden="true" />
        <span class="loading-text">{{ t('trading.loadingTrades') }}</span>
      </div>

      <AppEmpty
        v-else-if="!loading && trades.length === 0"
        :icon="ArrowLeftRight"
        :text="t('trading.noTrades')"
      />

      <TransitionGroup v-else name="trade-enter" tag="div" class="trades-list">
        <div
          v-for="trade in trades"
          :key="trade.id"
          class="trade-row"
          :class="[trade.side, { 'is-new': trade.id === latestId }]"
        >
          <span class="cell price" :class="trade.side">
            <TradingPriceFlash :value="trade.price" :digits="priceDigits" />
          </span>
          <span class="cell">{{ formatAmount(trade.amount, 3) }}</span>
          <span class="cell time">{{ timeOf(trade.time) }}</span>
          <span class="cell side">{{ trade.side === 'buy' ? t('trading.buySide') : t('trading.sellSide') }}</span>
        </div>
      </TransitionGroup>
    </div>
  </UiAppPanel>
</template>

<style scoped>
.recent-trades-panel {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* panel-body 撑满面板并约束高度，trades-body 才能形成有效滚动区（滚轮查看更多成交） */
.recent-trades-panel :deep(.panel-body) {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.col-head {
  display: grid;
  grid-template-columns: minmax(78px, 1.2fr) minmax(56px, 1fr) minmax(56px, 1fr) minmax(42px, 1fr);
  gap: 0 var(--space-2);
  padding: var(--space-1) var(--space-3);
  font-size: var(--text-label);
  color: var(--color-text-muted);
  border-bottom: 1px solid var(--color-border);
  flex: 0 0 auto;
}

.col-head span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.col-head span:nth-child(n + 2) {
  text-align: right;
}

.trades-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

.trades-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.spin-icon {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.trades-list {
  display: flex;
  flex-direction: column;
}

.trade-row {
  display: grid;
  grid-template-columns: minmax(78px, 1.2fr) minmax(56px, 1fr) minmax(56px, 1fr) minmax(42px, 1fr);
  gap: 0 var(--space-2);
  padding: 3px var(--space-3);
  font-size: var(--text-caption);
  line-height: 20px;
}

.trade-row:hover {
  background: var(--color-surface-hover);
}

.trade-row.buy .cell.price,
.trade-row.buy .cell.side {
  color: var(--color-positive);
}

.trade-row.sell .cell.price,
.trade-row.sell .cell.side {
  color: var(--color-negative);
}

.trade-row.buy.is-new {
  background: var(--color-positive-soft);
}

.trade-row.sell.is-new {
  background: var(--color-negative-soft);
}

/* 入场动画只留 opacity/transform（Composite 层，不触发 Paint）。
 * background-color 过渡在高频插入时会造成持续重绘，已移除；
 * is-new 高亮仍保留，但改为即时背景（无过渡）。 */
.trade-enter-active {
  transition:
    opacity var(--motion-base) var(--ease-standard),
    transform var(--motion-base) var(--ease-standard);
}

.trade-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}

.cell {
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell.price {
  text-align: left;
}

.cell.price :deep(.price-flash) {
  color: inherit;
}

.cell.time {
  color: var(--color-text-muted);
  font-size: var(--text-label);
}

.cell.side {
  font-size: var(--text-label);
}
</style>
