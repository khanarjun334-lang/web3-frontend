<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { getAllTickers } from '@/api/trading'
import { formatPercent, formatPrice } from '@/utils/format'
import type { MarketTicker } from '@/types/market'

definePageMeta({ title: 'Home' })

const { t } = useI18n()
const localePath = useLocalePath()

type OverviewPair = { symbol: string; ticker: MarketTicker | null }
const overviewPairs = ref<OverviewPair[]>([])

/** 跑马灯与概览共用同一份真实 tickers */
const marqueeItems = ref<{ pair: string; price: number | null; change: number | null }[]>([])

function priceDigits(value: number | null | undefined): number {
  const v = Math.abs(value ?? 0)
  if (v === 0 || v >= 100) return 2
  if (v < 0.01) return 6
  if (v < 1) return 5
  return 3
}

async function loadOverview() {
  try {
    const tickers = await getAllTickers()
    // 按成交额降序取前若干个，避免市场过多时页面过长
    const top = [...tickers.entries()]
      .sort((a, b) => (b[1]?.quoteVolume24h ?? 0) - (a[1]?.quoteVolume24h ?? 0))
      .slice(0, 8)
    overviewPairs.value = top.map(([symbol, ticker]) => ({
      symbol: symbol.replace(/USDT$/, '/USDT'),
      ticker,
    }))
    marqueeItems.value = [...tickers.entries()].map(([symbol, ticker]) => ({
      pair: symbol.replace(/USDT$/, '/USDT'),
      price: ticker?.lastPrice ?? null,
      change: ticker?.priceChangePercent24h ?? null,
    }))
  } catch {
    // 行情加载失败时保持空态，不阻塞首页
  }
}

onMounted(loadOverview)
</script>

<template>
  <div class="home-page">
    <div class="ticker-bar">
      <div v-if="marqueeItems.length > 0" class="ticker-track">
        <div v-for="item in marqueeItems" :key="item.pair" class="ticker-item">
          <span class="ticker-pair">{{ item.pair }}</span>
          <span class="ticker-price">{{ formatPrice(item.price, priceDigits(item.price)) }}</span>
          <span class="ticker-change" :class="(item.change ?? 0) >= 0 ? 'up' : 'down'">
            {{ formatPercent(item.change) }}
          </span>
        </div>
      </div>
    </div>

    <section class="hero">
      <div class="hero-inner">
        <div class="hero-content">
          <h1 class="hero-title">{{ t('home.heroTitle') }}</h1>
          <p class="hero-desc">
            {{ t('home.heroDesc') }}
          </p>
          <div class="hero-actions">
            <router-link class="btn-primary" :to="localePath(`/trade/spot/${DEFAULT_SYMBOL}`)">{{ t('home.startTrading') }}</router-link>
            <a class="btn-secondary" href="#features">{{ t('home.viewApiDocs') }}</a>
          </div>
        </div>

        <div class="market-overview">
          <div class="overview-head">
            <span class="overview-title">{{ t('home.marketOverview') }}</span>
            <router-link class="overview-more" :to="localePath('/markets')">{{ t('home.more') }}</router-link>
          </div>
          <div class="overview-list">
            <router-link
              v-for="item in overviewPairs"
              :key="item.symbol"
              class="overview-row"
              :to="localePath(`/trade/spot/${item.symbol.replace('/', '')}`)"
            >
              <span class="overview-pair">{{ item.symbol }}</span>
              <span class="overview-price">{{ formatPrice(item.ticker?.lastPrice, priceDigits(item.ticker?.lastPrice)) }}</span>
              <span class="overview-change" :class="(item.ticker?.priceChangePercent24h ?? 0) >= 0 ? 'up' : 'down'">
                {{ formatPercent(item.ticker?.priceChangePercent24h) }}
              </span>
            </router-link>
          </div>
        </div>
      </div>
    </section>

    <section id="features" class="features">
      <div class="feature-card">
        <div class="feature-icon liquidity">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
          </svg>
        </div>
        <h3 class="feature-title">{{ t('home.featureLiquidityTitle') }}</h3>
        <p class="feature-desc">
          {{ t('home.featureLiquidityDesc') }}
        </p>
      </div>
      <div class="feature-card">
        <div class="feature-icon security">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        </div>
        <h3 class="feature-title">{{ t('home.featureSecurityTitle') }}</h3>
        <p class="feature-desc">
          {{ t('home.featureSecurityDesc') }}
        </p>
      </div>
      <div class="feature-card">
        <div class="feature-icon speed">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        </div>
        <h3 class="feature-title">{{ t('home.featureSpeedTitle') }}</h3>
        <p class="feature-desc">
          {{ t('home.featureSpeedDesc') }}
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home-page {
  background: var(--color-bg);
}

.ticker-bar {
  background: var(--color-bg-panel);
  border-bottom: 1px solid var(--color-border);
  overflow: hidden;
  padding: 8px 0;
}

.ticker-track {
  display: flex;
  gap: 32px;
  width: max-content;
  animation: scroll 30s linear infinite;
}

@keyframes scroll {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

.ticker-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  white-space: nowrap;
}

.ticker-pair {
  color: var(--color-text-secondary);
}

.ticker-price {
  color: var(--color-text);
  font-family: var(--font-mono);
  font-weight: 500;
}

.ticker-change.up {
  color: var(--color-up);
}

.ticker-change.down {
  color: var(--color-down);
}

.hero {
  position: relative;
  padding: 64px 24px;
  background:
    radial-gradient(ellipse at top right, rgba(0, 212, 170, 0.08), transparent 40%),
    linear-gradient(180deg, rgba(11, 14, 17, 0.95), var(--color-bg)),
    url('data:image/svg+xml,<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1200 400\"><path d=\"M0,300 Q300,200 600,280 T1200,200 L1200,400 L0,400 Z\" fill=\"rgba(0,212,170,0.05)\"/></svg>');
  background-size: cover;
  background-position: center bottom;
  border-bottom: 1px solid var(--color-border);
}

.hero-inner {
  width: min(100%, 1200px);
  margin: 0 auto;
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 48px;
  align-items: center;
}

.hero-content {
  max-width: 560px;
}

.hero-title {
  font-size: 48px;
  font-weight: 800;
  line-height: 1.1;
  margin: 0 0 20px;
  color: var(--color-text);
}

.hero-desc {
  font-size: 16px;
  color: var(--color-text-secondary);
  line-height: 1.7;
  margin: 0 0 32px;
}

.hero-actions {
  display: flex;
  gap: 16px;
}

.btn-primary,
.btn-secondary {
  height: 44px;
  padding: 0 24px;
  border-radius: var(--radius-md);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.btn-primary {
  background: var(--color-accent);
  color: #000;
  border: none;
}

.btn-primary:hover {
  background: var(--color-accent-hover);
}

.btn-secondary {
  background: transparent;
  color: var(--color-text);
  border: 1px solid var(--color-border-strong);
}

.btn-secondary:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.market-overview {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 20px;
}

.overview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.overview-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text);
}

.overview-more {
  font-size: 12px;
  color: var(--color-text-tertiary);
  text-decoration: none;
}

.overview-more:hover {
  color: var(--color-accent);
}

.overview-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.overview-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 12px;
  align-items: center;
  font-size: 13px;
  text-decoration: none;
  padding: 2px 4px;
  border-radius: var(--radius-md);
  transition: background 0.15s;
}

.overview-row:hover {
  background: var(--color-bg-hover);
}

.overview-pair {
  color: var(--color-text);
  font-weight: 500;
}

.overview-price {
  color: var(--color-text);
  font-family: var(--font-mono);
  text-align: right;
}

.overview-change {
  font-family: var(--font-mono);
  text-align: right;
  font-size: 12px;
}

.overview-change.up {
  color: var(--color-up);
}

.overview-change.down {
  color: var(--color-down);
}

.features {
  width: min(100%, 1200px);
  margin: 0 auto;
  padding: 64px 24px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;
}

.feature-card {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 28px;
  transition: border-color 0.15s, transform 0.15s;
}

.feature-card:hover {
  border-color: var(--color-border-strong);
  transform: translateY(-2px);
}

.feature-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 18px;
  color: var(--color-accent);
  background: var(--color-accent-soft);
}

.feature-icon svg {
  width: 22px;
  height: 22px;
}

.feature-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--color-text);
  margin: 0 0 10px;
}

.feature-desc {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.7;
  margin: 0;
}

@media (max-width: 900px) {
  .hero-inner {
    grid-template-columns: 1fr;
  }

  .hero-title {
    font-size: 36px;
  }

  .features {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .hero {
    padding: 40px 16px;
  }

  .hero-title {
    font-size: 28px;
  }

  .hero-actions {
    flex-direction: column;
  }

  .features {
    padding: 40px 16px;
  }
}
</style>
