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

/* ---------- 资金费率倒计时 ----------
 * 周期与 mock 引擎一致：UTC 0/8/16 点结算（每 8 小时）。
 * 进度条用 transform: scaleX() 驱动，不触发布局。
 */
const FUNDING_INTERVAL_MS = 8 * 60 * 60 * 1000
/** 临近结算的预警阈值：30 分钟 */
const NEAR_SETTLEMENT_SEC = 30 * 60

const countdown = ref('--:--:--')
const remainSec = ref<number | null>(null)

function updateCountdown() {
  const target = props.nextFundingTime
  if (target === null || target === undefined) {
    countdown.value = '--:--:--'
    remainSec.value = null
    return
  }
  const remain = Math.max(0, Math.floor((target - Date.now()) / 1000))
  const h = String(Math.floor(remain / 3600)).padStart(2, '0')
  const m = String(Math.floor((remain % 3600) / 60)).padStart(2, '0')
  const s = String(remain % 60).padStart(2, '0')
  countdown.value = `${h}:${m}:${s}`
  remainSec.value = remain
}

const fundingProgress = computed(() => {
  if (remainSec.value === null) return 0
  return Math.min(1, Math.max(0, (remainSec.value * 1000) / FUNDING_INTERVAL_MS))
})

const isNearSettlement = computed(
  () => remainSec.value !== null && remainSec.value <= NEAR_SETTLEMENT_SEC,
)

const fundingText = computed(() =>
  props.fundingRate === null || props.fundingRate === undefined
    ? '--'
    : `${props.fundingRate >= 0 ? '+' : ''}${(props.fundingRate * 100).toFixed(4)}%`,
)

let timer: ReturnType<typeof setInterval> | null = null

onMounted(() => {
  updateCountdown()
  timer = setInterval(updateCountdown, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

type StatItem = { label: string; value: string; colorClass?: string }

const stats = computed<StatItem[]>(() => {
  const base: StatItem[] = [
    {
      label: t('trading.change24h'),
      value: formatPercent(props.ticker?.priceChangePercent24h),
      colorClass: priceClass.value,
    },
    { label: t('trading.high24h'), value: formatPrice(props.ticker?.high24h, priceDigits.value) },
    { label: t('trading.low24h'), value: formatPrice(props.ticker?.low24h, priceDigits.value) },
    {
      label: `${t('trading.vol24h')}(${baseAsset.value})`,
      value: formatAmount(props.ticker?.volume24h),
    },
  ]
  if (props.market === 'spot') {
    base.push({
      label: `${t('trading.vol24h')}(USDT)`,
      value: formatAmount(props.ticker?.quoteVolume24h, 0),
    })
  } else {
    base.push(
      {
        label: t('trading.markPrice'),
        value: formatPrice(props.markPrice ?? null, priceDigits.value),
      },
      {
        label: t('trading.indexPrice'),
        value: formatPrice(props.indexPrice ?? null, priceDigits.value),
      },
    )
  }
  return base
})
</script>

<template>
  <section class="market-header">
    <div class="symbol-block">
      <h1 class="symbol font-num">{{ baseAsset }}<span class="symbol-quote">/{{ QUOTE_ASSET }}</span></h1>
      <UiAppBadge :variant="market === 'spot' ? 'brand' : 'neutral'" size="sm">
        {{ market === 'spot' ? t('trading.spot') : t('trading.perp') }}
      </UiAppBadge>
      <UiAppBadge v-if="market === 'futures'" variant="neutral" size="sm">
        {{ t('trading.usdtM') }}
      </UiAppBadge>
    </div>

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

      <template v-if="market === 'futures'">
        <div class="stat funding-stat">
          <span class="stat-label">{{ t('trading.fundingRate') }}</span>
          <span class="stat-value font-num">{{ fundingText }}</span>
        </div>
        <div class="stat funding-stat">
          <span class="stat-label">{{ t('trading.nextFunding') }}</span>
          <span
            class="countdown-value font-num"
            :class="{ near: isNearSettlement }"
            >{{ countdown }}</span
          >
          <span
            v-if="remainSec !== null"
            class="funding-progress"
            aria-hidden="true"
          >
            <span
              class="funding-progress-fill"
              :class="{ near: isNearSettlement }"
              :style="{ transform: `scaleX(${fundingProgress})` }"
            ></span>
          </span>
        </div>
      </template>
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
  white-space: nowrap;
}

.stat-value {
  font-size: var(--text-caption);
  color: var(--color-text-primary);
  font-weight: 500;
  white-space: nowrap;
}

/* ---------- 资金费率 / 倒计时 ---------- */
.funding-stat .countdown-value {
  font-size: var(--text-caption);
  color: var(--color-text-primary);
  font-weight: 500;
}

.countdown-value.near {
  color: var(--color-warning);
}

.funding-progress {
  display: block;
  width: 72px;
  height: 2px;
  border-radius: 1px;
  background: var(--color-surface-active);
  overflow: hidden;
}

.funding-progress-fill {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--color-brand);
  border-radius: 1px;
  transform-origin: left center;
  /* 每秒推进一格，线性过渡形成连续进度感 */
  transition: transform 1s linear;
}

.funding-progress-fill.near {
  background: var(--color-warning);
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
