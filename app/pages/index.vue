<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { getAllTickers } from '@/api/trading'
import { formatPercent, formatPrice } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import PriceDisplay from '@/components/trading/PriceDisplay.vue'
import PriceFlash from '@/components/trading/PriceFlash.vue'
import { useInView } from '@/composables/useInView'
import { BarChart3, ChartCandlestick, Wallet } from '@lucide/vue'
import type { MarketTicker } from '@/types/market'

definePageMeta({ title: 'Home' })

const { t } = useI18n()
const localePath = useLocalePath()

const featuresRef = ref<HTMLElement | null>(null)
const featuresInView = useInView(featuresRef)
const prefersReducedMotion = ref(false)

function detectReducedMotion() {
  prefersReducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/* ---------- LIVE WALL：首屏签名。真实行情流 2s 心跳驱动 ---------- */
type OverviewPair = { symbol: string; ticker: MarketTicker | null }
const overviewPairs = ref<OverviewPair[]>([])
const loading = ref(false)

let wallTimer: ReturnType<typeof setInterval> | null = null

function priceDigits(value: number | null | undefined): number {
  const v = Math.abs(value ?? 0)
  if (v === 0 || v >= 100) return 2
  if (v < 0.01) return 6
  if (v < 1) return 5
  return 3
}

async function loadOverview() {
  loading.value = true
  try {
    const tickers = await getAllTickers()
    const top = [...tickers.entries()]
      .sort((a, b) => (b[1]?.quoteVolume24h ?? 0) - (a[1]?.quoteVolume24h ?? 0))
      .slice(0, 8)
    overviewPairs.value = top.map(([symbol, ticker]) => ({
      symbol: symbol.replace(/USDT$/, ''),
      ticker,
    }))
  } catch {
    overviewPairs.value = []
  } finally {
    loading.value = false
  }
}

function startWall() {
  if (wallTimer) return
  wallTimer = setInterval(() => {
    // 页面不可见时跳过：静止页签零开销
    if (typeof document !== 'undefined' && document.hidden) return
    void loadOverview()
  }, 2000)
}

function stopWall() {
  if (wallTimer) {
    clearInterval(wallTimer)
    wallTimer = null
  }
}

onMounted(() => {
  detectReducedMotion()
  void loadOverview()
  startWall()
})

onBeforeUnmount(stopWall)
</script>

<template>
  <div class="home-page">
    <section class="hero">
      <div class="hero-inner">
        <p class="hero-eyebrow mono-num" aria-hidden="true">
          <span class="live-dot"></span>
          LIVE · {{ t('home.marketOverview') }}
        </p>
        <h1 class="hero-title">{{ t('home.heroTitle') }}</h1>
        <p class="hero-desc">{{ t('home.heroDesc') }}</p>
        <div class="hero-actions">
          <AppButton variant="primary" size="lg" @click="navigateTo(localePath(`/trade/spot/${DEFAULT_SYMBOL}`))">
            {{ t('home.startTrading') }}
          </AppButton>
          <AppButton variant="secondary" size="lg" @click="navigateTo(localePath('/markets'))">
            {{ t('home.viewMarkets') }}
          </AppButton>
        </div>

        <!-- SIGNATURE：LIVE WALL —— 8 个主流对的大字盘，价格变动即时 flash 染色 -->
        <div class="live-wall" data-testid="live-wall" aria-label="Live market prices">
          <NuxtLink
            v-for="item in overviewPairs"
            :key="item.symbol"
            class="wall-cell"
            :to="localePath(`/trade/spot/${item.symbol}USDT`)"
          >
            <span class="wall-pair">
              <CoinIcon :asset="item.symbol" :size="18" />
              <span class="wall-symbol font-num">{{ item.symbol }}</span>
            </span>
            <PriceDisplay
              class="wall-price"
              :value="item.ticker?.lastPrice ?? null"
              :digits="priceDigits(item.ticker?.lastPrice)"
              size="md"
            />
            <PriceFlash
              class="wall-change"
              :value="item.ticker?.priceChangePercent24h ?? null"
              :text="formatPercent(item.ticker?.priceChangePercent24h)"
              :digits="2"
              colorize
            />
          </NuxtLink>
          <div v-if="loading && overviewPairs.length === 0" class="wall-empty">
            {{ t('markets.loading') }}
          </div>
        </div>
      </div>
    </section>

    <section class="market-preview">
      <div class="preview-inner">
        <AppPanel :title="t('home.marketOverview')" flush data-testid="market-preview">
          <div class="preview-table-wrap desktop-only">
            <table class="preview-table">
              <thead>
                <tr>
                  <th>{{ t('markets.pair') }}</th>
                  <th class="num">{{ t('markets.lastPrice') }}</th>
                  <th class="num">{{ t('markets.change24h') }}</th>
                  <th class="num">{{ t('markets.volume24h') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in overviewPairs" :key="item.symbol">
                  <td>
                    <NuxtLink class="pair-link" :to="localePath(`/trade/spot/${item.symbol}USDT`)">
                      <CoinIcon :asset="item.symbol" :size="20" />
                      <span class="pair-base">{{ item.symbol }}</span>
                      <span class="pair-quote">/USDT</span>
                    </NuxtLink>
                  </td>
                  <td class="num font-num">{{ formatPrice(item.ticker?.lastPrice, priceDigits(item.ticker?.lastPrice)) }}</td>
                  <td class="num font-num">
                    <PriceFlash
                      :value="item.ticker?.priceChangePercent24h ?? null"
                      :text="formatPercent(item.ticker?.priceChangePercent24h)"
                      :digits="2"
                      colorize
                    />
                  </td>
                  <td class="num font-num">
                    {{ item.ticker ? `${Math.round(item.ticker.quoteVolume24h).toLocaleString()} USDT` : '--' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="preview-list mobile-only">
            <NuxtLink
              v-for="item in overviewPairs"
              :key="`m-${item.symbol}`"
              class="preview-card"
              :to="localePath(`/trade/spot/${item.symbol}USDT`)"
            >
              <div class="preview-card-head">
                <CoinIcon :asset="item.symbol" :size="18" />
                <span class="pair-base">{{ item.symbol }}</span>
                <span class="pair-quote">/USDT</span>
              </div>
              <div class="preview-card-row">
                <span class="card-label">{{ t('markets.lastPrice') }}</span>
                <PriceDisplay
                  :value="item.ticker?.lastPrice ?? null"
                  :digits="priceDigits(item.ticker?.lastPrice)"
                  size="md"
                />
              </div>
              <div class="preview-card-row">
                <span class="card-label">{{ t('markets.change24h') }}</span>
                <PriceFlash
                  :value="item.ticker?.priceChangePercent24h ?? null"
                  :text="formatPercent(item.ticker?.priceChangePercent24h)"
                  :digits="2"
                  colorize
                />
              </div>
              <div class="preview-card-row">
                <span class="card-label">{{ t('markets.volume24h') }}</span>
                <span class="card-value font-num">{{ item.ticker ? `${Math.round(item.ticker.quoteVolume24h).toLocaleString()} USDT` : '--' }}</span>
              </div>
            </NuxtLink>
          </div>
        </AppPanel>
      </div>
    </section>

    <!-- 终端规格条：divider 分隔（premium-ui：分隔优先于嵌套卡片） -->
    <section id="features" ref="featuresRef" class="features" :class="{ 'in-view': featuresInView && !prefersReducedMotion }">
      <div class="feature-item">
        <div class="feature-icon"><ChartCandlestick :size="20" aria-hidden="true" /></div>
        <div class="feature-body">
          <h3 class="feature-title">{{ t('home.tradingTitle') }}</h3>
          <p class="feature-desc">{{ t('home.tradingDesc') }}</p>
        </div>
        <AppButton variant="ghost" size="sm" @click="navigateTo(localePath(`/trade/spot/${DEFAULT_SYMBOL}`))">
          {{ t('home.startTrading') }}
        </AppButton>
      </div>
      <div class="feature-item">
        <div class="feature-icon"><BarChart3 :size="20" aria-hidden="true" /></div>
        <div class="feature-body">
          <h3 class="feature-title">{{ t('home.marketsTitle') }}</h3>
          <p class="feature-desc">{{ t('home.marketsDesc') }}</p>
        </div>
        <AppButton variant="ghost" size="sm" @click="navigateTo(localePath('/markets'))">
          {{ t('home.marketOverview') }}
        </AppButton>
      </div>
      <div class="feature-item">
        <div class="feature-icon"><Wallet :size="20" aria-hidden="true" /></div>
        <div class="feature-body">
          <h3 class="feature-title">{{ t('home.assetsTitle') }}</h3>
          <p class="feature-desc">{{ t('home.assetsDesc') }}</p>
        </div>
        <AppButton variant="ghost" size="sm" @click="navigateTo(localePath('/assets'))">
          {{ t('home.assetsTitle') }}
        </AppButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-page { background: var(--color-bg); }

/* ---------- Hero：eyebrow + 标题 + LIVE WALL ---------- */
.hero {
  position: relative;
  padding: var(--space-10) var(--space-6) var(--space-8);
  background:
    radial-gradient(ellipse at top right, rgba(61, 220, 151, 0.05), transparent 45%),
    var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}

.hero-inner {
  width: min(100%, 1200px);
  margin: 0 auto;
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-label);
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  margin: 0 0 var(--space-5);
  text-transform: uppercase;
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--color-negative);
  animation: live-pulse 1.6s var(--ease-standard) infinite;
}

@keyframes live-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}

@media (prefers-reduced-motion: reduce) {
  .live-dot { animation: none; }
}

.hero-title {
  font-size: clamp(34px, 5vw, var(--text-display));
  font-weight: 700;
  line-height: var(--leading-tight);
  margin: 0 0 var(--space-4);
  color: var(--color-text-primary);
  max-width: 640px;
}

.hero-desc {
  font-size: var(--text-body);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
  margin: 0 0 var(--space-6);
  max-width: 520px;
}

.hero-actions {
  display: flex;
  gap: var(--space-4);
  margin-bottom: var(--space-8);
}

/* ---------- LIVE WALL 签名 ---------- */
.live-wall {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  background: var(--color-surface);
  overflow: hidden;
}

.wall-cell {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-4) var(--space-5);
  text-decoration: none;
  border-right: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
  transition: background-color var(--motion-fast) var(--ease-standard);
}

.wall-cell:nth-child(4n) { border-right: none; }
.wall-cell:nth-last-child(-n + 4) { border-bottom: none; }

.wall-cell:hover { background: var(--color-surface-hover); }

.wall-pair {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.wall-symbol {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
  font-weight: 600;
}

.wall-price {
  font-size: 18px;
}

.wall-change {
  font-size: var(--text-caption);
}

.wall-empty {
  grid-column: 1 / -1;
  padding: var(--space-8);
  text-align: center;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

/* ---------- 市场概览表 ---------- */
.market-preview {
  padding: var(--space-8) var(--space-6);
  border-bottom: 1px solid var(--color-border);
}

.preview-inner {
  width: min(100%, 1200px);
  margin: 0 auto;
}

.preview-table-wrap { overflow-x: auto; }

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
  min-width: 560px;
}

.preview-table th {
  text-align: left;
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-bottom: 1px solid var(--color-border);
}

.preview-table td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.preview-table tbody tr:hover { background: var(--color-surface-hover); }
.preview-table .num { text-align: right; }

.pair-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  text-decoration: none;
}

.pair-base { color: var(--color-text-primary); font-weight: 600; }
.pair-quote { color: var(--color-text-muted); font-size: var(--text-caption); }

.preview-list {
  display: none;
  padding: var(--space-3);
  flex-direction: column;
  gap: var(--space-3);
}

.preview-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  text-decoration: none;
}

.preview-card-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.preview-card-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.card-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
}

.card-value { color: var(--color-text-primary); font-weight: 500; }

/* ---------- 终端规格条（divider 分隔，非卡片阵） ---------- */
.features {
  width: min(100%, 1200px);
  margin: 0 auto;
  padding: var(--space-10) var(--space-6);
  display: grid;
  grid-template-columns: repeat(3, 1fr);
}

.feature-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-4);
  padding: 0 var(--space-6);
  border-left: 1px solid var(--color-border);
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 0.45s var(--ease-standard),
    transform 0.45s var(--ease-standard);
}

.feature-item:first-child {
  border-left: none;
  padding-left: 0;
}

.features.in-view .feature-item {
  opacity: 1;
  transform: translateY(0);
}

.features.in-view .feature-item:nth-child(1) { transition-delay: 0ms; }
.features.in-view .feature-item:nth-child(2) { transition-delay: 60ms; }
.features.in-view .feature-item:nth-child(3) { transition-delay: 120ms; }

.feature-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-field);
  flex-shrink: 0;
  color: var(--color-brand);
  background: var(--color-brand-soft);
}

.feature-body {
  flex: 1 1 auto;
  min-width: 0;
}

.feature-title {
  font-size: var(--text-h3);
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 var(--space-1);
}

.feature-desc {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
  margin: 0 0 var(--space-3);
}

.feature-item > .app-button {
  flex-shrink: 0;
}

.mobile-only { display: none; }

@media (max-width: 1100px) {
  .live-wall { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wall-cell:nth-child(4n) { border-right: 1px solid var(--color-border); }
  .wall-cell:nth-child(2n) { border-right: none; }
  .wall-cell:nth-last-child(-n + 4) { border-bottom: 1px solid var(--color-border); }
  .wall-cell:nth-last-child(-n + 2) { border-bottom: none; }
}

@media (max-width: 900px) {
  .features { grid-template-columns: 1fr; gap: var(--space-6); }
  .feature-item {
    border-left: none;
    padding: 0;
  }
  .feature-item {
    opacity: 1;
    transform: none;
    transition: none;
  }
}

@media (max-width: 768px) {
  .hero { padding: var(--space-8) var(--space-4) var(--space-6); }
  .hero-actions { flex-direction: column; }
  .market-preview { padding: var(--space-6) var(--space-4); }
  .features { padding: var(--space-8) var(--space-4); }
  .desktop-only { display: none; }
  .mobile-only { display: flex; }
}
</style>
