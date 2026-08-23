<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getTicker } from '@/api/trading'
import { formatCompact, formatPercent, formatPrice } from '@/utils/format'
import { useNotImplemented } from '@/composables/useNotImplemented'
import type { MarketTicker } from '@/types/market'

definePageMeta({ title: 'Markets' })

type Tab = 'Favorites' | 'Spot' | 'Futures' | 'New'
const activeTab = ref<Tab>('Spot')
const search = ref('')

const router = useRouter()

const { t } = useI18n()
const notImplemented = useNotImplemented()

const MARKETS = [
  { symbol: 'BTCUSDT', name: 'BTC / USDT', leverage: '10x', base: 'BTC' },
  { symbol: 'ETHUSDT', name: 'ETH / USDT', leverage: '', base: 'ETH' },
  { symbol: 'SOLUSDT', name: 'SOL / USDT', leverage: '', base: 'SOL' },
  { symbol: 'XRPUSDT', name: 'XRP / USDT', leverage: '', base: 'XRP' },
  { symbol: 'LINKUSDT', name: 'LINK / USDT', leverage: '', base: 'LINK' },
]

const baseMultipliers: Record<string, number> = {
  BTC: 1, ETH: 0.0537, SOL: 0.00227, XRP: 0.00000908, LINK: 0.000283,
}

const tickers = ref<Record<string, MarketTicker>>({})
const sparklines = ref<Record<string, number[]>>({})
const loading = ref(false)

function generateSparkline(up: boolean): number[] {
  const points: number[] = []
  let v = 50
  for (let i = 0; i < 20; i++) {
    v += (Math.random() - 0.5) * 12 + (up ? 0.6 : -0.6)
    v = Math.max(10, Math.min(90, v))
    points.push(v)
  }
  return points
}

function sparkPath(points: number[]): string {
  if (points.length < 2) return ''
  const step = 60 / (points.length - 1)
  return points
    .map((y, i) => `${i === 0 ? 'M' : 'L'}${i * step},${30 - y * 0.25}`)
    .join(' ')
}

async function load() {
  loading.value = true
  try {
    const btc = await getTicker('BTCUSDT')
    for (const m of MARKETS) {
      const mult = baseMultipliers[m.base] ?? 1
      const change = btc.ticker.priceChangePercent24h + (Math.random() - 0.5) * 6
      tickers.value[m.symbol] = {
        ...btc.ticker,
        symbol: m.symbol,
        lastPrice: btc.ticker.lastPrice * mult,
        priceChange24h: btc.ticker.priceChange24h * mult * (change / (btc.ticker.priceChangePercent24h || 1)),
        priceChangePercent24h: change,
        high24h: btc.ticker.high24h * mult,
        low24h: btc.ticker.low24h * mult,
        volume24h: btc.ticker.volume24h * (0.2 + Math.random()),
        quoteVolume24h: btc.ticker.quoteVolume24h * (0.2 + Math.random()),
      }
      sparklines.value[m.symbol] = generateSparkline(change >= 0)
    }
  } finally {
    loading.value = false
  }
}

const rows = computed(() => {
  let list = MARKETS.map((m) => ({ ...m, ticker: tickers.value[m.symbol] }))
  if (search.value.trim()) {
    const q = search.value.toLowerCase()
    list = list.filter((r) => r.name.toLowerCase().includes(q) || r.symbol.toLowerCase().includes(q))
  }
  return list
})

function goTrade(symbol: string) {
  router.push(`/trade/spot/${symbol}`)
}

onMounted(load)
</script>

<template>
  <div class="markets-page">
    <h1 class="page-title">{{ t('markets.title') }}</h1>

    <div class="panel">
      <div class="panel-toolbar">
        <div class="tabs">
          <button
            v-for="tab in [
              { key: 'Favorites', label: t('markets.tabFavorites') },
              { key: 'Spot', label: t('markets.tabSpot') },
              { key: 'Futures', label: t('markets.tabFutures') },
              { key: 'New', label: t('markets.tabNew') },
            ]"
            :key="tab.key"
            type="button"
            class="tab"
            :class="{ active: activeTab === tab.key }"
            @click="activeTab = tab.key as Tab"
          >
            {{ tab.label }}
          </button>
        </div>
        <div class="toolbar-right">
          <div class="search-box">
            <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <input v-model="search" type="text" :placeholder="t('markets.findCoin')" />
          </div>
          <div class="select-box" @click="notImplemented">{{ t('markets.allZones') }} ▾</div>
        </div>
      </div>

      <div class="table-wrap">
        <table class="market-table">
          <thead>
            <tr>
              <th>{{ t('markets.pair') }}</th>
              <th>{{ t('markets.lastPrice') }}</th>
              <th>{{ t('markets.change24h') }}</th>
              <th>{{ t('markets.highLow24h') }}</th>
              <th>{{ t('markets.volume24h') }}</th>
              <th>{{ t('markets.marketCap') }}</th>
              <th>{{ t('markets.chart24h') }}</th>
              <th>{{ t('markets.action') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.symbol">
              <td>
                <div class="pair-cell">
                  <span class="star" @click="notImplemented">☆</span>
                  <span class="pair-name">{{ row.name }}</span>
                  <span v-if="row.leverage" class="lev-tag">{{ row.leverage }}</span>
                </div>
              </td>
              <td class="num">{{ formatPrice(row.ticker?.lastPrice, row.base === 'BTC' ? 2 : row.base === 'XRP' ? 4 : 2) }}</td>
              <td class="num" :class="(row.ticker?.priceChangePercent24h ?? 0) >= 0 ? 'up' : 'down'">
                {{ formatPercent(row.ticker?.priceChangePercent24h) }}
              </td>
              <td class="num high-low">
                {{ formatPrice(row.ticker?.high24h, 2) }} / {{ formatPrice(row.ticker?.low24h, 2) }}
              </td>
              <td class="num">{{ row.ticker ? formatCompact(row.ticker.volume24h * row.ticker.lastPrice) : '--' }} USDT</td>
              <td class="num">{{ row.ticker ? formatCompact(row.ticker.volume24h * row.ticker.lastPrice * 12) : '--' }}</td>
              <td>
                <svg v-if="sparklines[row.symbol]" class="sparkline" viewBox="0 0 60 30" preserveAspectRatio="none">
                  <path :d="sparkPath(sparklines[row.symbol]!)" :class="(row.ticker?.priceChangePercent24h ?? 0) >= 0 ? 'up' : 'down'" />
                </svg>
              </td>
              <td>
                <button type="button" class="trade-btn" @click="goTrade(row.symbol)">{{ t('markets.trade') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="loading && rows.length === 0" class="empty">{{ t('markets.loading') }}</div>
        <div v-else-if="rows.length === 0" class="empty">{{ t('markets.noMarkets') }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.markets-page {
  max-width: 1440px;
  margin: 0 auto;
  padding: 32px 24px 64px;
}

.page-title {
  font-size: 28px;
  font-weight: 700;
  color: var(--color-text);
  margin: 0 0 24px;
}

.panel {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
  flex-wrap: wrap;
}

.tabs {
  display: flex;
  gap: 4px;
}

.tab {
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 14px;
  font-weight: 500;
  padding: 8px 16px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.15s;
}

.tab:hover {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.tab.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
  position: relative;
}

.tab.active::after {
  content: '';
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 2px;
  height: 2px;
  background: var(--color-accent);
  border-radius: 1px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 0 12px;
  height: 36px;
  min-width: 180px;
}

.search-icon {
  width: 16px;
  height: 16px;
  color: var(--color-text-tertiary);
}

.search-box input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  color: var(--color-text);
  font-size: 13px;
  min-width: 0;
}

.select-box {
  height: 36px;
  padding: 0 12px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-size: 13px;
  display: flex;
  align-items: center;
  cursor: pointer;
}

.table-wrap {
  overflow-x: auto;
}

.market-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 900px;
}

.market-table th {
  text-align: left;
  padding: 14px 16px;
  color: var(--color-text-secondary);
  font-weight: 500;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.market-table td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.market-table tbody tr:hover {
  background: var(--color-bg-hover);
}

.pair-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.star {
  color: var(--color-text-tertiary);
  cursor: pointer;
  font-size: 16px;
}

.pair-name {
  color: var(--color-text);
  font-weight: 600;
}

.lev-tag {
  font-size: 10px;
  color: var(--color-text-tertiary);
  border: 1px solid var(--color-border-strong);
  border-radius: 4px;
  padding: 1px 5px;
}

.num {
  color: var(--color-text);
  font-family: var(--font-mono);
  text-align: right;
}

.num.up {
  color: var(--color-up);
}

.num.down {
  color: var(--color-down);
}

.high-low {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.sparkline {
  width: 70px;
  height: 28px;
}

.sparkline path {
  fill: none;
  stroke-width: 1.5;
}

.sparkline path.up {
  stroke: var(--color-up);
}

.sparkline path.down {
  stroke: var(--color-down);
}

.trade-btn {
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-accent);
  font-size: 12px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.15s;
}

.trade-btn:hover {
  border-color: var(--color-accent);
  background: var(--color-accent-soft);
}

.empty {
  padding: 48px;
  text-align: center;
  color: var(--color-text-secondary);
}

@media (max-width: 768px) {
  .markets-page {
    padding: 24px 16px 48px;
  }

  .panel-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-right {
    justify-content: flex-end;
  }
}
</style>
