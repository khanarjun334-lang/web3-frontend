<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { getAllTickers } from '@/api/trading'
import { formatPercent, formatPrice } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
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

type OverviewPair = { symbol: string; ticker: MarketTicker | null }
const overviewPairs = ref<OverviewPair[]>([])
const marqueeItems = ref<{ pair: string; price: number | null; change: number | null }[]>([])
const loading = ref(false)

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
    marqueeItems.value = [...tickers.entries()].map(([symbol, ticker]) => ({
      pair: `${symbol.replace(/USDT$/, '')}/USDT`,
      price: ticker?.lastPrice ?? null,
      change: ticker?.priceChangePercent24h ?? null,
    }))
  } catch {
    overviewPairs.value = []
    marqueeItems.value = []
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  detectReducedMotion()
  void loadOverview()
})
</script>

<template>
  <div class="home-page">
    <div class="ticker-bar">
      <div v-if="marqueeItems.length > 0" class="ticker-track" aria-hidden="true">
        <div v-for="item in marqueeItems" :key="`a-${item.pair}`" class="ticker-item">
          <span class="ticker-pair">{{ item.pair }}</span>
          <span class="ticker-price font-num">{{ formatPrice(item.price, priceDigits(item.price)) }}</span>
          <PriceFlash :value="item.change" :text="formatPercent(item.change)" :digits="2" colorize />
        </div>
        <div v-for="item in marqueeItems" :key="`b-${item.pair}`" class="ticker-item" aria-hidden="true">
          <span class="ticker-pair">{{ item.pair }}</span>
          <span class="ticker-price font-num">{{ formatPrice(item.price, priceDigits(item.price)) }}</span>
          <PriceFlash :value="item.change" :text="formatPercent(item.change)" :digits="2" colorize />
        </div>
      </div>
    </div>

    <section class="hero">
      <div class="hero-inner">
        <div class="hero-content">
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
                <span class="pair-base">{{ item.symbol }}</span>
                <span class="pair-quote">/USDT</span>
              </div>
              <div class="preview-card-row">
                <span class="card-label">{{ t('markets.lastPrice') }}</span>
                <span class="card-value font-num">{{ formatPrice(item.ticker?.lastPrice, priceDigits(item.ticker?.lastPrice)) }}</span>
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

    <section id="features" ref="featuresRef" class="features" :class="{ 'in-view': featuresInView && !prefersReducedMotion }">
      <div class="feature-card">
        <div class="feature-icon"><ChartCandlestick :size="22" aria-hidden="true" /></div>
        <h3 class="feature-title">{{ t('home.tradingTitle') }}</h3>
        <p class="feature-desc">{{ t('home.tradingDesc') }}</p>
        <AppButton variant="ghost" size="sm" @click="navigateTo(localePath(`/trade/spot/${DEFAULT_SYMBOL}`))">
          {{ t('home.startTrading') }}
        </AppButton>
      </div>
      <div class="feature-card">
        <div class="feature-icon"><BarChart3 :size="22" aria-hidden="true" /></div>
        <h3 class="feature-title">{{ t('home.marketsTitle') }}</h3>
        <p class="feature-desc">{{ t('home.marketsDesc') }}</p>
        <AppButton variant="ghost" size="sm" @click="navigateTo(localePath('/markets'))">
          {{ t('home.marketOverview') }}
        </AppButton>
      </div>
      <div class="feature-card">
        <div class="feature-icon"><Wallet :size="22" aria-hidden="true" /></div>
        <h3 class="feature-title">{{ t('home.assetsTitle') }}</h3>
        <p class="feature-desc">{{ t('home.assetsDesc') }}</p>
        <AppButton variant="ghost" size="sm" @click="navigateTo(localePath('/assets'))">
          {{ t('home.assetsTitle') }}
        </AppButton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-page { background: var(--color-bg); }

.ticker-bar {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  overflow: hidden;
  padding: var(--space-2) 0;
}

.ticker-track {
  display: flex;
  gap: var(--space-8);
  width: max-content;
  animation: ticker-scroll 40s linear infinite;
}

.ticker-bar:hover .ticker-track { animation-play-state: paused; }

@keyframes ticker-scroll {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

@media (prefers-reduced-motion: reduce) {
  .ticker-track { animation: none; }
}

.ticker-item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-caption);
  white-space: nowrap;
}

.ticker-pair { color: var(--color-text-secondary); }
.ticker-price { color: var(--color-text-primary); font-weight: 500; }

.hero {
  position: relative;
  padding: var(--space-12) var(--space-6);
  background:
    radial-gradient(ellipse at top right, rgba(0, 212, 170, 0.07), transparent 45%),
    linear-gradient(180deg, rgba(11, 14, 17, 0.95), var(--color-bg));
  border-bottom: 1px solid var(--color-border);
}

.hero-inner {
  width: min(100%, 1200px);
  margin: 0 auto;
}

.hero-content {
  max-width: 560px;
}

.hero-title {
  font-size: var(--text-display);
  font-weight: 800;
  line-height: var(--leading-tight);
  margin: 0 0 var(--space-5);
  color: var(--color-text-primary);
}

.hero-desc {
  font-size: var(--text-body);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
  margin: 0 0 var(--space-6);
}

.hero-actions {
  display: flex;
  gap: var(--space-4);
}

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
  gap: 2px;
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
  gap: 2px;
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

.features {
  width: min(100%, 1200px);
  margin: 0 auto;
  padding: var(--space-12) var(--space-6);
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-6);
}

.feature-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  padding: var(--space-6);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 0.45s var(--ease-standard),
    transform 0.45s var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard);
}

.features.in-view .feature-card {
  opacity: 1;
  transform: translateY(0);
}

.features.in-view .feature-card:nth-child(1) { transition-delay: 0ms; }
.features.in-view .feature-card:nth-child(2) { transition-delay: 60ms; }
.features.in-view .feature-card:nth-child(3) { transition-delay: 120ms; }

.feature-card:hover { border-color: var(--color-border-strong); }

.feature-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: var(--space-2);
  color: var(--color-brand);
  background: var(--color-brand-soft);
}

.feature-title {
  font-size: var(--text-h3);
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.feature-desc {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
  margin: 0;
  flex: 1 1 auto;
}

.mobile-only { display: none; }

@media (max-width: 900px) {
  .hero-title { font-size: var(--text-h1); }
  .features { grid-template-columns: 1fr; }
  .feature-card {
    opacity: 1;
    transform: none;
    transition: border-color var(--motion-fast) var(--ease-standard);
  }
}

@media (max-width: 768px) {
  .hero { padding: var(--space-8) var(--space-4); }
  .hero-actions { flex-direction: column; }
  .market-preview { padding: var(--space-6) var(--space-4); }
  .features { padding: var(--space-8) var(--space-4); }
  .desktop-only { display: none; }
  .mobile-only { display: flex; }
}
</style>
