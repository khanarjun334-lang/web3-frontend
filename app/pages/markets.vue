<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getAllTickers, getMarkets } from '@/api/trading'
import { formatCompact, formatPercent, formatPrice } from '@/utils/format'
import type { MarketTicker } from '@/types/market'
import type { MarketSummary } from '@/api/adapters'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppTabs from '@/components/ui/AppTabs.vue'
import PriceFlash from '@/components/trading/PriceFlash.vue'
import SparklineCell from '@/components/trading/SparklineCell.vue'
import PriceDisplay from '@/components/trading/PriceDisplay.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import { useFavorites } from '@/composables/useFavorites'
import { priceDigitsForDisplay } from '@/utils/precision'
import { isBypassEnabled } from '@/composables/useBypassAuth'
import { ArrowDown, ArrowUp, Search, Star } from '@lucide/vue'

definePageMeta({ title: 'Markets' })

type Tab = 'Favorites' | 'Spot' | 'Futures'
const activeTab = ref<Tab>('Spot')
const search = ref('')

const router = useRouter()
const localePath = useLocalePath()
const { t } = useI18n()

interface MarketRow extends MarketSummary {
  ticker: MarketTicker | null
}

/* ---------- 收藏：useFavorites 单例，浅监听 + 跨 Tab 同步 ---------- */
const { favorites, toggleFavorite } = useFavorites()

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
    }))
    // 若后端返回空，快退到 Mock 保证不白屏（截图“加载失败”优化）
    if (markets.value.length === 0) throw new Error('empty markets')
  } catch {
    // Mock 兜底仅限开发环境；生产显示错误态（避免把假行情当真行情）
    if (isBypassEnabled()) {
      try {
        const { createMockTicker } = await import('@/mocks/marketMock')
        const mockSymbols = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'DOTUSDT', 'MATICUSDT', 'LINKUSDT', 'LTCUSDT']
        markets.value = mockSymbols.map((sym) => {
          const base = sym.replace(/USDT$/, '')
          return {
            symbol: sym,
            name: `${base} / USDT`,
            base,
            quote: 'USDT',
            ticker: createMockTicker(sym),
          }
        })
        loadError.value = false
      } catch {
        loadError.value = true
      }
    } else {
      loadError.value = true
    }
  } finally {
    loading.value = false
  }
}

const tabs = computed(() => [
  { key: 'Favorites', label: t('markets.tabFavorites') },
  { key: 'Spot', label: t('markets.tabSpot') },
  { key: 'Futures', label: t('markets.tabFutures') },
])

/** 按数量级自适应价格小数位（统一经 priceDigitsForDisplay） */
function priceDigits(value: number | null | undefined): number {
  return priceDigitsForDisplay(value)
}

/* ---------- 表头排序 ---------- */
type SortKey = 'price' | 'change' | 'volume'
const sortKey = ref<SortKey>('volume')
const sortDir = ref<1 | -1>(-1)

function setSort(key: SortKey) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 1 ? -1 : 1
  } else {
    sortKey.value = key
    // 新列默认按业务直觉给方向：价格升序、涨跌/成交额降序
    sortDir.value = key === 'price' ? 1 : -1
  }
}

function sortValue(row: MarketRow): number {
  const t = row.ticker
  if (sortKey.value === 'price') return t?.lastPrice ?? 0
  if (sortKey.value === 'change') return t?.priceChangePercent24h ?? 0
  return t?.quoteVolume24h ?? 0
}

const rows = computed(() => {
  let list = markets.value
  if (activeTab.value === 'Favorites') {
    list = list.filter((row) => favorites.value.includes(row.symbol))
  }
  // 合约未上线：Tab 下不展示现货数据（空态由模板的 markets.futuresEmpty 呈现）
  if (activeTab.value === 'Futures') {
    list = []
  }
  if (search.value.trim()) {
    const q = search.value.toLowerCase()
    list = list.filter(
      (r) => r.name.toLowerCase().includes(q) || r.symbol.toLowerCase().includes(q),
    )
  }
  const dir = sortDir.value
  return [...list].sort((a, b) => (sortValue(a) - sortValue(b)) * dir)
})

const isEmpty = computed(() => rows.value.length === 0)

function goTrade(symbol: string) {
  // 经 localePath 保持当前语言前缀（/en/markets → /en/trade/spot/...）
  router.push(localePath(`/trade/spot/${symbol}`))
}

onMounted(load)
</script>

<template>
  <div class="markets-page">
    <h1 class="page-title">{{ t('markets.title') }}</h1>

    <AppPanel flush>
      <div class="market-toolbar">
        <AppTabs
          :tabs="tabs"
          :model-value="activeTab"
          size="md"
          @update:model-value="activeTab = $event as Tab"
        />
        <AppInput v-model="search" class="market-search" size="sm" :placeholder="t('markets.findCoin')">
          <template #prefix>
            <Search :size="14" />
          </template>
        </AppInput>
      </div>

      <!-- Desktop table -->
      <div class="table-wrap desktop-only">
        <table class="market-table">
          <thead>
            <tr>
              <th>{{ t('markets.pair') }}</th>
              <th class="num">
                <button type="button" class="sort-btn" :class="{ active: sortKey === 'price' }" @click="setSort('price')">
                  {{ t('markets.lastPrice') }}
                  <ArrowUp v-if="sortKey === 'price' && sortDir === 1" :size="12" aria-hidden="true" />
                  <ArrowDown v-else-if="sortKey === 'price'" :size="12" aria-hidden="true" />
                </button>
              </th>
              <th class="num">
                <button type="button" class="sort-btn" :class="{ active: sortKey === 'change' }" @click="setSort('change')">
                  {{ t('markets.change24h') }}
                  <ArrowUp v-if="sortKey === 'change' && sortDir === 1" :size="12" aria-hidden="true" />
                  <ArrowDown v-else-if="sortKey === 'change'" :size="12" aria-hidden="true" />
                </button>
              </th>
              <th class="num">{{ t('markets.highLow24h') }}</th>
              <th class="num spark-th">{{ t('markets.chart24h') }}</th>
              <th class="num">
                <button type="button" class="sort-btn" :class="{ active: sortKey === 'volume' }" @click="setSort('volume')">
                  {{ t('markets.volume24h') }}
                  <ArrowUp v-if="sortKey === 'volume' && sortDir === 1" :size="12" aria-hidden="true" />
                  <ArrowDown v-else-if="sortKey === 'volume'" :size="12" aria-hidden="true" />
                </button>
              </th>
              <th class="action">{{ t('markets.action') }}</th>
            </tr>
          </thead>
          <tbody>
            <template v-if="loading && isEmpty">
              <tr v-for="n in 8" :key="`sk-${n}`" class="skeleton-row">
                <td><AppSkeleton variant="text" width="120px" /></td>
                <td class="num"><AppSkeleton variant="text" width="90px" /></td>
                <td class="num"><AppSkeleton variant="text" width="70px" /></td>
                <td class="num"><AppSkeleton variant="text" width="140px" /></td>
                <td class="num"><AppSkeleton variant="text" width="96px" /></td>
                <td class="num"><AppSkeleton variant="text" width="100px" /></td>
                <td class="action"><AppSkeleton variant="text" width="56px" /></td>
              </tr>
            </template>
            <tr v-for="row in rows" v-else :key="row.symbol">
              <td>
                <div class="pair-cell">
                  <AppButton
                    variant="ghost"
                    size="sm"
                    class="favorite-btn"
                    :class="{ active: favorites.includes(row.symbol) }"
                    :aria-label="favorites.includes(row.symbol) ? t('markets.removeFavorite') : t('markets.addFavorite')"
                    @click="toggleFavorite(row.symbol)"
                  >
                    <Star :size="16" :fill="favorites.includes(row.symbol) ? 'currentColor' : 'none'" />
                  </AppButton>
                  <CoinIcon :asset="row.base" :size="24" />
                  <span class="pair-name">{{ row.name }}</span>
                  <span class="pair-symbol">{{ row.symbol }}</span>
                </div>
              </td>
              <td class="num font-num">
                {{ formatPrice(row.ticker?.lastPrice, priceDigits(row.ticker?.lastPrice)) }}
              </td>
              <td class="num font-num">
                <PriceFlash
                  :value="row.ticker?.priceChangePercent24h ?? null"
                  :text="formatPercent(row.ticker?.priceChangePercent24h)"
                  :digits="2"
                  colorize
                />
              </td>
              <td class="num font-num high-low">
                {{ formatPrice(row.ticker?.high24h, priceDigits(row.ticker?.high24h)) }} /
                {{ formatPrice(row.ticker?.low24h, priceDigits(row.ticker?.low24h)) }}
              </td>
              <td class="num">
                <SparklineCell :symbol="row.symbol" />
              </td>
              <td class="num font-num">
                {{ row.ticker ? `${formatCompact(row.ticker.quoteVolume24h)} ${row.quote}` : '--' }}
              </td>
              <td class="action">
                <AppButton variant="secondary" size="sm" @click="goTrade(row.symbol)">
                  {{ t('markets.trade') }}
                </AppButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Card grid：769~1100 两列 / ≤768 单列 -->
      <div class="mobile-list">
        <template v-if="loading && isEmpty">
          <div v-for="n in 6" :key="`msk-${n}`" class="market-card skeleton">
            <AppSkeleton variant="text" width="40%" />
            <AppSkeleton variant="text" width="60%" />
            <AppSkeleton variant="text" width="80%" />
          </div>
        </template>
        <div v-for="row in rows" v-else :key="`m-${row.symbol}`" class="market-card">
          <!-- 头行：自选 + 交易对 + 交易入口 -->
          <div class="card-header">
            <div class="pair-cell">
              <button
                type="button"
                class="favorite-btn"
                :class="{ active: favorites.includes(row.symbol) }"
                :aria-label="favorites.includes(row.symbol) ? t('markets.removeFavorite') : t('markets.addFavorite')"
                @click="toggleFavorite(row.symbol)"
              >
                <Star :size="16" :fill="favorites.includes(row.symbol) ? 'currentColor' : 'none'" />
              </button>
              <CoinIcon :asset="row.base" :size="22" />
              <span class="pair-name">{{ row.name }}</span>
              <span class="pair-symbol">{{ row.symbol }}</span>
            </div>
            <AppButton variant="secondary" size="sm" @click="goTrade(row.symbol)">
              {{ t('markets.trade') }}
            </AppButton>
          </div>

          <!-- 主行：大价（拆层+flash）+ 涨跌徽章，行情卡的主角 -->
          <div class="card-primary">
            <PriceDisplay
              :value="row.ticker?.lastPrice ?? null"
              :digits="priceDigits(row.ticker?.lastPrice)"
              size="md"
            />
            <PriceFlash
              :value="row.ticker?.priceChangePercent24h ?? null"
              :text="formatPercent(row.ticker?.priceChangePercent24h)"
              :digits="2"
              colorize
            />
          </div>

          <!-- 次行：高低 / 成交量 + 走势 -->
          <div class="card-meta">
            <div class="meta-col">
              <div class="meta-row">
                <span class="card-label">{{ t('markets.highLow24h') }}</span>
                <span class="meta-value font-num high-low">
                  {{ formatPrice(row.ticker?.high24h, priceDigits(row.ticker?.high24h)) }} /
                  {{ formatPrice(row.ticker?.low24h, priceDigits(row.ticker?.low24h)) }}
                </span>
              </div>
              <div class="meta-row">
                <span class="card-label">{{ t('markets.volume24h') }}</span>
                <span class="meta-value font-num">
                  {{ row.ticker ? `${formatCompact(row.ticker.quoteVolume24h)} ${row.quote}` : '--' }}
                </span>
              </div>
            </div>
            <SparklineCell class="meta-spark" :symbol="row.symbol" />
          </div>
        </div>
      </div>

      <!-- Empty states -->
      <div v-if="!loading && isEmpty" class="empty-state">
        <img v-if="activeTab === 'Favorites'" src="/images/empty-star.webp" class="empty-art" alt="" loading="lazy">
        <p v-if="loadError" class="empty-text">
          {{ t('common.loadFailed') }}
          <AppButton variant="secondary" size="sm" @click="load">{{ t('common.retry') }}</AppButton>
        </p>
        <p v-else-if="activeTab === 'Futures'" class="empty-text">{{ t('markets.futuresEmpty') }}</p>
        <p v-else-if="activeTab === 'Favorites'" class="empty-text">{{ t('markets.favoritesEmpty') }}</p>
        <p v-else class="empty-text">{{ t('markets.noMarkets') }}</p>
      </div>
    </AppPanel>
  </div>
</template>

<style scoped>
.markets-page {
  max-width: 1440px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-12);
}

.page-title {
  font-size: var(--text-h1);
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 var(--space-6);
}

.market-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  flex-wrap: wrap;
}

.market-search {
  width: 220px;
}

.table-wrap {
  overflow-x: auto;
}

.market-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
  min-width: 760px;
}

.market-table th {
  text-align: left;
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

/* 可排序表头按钮：与 th 文案规格一致，激活列用 brand 色标识 */
.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: none;
  background: transparent;
  padding: 0;
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
}

.sort-btn:hover {
  color: var(--color-text-primary);
}

.sort-btn.active {
  color: var(--color-brand);
}

.spark-th {
  min-width: 104px;
}

.market-table td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.market-table tbody tr:hover {
  background: var(--color-surface-hover);
}

.market-table .num {
  text-align: right;
}

.market-table .action {
  text-align: right;
}

.pair-cell {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.favorite-btn.size-sm {
  width: 32px;
  padding: 0;
  color: var(--color-text-muted);
}

.favorite-btn.size-sm.active {
  color: var(--color-warning);
}

.pair-name {
  color: var(--color-text-primary);
  font-weight: 600;
}

.pair-symbol {
  color: var(--color-text-muted);
  font-size: var(--text-caption);
}

.high-low {
  color: var(--color-text-secondary);
}

.empty-state {
  padding: var(--space-12) var(--space-4);
  text-align: center;
}
        .empty-art{ width:132px; height:auto; border-radius:16px; border:1px solid rgba(255,255,255,0.14); box-shadow:0 10px 28px rgba(0,0,0,0.35); margin-bottom:var(--space-2); }

.empty-text {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.skeleton-row td {
  padding: var(--space-3) var(--space-4);
}

/* ---------- Mobile cards ----------
 * 显示规则（勿用 .mobile-only 通用类控制：它与 .mobile-list 同优先级，
 * 声明顺序会互相覆盖，导致卡片在宽屏与表格同屏出现）：
 *   >1100px   仅桌面表格
 *   769~1100  卡片两列网格
 *   ≤768      卡片单列
 */
.mobile-list {
  display: none;
  padding: var(--space-3);
  gap: var(--space-3);
}

.market-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.market-card.skeleton {
  gap: var(--space-3);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

/* 主行：大价 + 涨跌徽章（与首页 LIVE WALL 同语言） */
.card-primary {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
}

/* 次行：label/value 两列 + 右侧 sparkline */
.card-meta {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.meta-col {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  flex: 1 1 auto;
}

.meta-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
}

.card-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.meta-value {
  font-size: var(--text-caption);
  color: var(--color-text-primary);
  white-space: nowrap;
}

.meta-spark {
  flex: 0 0 auto;
}

/* ---------- Responsive ---------- */
@media (max-width: 1100px) {
  .desktop-only {
    display: none;
  }

  .mobile-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    align-items: start;
  }
}

@media (max-width: 768px) {
  .markets-page {
    padding: var(--space-6) var(--space-4) var(--space-8);
  }

  .market-toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-3);
  }

  .market-search {
    width: 100%;
  }

  .mobile-list {
    grid-template-columns: 1fr;
  }
}
</style>
