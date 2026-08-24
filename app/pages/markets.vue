<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getAllTickers, getMarkets } from '@/api/trading'
import { formatCompact, formatPercent, formatPrice } from '@/utils/format'
import type { MarketTicker } from '@/types/market'
import type { MarketSummary } from '@/api/adapters'

definePageMeta({ title: 'Markets' })

type Tab = 'Favorites' | 'Spot' | 'Futures'
const activeTab = ref<Tab>('Spot')
const search = ref('')

const router = useRouter()

const { t } = useI18n()

interface MarketRow extends MarketSummary {
  ticker: MarketTicker | null
  favorite: boolean
}

/* ---------- 收藏：纯前端 localStorage，后端暂无收藏接口 ---------- */
const FAV_STORAGE_KEY = 'demo-exchange:favorites'

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

const favorites = ref<string[]>(loadFavorites())

function toggleFavorite(symbol: string) {
  favorites.value = favorites.value.includes(symbol)
    ? favorites.value.filter((s) => s !== symbol)
    : [...favorites.value, symbol]
  localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites.value))
}

/* ---------- 市场列表与全量 ticker（动态接口，禁止硬编码市场集合） ---------- */
const markets = ref<MarketRow[]>([])
const loading = ref(false)
const loadError = ref(false)

async function load() {
  loading.value = true
  loadError.value = false
  try {
    const [summaries, tickers] = await Promise.all([getMarkets(), getAllTickers()])
    markets.value = summaries.map((summary) => ({
      ...summary,
      ticker: tickers.get(summary.symbol) ?? null,
      favorite: favorites.value.includes(summary.symbol),
    }))
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

/** 按数量级自适应价格小数位 */
function priceDigits(value: number | null | undefined): number {
  const v = Math.abs(value ?? 0)
  if (v === 0) return 2
  if (v < 0.01) return 6
  if (v < 1) return 5
  if (v < 100) return 3
  return 2
}

const rows = computed(() => {
  let list = markets.value.map((row) => ({
    ...row,
    favorite: favorites.value.includes(row.symbol),
  }))
  if (activeTab.value === 'Favorites') {
    list = list.filter((row) => row.favorite)
  }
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
              <th class="right">{{ t('markets.action') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.symbol">
              <td>
                <div class="pair-cell">
                  <span class="star" :class="{ active: row.favorite }" @click="toggleFavorite(row.symbol)">
                    {{ row.favorite ? '★' : '☆' }}
                  </span>
                  <span class="pair-name">{{ row.name }}</span>
                </div>
              </td>
              <td class="num">{{ formatPrice(row.ticker?.lastPrice, priceDigits(row.ticker?.lastPrice)) }}</td>
              <td class="num" :class="(row.ticker?.priceChangePercent24h ?? 0) >= 0 ? 'up' : 'down'">
                {{ formatPercent(row.ticker?.priceChangePercent24h) }}
              </td>
              <td class="num high-low">
                {{ formatPrice(row.ticker?.high24h, priceDigits(row.ticker?.high24h)) }} /
                {{ formatPrice(row.ticker?.low24h, priceDigits(row.ticker?.low24h)) }}
              </td>
              <td class="num">
                {{ row.ticker ? `${formatCompact(row.ticker.quoteVolume24h)} ${row.quote}` : '--' }}
              </td>
              <td class="right">
                <button type="button" class="trade-btn" @click="goTrade(row.symbol)">{{ t('markets.trade') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-if="loading && rows.length === 0" class="empty">{{ t('markets.loading') }}</div>
        <div v-else-if="activeTab === 'Futures'" class="empty">{{ t('markets.futuresEmpty') }}</div>
        <div v-else-if="rows.length === 0 && activeTab === 'Favorites'" class="empty">{{ t('markets.favoritesEmpty') }}</div>
        <div v-else-if="loadError" class="empty">
          {{ t('common.loadFailed') }}
          <button type="button" class="retry-btn" @click="load">{{ t('common.retry') }}</button>
        </div>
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

.table-wrap {
  overflow-x: auto;
}

.market-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 760px;
}

.market-table th {
  text-align: left;
  padding: 14px 16px;
  color: var(--color-text-secondary);
  font-weight: 500;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.market-table th.right,
.market-table td.right {
  text-align: right;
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
  transition: color 0.15s;
}

.star:hover,
.star.active {
  color: #f4c542;
}

.pair-name {
  color: var(--color-text);
  font-weight: 600;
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
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.retry-btn {
  height: 32px;
  padding: 0 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-accent);
  font-size: 13px;
  cursor: pointer;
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
