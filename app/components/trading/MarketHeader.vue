<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Star } from '@lucide/vue'
import { formatAmount, formatPercent, formatPrice } from '@/utils/format'
import { BASE_ASSET, DEFAULT_SYMBOL, QUOTE_ASSET } from '@/utils/constants'
import { usePrecision } from '@/composables/usePrecision'
import CoinIcon from '@/components/common/CoinIcon.vue'
import MarketSwitcher from '@/components/trading/MarketSwitcher.vue'
import type { MarketTicker } from '@/types/market'

const props = withDefaults(
  defineProps<{
    symbol?: string
    ticker: MarketTicker | null
    isUp: boolean
  }>(),
  { symbol: DEFAULT_SYMBOL },
)

const { t } = useI18n()

const baseAsset = computed(() =>
  props.symbol.endsWith(QUOTE_ASSET)
    ? props.symbol.slice(0, props.symbol.length - QUOTE_ASSET.length)
    : BASE_ASSET,
)

const priceClass = computed(() => (props.isUp ? 'up' : 'down'))

const { digits: priceDigits } = usePrecision(() => props.ticker?.lastPrice)

type StatItem = { label: string; value: string; colorClass?: string }

const stats = computed<StatItem[]>(() => [
  { label: t('trading.high24h'), value: formatPrice(props.ticker?.high24h, priceDigits.value) },
  { label: t('trading.low24h'), value: formatPrice(props.ticker?.low24h, priceDigits.value) },
  {
    label: `${t('trading.vol24h')}(${baseAsset.value})`,
    value: formatAmount(props.ticker?.volume24h),
  },
  {
    label: `${t('trading.vol24h')}(USDT)`,
    value: formatAmount(props.ticker?.quoteVolume24h, 0),
  },
])

/* ---------- 自选星标（localStorage，与 markets 页共用同一 key） ---------- */
const FAV_STORAGE_KEY = 'demo-exchange:favorites'

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}

const favorites = ref<string[]>(loadFavorites())

watch(favorites, (list) => {
  localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(list))
}, { deep: true })

const isFavorite = computed(() => favorites.value.includes(props.symbol))

function toggleFavorite() {
  if (!props.symbol) return
  favorites.value = isFavorite.value
    ? favorites.value.filter((s) => s !== props.symbol)
    : [...favorites.value, props.symbol]
}
</script>

<template>
  <section class="market-header">
    <MarketSwitcher :symbol="symbol">
      <div class="symbol-block">
        <CoinIcon :asset="baseAsset" :size="28" />
        <h1 class="symbol font-num">{{ baseAsset }}<span class="symbol-quote">/{{ QUOTE_ASSET }}</span></h1>
        <UiAppBadge variant="brand" size="sm">{{ t('trading.spot') }}</UiAppBadge>
      </div>
    </MarketSwitcher>

    <button
      type="button"
      class="fav-btn"
      :class="{ active: isFavorite }"
      :aria-pressed="isFavorite"
      :title="isFavorite ? t('markets.removeFavorite') : t('markets.addFavorite')"
      @click="toggleFavorite"
    >
      <Star :size="16" :fill="isFavorite ? 'currentColor' : 'none'" aria-hidden="true" />
    </button>

    <div class="price-block">
      <TradingPriceDisplay :value="ticker?.lastPrice ?? null" :digits="priceDigits" size="md" />
      <span
        class="change-badge font-num"
        :class="[ticker ? priceClass : 'neutral']"
      >
        {{ formatPercent(ticker?.priceChangePercent24h) }}
      </span>
    </div>

    <div class="stats">
      <div v-for="item in stats" :key="item.label" class="stat">
        <span class="stat-label">{{ item.label }}</span>
        <span class="stat-value font-num" :class="item.colorClass">{{ item.value }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.market-header {
  display: flex;
  align-items: center;
  gap: var(--space-6);
  padding: var(--space-2) var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  box-shadow: inset 0 1px 0 var(--border-highlight);
  flex-wrap: wrap;
  flex: 0 0 auto;
}

/* ---------- 交易对 ---------- */
.symbol-block {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.symbol {
  font-size: var(--text-h2);
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
  line-height: var(--leading-tight);
}

.symbol-quote {
  color: var(--color-text-secondary);
  font-weight: 500;
}

.fav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.fav-btn:hover {
  color: var(--color-warning);
  background: var(--color-surface-hover);
}

.fav-btn.active {
  color: var(--color-warning);
}

/* ---------- 大价 ---------- */
.price-block {
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
  min-width: 200px;
}

.change-badge {
  font-size: var(--text-caption);
  font-weight: 600;
  padding: 2px var(--space-2);
  border-radius: var(--radius-chip);
}

.change-badge.neutral {
  color: var(--color-text-muted);
  background: var(--color-surface-hover);
}

.change-badge.up {
  color: var(--color-positive);
  background: var(--color-positive-soft);
}

.change-badge.down {
  color: var(--color-negative);
  background: var(--color-negative-soft);
}

/* ---------- 统计组：竖分隔线建立节奏 ---------- */
.stats {
  display: flex;
  align-items: stretch;
  gap: var(--space-5);
  flex-wrap: wrap;
  margin-left: auto;
}

.stat {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  padding-left: var(--space-5);
  border-left: 1px solid var(--color-border);
}

.stat:first-child {
  padding-left: 0;
  border-left: none;
}

.stat-label {
  font-size: var(--text-label);
  color: var(--color-text-muted);
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.stat-value {
  font-size: var(--text-sm);
  color: var(--color-text-primary);
  font-weight: 500;
  white-space: nowrap;
}

.up {
  color: var(--color-positive) !important;
}

.down {
  color: var(--color-negative) !important;
}

@media (max-width: 900px) {
  .market-header {
    gap: var(--space-3);
  }

  .stats {
    margin-left: 0;
    width: 100%;
  }

  .stat,
  .stat:first-child {
    padding-left: 0;
    border-left: none;
  }
}
</style>
