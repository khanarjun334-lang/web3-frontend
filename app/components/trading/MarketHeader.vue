<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { formatAmount, formatPercent, formatPrice } from '@/utils/format'
import { BASE_ASSET, DEFAULT_SYMBOL, QUOTE_ASSET } from '@/utils/constants'
import { usePrecision } from '@/composables/usePrecision'
import type { Market, MarketTicker } from '@/types/market'

const props = withDefaults(
  defineProps<{
    market: Market
    symbol?: string
    ticker: MarketTicker | null
    isUp: boolean
    markPrice?: number | null
    indexPrice?: number | null
    fundingRate?: number | null
    nextFundingTime?: number | null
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

const fundingText = computed(() =>
  props.fundingRate === null || props.fundingRate === undefined
    ? '--'
    : `${props.fundingRate >= 0 ? '+' : ''}${(props.fundingRate * 100).toFixed(4)}%`,
)

const countdown = ref('--:--:--')

function updateCountdown() {
  const target = props.nextFundingTime
  if (target === null || target === undefined) {
    countdown.value = '--:--:--'
    return
  }
  const remain = Math.max(0, Math.floor((target - Date.now()) / 1000))
  const h = String(Math.floor(remain / 3600)).padStart(2, '0')
  const m = String(Math.floor((remain % 3600) / 60)).padStart(2, '0')
  const s = String(remain % 60).padStart(2, '0')
  countdown.value = `${h}:${m}:${s}`
}

let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  updateCountdown()
  timer = setInterval(updateCountdown, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const stats = computed(() => {
  const base = [
    {
      label: t('trading.change24h'),
      value: formatPercent(props.ticker?.priceChangePercent24h),
      colorClass: priceClass.value,
    },
    { label: t('trading.high24h'), value: formatPrice(props.ticker?.high24h, priceDigits.value) },
    { label: t('trading.low24h'), value: formatPrice(props.ticker?.low24h, priceDigits.value) },
    { label: `${t('trading.vol24h')}(${baseAsset.value})`, value: formatAmount(props.ticker?.volume24h) },
  ]
  if (props.market === 'spot') {
    base.push({
      label: `${t('trading.vol24h')}(USDT)`,
      value: formatAmount(props.ticker?.quoteVolume24h, 0),
    })
  } else {
    base.push(
      { label: t('trading.markPrice'), value: formatPrice(props.markPrice ?? null, priceDigits.value) },
      { label: t('trading.indexPrice'), value: formatPrice(props.indexPrice ?? null, priceDigits.value) },
    )
  }
  return base
})
</script>

<template>
  <section class="market-header">
    <div class="symbol-block">
      <h1 class="symbol">{{ baseAsset }}<span class="symbol-quote">/{{ QUOTE_ASSET }}</span></h1>
      <span class="tag">{{ market === 'spot' ? t('trading.spot') : t('trading.perp') }}</span>
      <span v-if="market === 'futures'" class="tag subtle">{{ t('trading.usdtM') }}</span>
    </div>

    <div class="price-block">
      <div class="price-row">
        <span class="last-price" :class="priceClass">
          {{ formatPrice(ticker?.lastPrice, priceDigits) }}
        </span>
        <span class="change-badge" :class="priceClass">
          {{ formatPercent(ticker?.priceChangePercent24h) }}
        </span>
      </div>
    </div>

    <div class="stats">
      <div v-for="item in stats" :key="item.label" class="stat">
        <span class="stat-label">{{ item.label }}</span>
        <span class="stat-value" :class="item.colorClass">{{ item.value }}</span>
      </div>

      <template v-if="market === 'futures'">
        <div class="stat">
          <span class="stat-label">{{ t('trading.fundingRate') }}</span>
          <span class="stat-value funding">{{ fundingText }}</span>
        </div>
        <div class="stat">
          <span class="stat-label">{{ t('trading.nextFunding') }}</span>
          <span class="stat-value countdown">{{ countdown }}</span>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.market-header {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 10px 14px;
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  flex-wrap: wrap;
  flex: 0 0 auto;
}

.symbol-block {
  display: flex;
  align-items: center;
  gap: 8px;
}

.symbol {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}

.symbol-quote {
  color: var(--color-text-secondary);
  font-weight: 500;
}

.tag {
  font-size: 10px;
  color: var(--color-accent);
  border: 1px solid var(--color-accent);
  border-radius: 4px;
  padding: 1px 6px;
}

.tag.subtle {
  color: var(--color-text-secondary);
  border-color: var(--color-border-strong);
}

.price-block {
  min-width: 180px;
}

.price-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.last-price {
  font-size: 22px;
  font-weight: 700;
  font-family: var(--font-mono);
  line-height: 1;
}

.change-badge {
  font-size: 13px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  background: var(--color-bg-hover);
  font-family: var(--font-mono);
}

.stats {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  margin-left: auto;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.stat-label {
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.stat-value {
  font-size: 12px;
  color: var(--color-text);
  font-family: var(--font-mono);
  font-weight: 500;
}

.stat-value.funding {
  color: var(--color-accent);
}

.stat-value.countdown {
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}

.up {
  color: var(--color-up) !important;
}

.down {
  color: var(--color-down) !important;
}

@media (max-width: 900px) {
  .market-header {
    gap: 14px;
  }

  .stats {
    margin-left: 0;
    width: 100%;
  }
}
</style>
