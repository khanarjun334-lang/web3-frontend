<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { getAllTickers } from '@/api/trading'
import { formatPercent, formatPrice } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import PriceFlash from '@/components/trading/PriceFlash.vue'
import { useInView } from '@/composables/useInView'
import { ArrowRight, ChartCandlestick, BarChart3, Wallet, Shield, Zap } from '@lucide/vue'
import { priceDigitsForDisplay } from '@/utils/precision'
import { isBypassEnabled } from '@/composables/useBypassAuth'
import type { MarketTicker } from '@/types/market'

definePageMeta({ title: 'Home' })

const { t } = useI18n()
const localePath = useLocalePath()

const prefersReducedMotion = ref(false)
let motionMedia: MediaQueryList | null = null
let motionOnChange: ((e: MediaQueryListEvent) => void) | null = null
function detectReducedMotion() {
  if (typeof window === 'undefined') return
  motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
  prefersReducedMotion.value = motionMedia.matches
  const onChange = (e: MediaQueryListEvent) => { prefersReducedMotion.value = e.matches }
  motionOnChange = onChange
  // 兼容旧 Safari
  if (motionMedia.addEventListener) motionMedia.addEventListener('change', onChange)
  else (motionMedia as unknown as { addListener: (cb: (e: MediaQueryListEvent) => void) => void }).addListener(onChange)
}

function stopReducedMotionWatch() {
  if (!motionMedia || !motionOnChange) return
  if (motionMedia.removeEventListener) motionMedia.removeEventListener('change', motionOnChange)
  else (motionMedia as unknown as { removeListener: (cb: (e: MediaQueryListEvent) => void) => void }).removeListener(motionOnChange)
  motionMedia = null
  motionOnChange = null
}

/* LIVE data for hero floating cards & market strip */
type OverviewPair = { symbol: string; ticker: MarketTicker | null; isMock?: boolean }
const overviewPairs = ref<OverviewPair[]>([])
const loading = ref(false)
const isMockData = ref(false)
let wallTimer: ReturnType<typeof setTimeout> | null = null
let wallFailStreak = 0
function priceDigits(v: number | null | undefined) { return priceDigitsForDisplay(v) }
function scheduleNextWallLoad() {
  // 403 等网关拒绝属于持续不可用，退避更长且最终停止频繁轮询
  const delay = wallFailStreak === 0 ? 8000 : Math.min(60_000, 8000 * 2 ** Math.min(wallFailStreak, 4))
  wallTimer = setTimeout(() => {
    if (typeof document !== 'undefined' && document.hidden) { scheduleNextWallLoad(); return }
    void loadOverview()
  }, delay)
}
const MOCK_PAIRS: OverviewPair[] = [
  { symbol: 'BTC', isMock: true, ticker: { symbol: 'BTCUSDT', lastPrice: 67240, priceChange24h: 1820, priceChangePercent24h: 2.78, high24h: 68420, low24h: 65800, volume24h: 42300, quoteVolume24h: 2.8e9, timestamp: Date.now() / 1000 } as MarketTicker },
  { symbol: 'ETH', isMock: true, ticker: { symbol: 'ETHUSDT', lastPrice: 3420, priceChange24h: -42, priceChangePercent24h: -1.21, high24h: 3520, low24h: 3380, volume24h: 182000, quoteVolume24h: 6.2e8, timestamp: Date.now() / 1000 } as MarketTicker },
  { symbol: 'SOL', isMock: true, ticker: { symbol: 'SOLUSDT', lastPrice: 168.42, priceChange24h: 5.2, priceChangePercent24h: 3.18, high24h: 172, low24h: 162, volume24h: 920000, quoteVolume24h: 1.5e8, timestamp: Date.now() / 1000 } as MarketTicker },
  { symbol: 'BNB', isMock: true, ticker: { symbol: 'BNBUSDT', lastPrice: 605.2, priceChange24h: 8.1, priceChangePercent24h: 1.36, high24h: 612, low24h: 595, volume24h: 120000, quoteVolume24h: 7.2e7, timestamp: Date.now() / 1000 } as MarketTicker },
  { symbol: 'XRP', isMock: true, ticker: { symbol: 'XRPUSDT', lastPrice: 0.52, priceChange24h: 0.01, priceChangePercent24h: 1.92, high24h: 0.53, low24h: 0.51, volume24h: 8.2e8, quoteVolume24h: 4.1e8, timestamp: Date.now() / 1000 } as MarketTicker },
  { symbol: 'DOGE', isMock: true, ticker: { symbol: 'DOGEUSDT', lastPrice: 0.132, priceChange24h: -0.002, priceChangePercent24h: -1.45, high24h: 0.135, low24h: 0.13, volume24h: 1.1e9, quoteVolume24h: 1.5e8, timestamp: Date.now() / 1000 } as MarketTicker },
  { symbol: 'AVAX', isMock: true, ticker: { symbol: 'AVAXUSDT', lastPrice: 34.2, priceChange24h: 0.8, priceChangePercent24h: 2.41, high24h: 35, low24h: 33, volume24h: 3.2e6, quoteVolume24h: 1.1e8, timestamp: Date.now() / 1000 } as MarketTicker },
  { symbol: 'LINK', isMock: true, ticker: { symbol: 'LINKUSDT', lastPrice: 14.2, priceChange24h: -0.21, priceChangePercent24h: -1.46, high24h: 14.6, low24h: 13.9, volume24h: 4.5e6, quoteVolume24h: 6.4e7, timestamp: Date.now() / 1000 } as MarketTicker },
]
async function loadOverview() {
  // 已有真实数据时不同时显示 loading，避免骨架闪烁
  const isFirstLoad = overviewPairs.value.length === 0
  if (isFirstLoad) loading.value = true
  try {
    const tickers = await getAllTickers()
    if (tickers.size === 0) throw new Error('empty tickers')
    const top = [...tickers.entries()].sort((a, b) => (b[1]?.quoteVolume24h ?? 0) - (a[1]?.quoteVolume24h ?? 0)).slice(0, 8)
    overviewPairs.value = top.map(([symbol, ticker]) => ({ symbol: symbol.replace(/USDT$/, ''), ticker }))
    isMockData.value = false
    wallFailStreak = 0
  } catch (err: unknown) {
    // 静默降级为 Mock（仅开发环境，带"模拟数据"标记）；生产保留错误重试路径
    const status = (err as { status?: number })?.status
    if (isFirstLoad && isBypassEnabled()) {
      overviewPairs.value = MOCK_PAIRS
      isMockData.value = true
      wallFailStreak = status === 403 ? Math.max(wallFailStreak, 3) : Math.min(wallFailStreak + 1, 5)
    } else if (isFirstLoad) {
      overviewPairs.value = []
      wallFailStreak = status === 403 ? Math.max(wallFailStreak, 3) : Math.min(wallFailStreak + 1, 5)
    } else {
      wallFailStreak = status === 403 ? Math.max(wallFailStreak, 3) : Math.min(wallFailStreak + 1, 5)
    }
  } finally { loading.value = false; scheduleNextWallLoad() }
}
function stopWall() { if (wallTimer) { clearTimeout(wallTimer); wallTimer = null } }

/* marquee duplication for seamless loop */
const marqueePairs = computed(() => [...overviewPairs.value, ...overviewPairs.value])

const heroRef = ref<HTMLElement | null>(null)
const marketRef = ref<HTMLElement | null>(null)
const terminalRef = ref<HTMLElement | null>(null)
const trustRef = ref<HTMLElement | null>(null)
const appRef = ref<HTMLElement | null>(null)

const marketInView = useInView(marketRef)
const terminalInView = useInView(terminalRef)
const trustInView = useInView(trustRef)
const appInView = useInView(appRef)

onMounted(() => { detectReducedMotion(); void loadOverview() })
onBeforeUnmount(() => { stopWall(); stopReducedMotionWatch() })
</script>

<template>
  <div class="home">
    <!-- HERO — thesis: the terminal itself -->
    <section ref="heroRef" class="hero">
      <div class="hero-shell">
        <div class="hero-left">
          <p class="eyebrow"><span class="eyebrow-dot"></span> {{ t('home.heroEyebrow') }}</p>
          <h1 class="hero-title">{{ t('home.heroTitle') }}</h1>
          <p class="hero-desc">{{ t('home.heroDesc') }}</p>
          <div class="hero-ctas">
            <AppButton variant="primary" size="lg" @click="navigateTo(localePath(`/trade/spot/${DEFAULT_SYMBOL}`))">
              {{ t('home.startTrading') }} <ArrowRight :size="16" style="margin-left:4px" />
            </AppButton>
            <AppButton variant="secondary" size="lg" @click="navigateTo(localePath('/markets'))">
              {{ t('home.viewMarkets') }}
            </AppButton>
          </div>
          <div class="hero-trust">
            <span class="trust-label">{{ t('home.heroTrustInstitutional') }}</span>
            <span class="trust-dot">·</span>
            <span>{{ t('home.heroTrustUptime') }}</span>
            <span class="trust-dot">·</span>
            <span>{{ t('home.heroTrustRisk') }}</span>
          </div>
        </div>

        <div class="hero-right" aria-hidden="true">
          <!-- Signature: layered terminal — chart + orderbook + floating cards -->
          <div class="terminal-mock">
            <div class="tm-head">
              <span class="tm-pair"><CoinIcon asset="BTC" :size="18" /> BTC/USDT <span class="tm-badge">PERP</span></span>
              <span class="tm-price font-num">{{ formatPrice(overviewPairs[0]?.ticker?.lastPrice ?? 67240, 2) }}</span>
              <span class="tm-change font-num" :class="(overviewPairs[0]?.ticker?.priceChangePercent24h ?? 0) >= 0 ? 'up' : 'down'">{{ formatPercent(overviewPairs[0]?.ticker?.priceChangePercent24h ?? 2.78) }}</span>
            </div>
            <div class="tm-body">
              <div class="tm-chart">
                <!-- minimal candlestick hint using pure CSS bars -->
                <div class="candle-row">
                  <span v-for="i in 18" :key="i" class="candle" :class="i % 3 === 0 ? 'down' : 'up'" :style="{ height: `${14 + (i * 7) % 28}px` }"></span>
                </div>
                <div class="tm-volume">
                  <span v-for="i in 18" :key="i" class="vol" :style="{ height: `${4 + (i * 3) % 12}px` }"></span>
                </div>
              </div>
              <div class="tm-side">
                <div class="tm-book">
                  <div v-for="i in 5" :key="'a'+i" class="book-line ask"><span class="price down font-num">67,242.{{ 10+i }}</span><span class="bar" :style="{ width: `${18 + i*12}%` }"></span></div>
                  <div class="book-mid font-num">{{ formatPrice(overviewPairs[0]?.ticker?.lastPrice ?? 67240, 2) }}</div>
                  <div v-for="i in 5" :key="'b'+i" class="book-line bid"><span class="price up font-num">67,240.{{ 9-i }}</span><span class="bar" :style="{ width: `${22 + i*10}%` }"></span></div>
                </div>
                <div class="tm-actions">
                  <span class="tm-btn buy">{{ t('trading.buy') }}</span>
                  <span class="tm-btn sell">{{ t('trading.sell') }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Floating market card -->
          <div class="float-card market-float">
            <div class="float-head">{{ t('home.marketLive') }}</div>
            <div v-for="item in overviewPairs.slice(0, 3)" :key="item.symbol" class="float-row">
              <span class="float-coin"><CoinIcon :asset="item.symbol" :size="14" /></span>
              <span class="float-symbol font-num">{{ item.symbol }}</span>
              <span class="float-price font-num">{{ formatPrice(item.ticker?.lastPrice, priceDigits(item.ticker?.lastPrice)) }}</span>
              <span class="float-change"><PriceFlash :value="item.ticker?.priceChangePercent24h ?? null" :text="formatPercent(item.ticker?.priceChangePercent24h)" :digits="2" colorize style="font-size:11px" /></span>
            </div>
          </div>

          <!-- Floating portfolio card -->
          <div class="float-card portfolio-float">
            <div class="float-head">{{ t('home.portfolio') }}</div>
            <div class="pf-row"><span>BTC</span><span class="font-num">1.2842</span><span class="up font-num">+2.4%</span></div>
            <div class="pf-row"><span>ETH</span><span class="font-num">12.04</span><span class="down font-num">-0.8%</span></div>
            <div class="pf-total"><span>{{ t('home.totalAssets') }}</span><span class="font-num">$86,420.12</span></div>
          </div>
        </div>
      </div>

      <!-- instrument texture: faint orderbook grid + glow -->
      <div class="hero-grid" aria-hidden="true"></div>
      <div class="hero-glow" aria-hidden="true"></div>
    </section>

    <!-- TICKER TAPE — marquee live, mock 驱动持续跑动 -->
    <section ref="marketRef" class="ticker-strip" :class="{ 'in-view': marketInView, 'is-paused': prefersReducedMotion }">
      <div class="strip-track" :class="{ 'no-motion': prefersReducedMotion }">
        <div class="strip-inner">
          <NuxtLink v-for="(item, idx) in marqueePairs" :key="item.symbol + '-' + idx" class="ticker-item" :to="localePath(`/trade/spot/${item.symbol}USDT`)">
            <CoinIcon :asset="item.symbol" :size="16" />
            <span class="ticker-symbol font-num">{{ item.symbol }}</span>
            <span class="ticker-price font-num">{{ formatPrice(item.ticker?.lastPrice, priceDigits(item.ticker?.lastPrice)) }}</span>
            <PriceFlash :value="item.ticker?.priceChangePercent24h ?? null" :text="formatPercent(item.ticker?.priceChangePercent24h)" :digits="2" colorize />
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- POPULAR ASSETS — per-coin icons, OKX style -->
    <section class="popular-assets">
      <div class="section-shell">
        <div class="section-head">
          <h2 class="section-title">{{ t('home.portfolioSectionTitle') }}</h2>
          <p class="section-desc">{{ t('home.portfolioSectionDesc') }}</p>
        </div>
        <div class="asset-grid">
          <NuxtLink v-for="item in overviewPairs.slice(0,6)" :key="item.symbol" :to="localePath(`/trade/spot/${item.symbol}USDT`)" class="asset-card">
            <CoinIcon :asset="item.symbol" :size="40" />
            <div class="asset-meta">
              <span class="asset-symbol">{{ item.symbol }}</span>
              <span class="asset-price mono">{{ formatPrice(item.ticker?.lastPrice, item.symbol==='BTC'?2:item.symbol==='ETH'?2:4) }}</span>
              <span class="asset-change mono" :class="(item.ticker?.priceChangePercent24h??0)>=0?'up':'down'">{{ formatPercent(item.ticker?.priceChangePercent24h) }}</span>
            </div>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- PRODUCT — three pillars, divider system encodes real categories -->
    <section class="product-section">
      <div class="section-shell">
        <div class="section-head">
          <p class="eyebrow">{{ t('home.productEyebrow') }}</p>
          <h2 class="section-title" style="white-space: pre-line">{{ t('home.productTitle') }}</h2>
        </div>
        <div class="product-grid">
          <div class="product-card">
            <div class="pc-icon"><ChartCandlestick :size="20" /></div>
            <h3>{{ t('home.productCard1Title') }}</h3>
            <p>{{ t('home.productCard1Desc') }}</p>
            <NuxtLink :to="localePath(`/trade/spot/${DEFAULT_SYMBOL}`)" class="pc-link">{{ t('home.startTrading') }} <ArrowRight :size="14" /></NuxtLink>
          </div>
          <div class="product-card">
            <div class="pc-icon"><BarChart3 :size="20" /></div>
            <h3>{{ t('home.productCard2Title') }}</h3>
            <p>{{ t('home.productCard2Desc') }}</p>
            <NuxtLink :to="localePath('/markets')" class="pc-link">{{ t('home.viewMarkets') }} <ArrowRight :size="14" /></NuxtLink>
          </div>
          <div class="product-card">
            <div class="pc-icon"><Wallet :size="20" /></div>
            <h3>{{ t('home.productCard3Title') }}</h3>
            <p>{{ t('home.productCard3Desc') }}</p>
            <NuxtLink :to="localePath('/assets')" class="pc-link">{{ t('home.assetsTitle') }} <ArrowRight :size="14" /></NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <!-- TRADING SHOWCASE — large split -->
    <section ref="terminalRef" class="showcase" :class="{ 'in-view': terminalInView }">
      <div class="section-shell showcase-grid">
        <div class="showcase-copy">
          <p class="eyebrow">{{ t('home.terminalEyebrow') }}</p>
          <h2>{{ t('home.terminalTitle') }}</h2>
          <p class="copy-body">{{ t('home.terminalDesc') }}</p>
          <ul class="copy-list">
            <li><Zap :size="14" /> {{ t('home.terminalFeat1') }}</li>
            <li><Shield :size="14" /> {{ t('home.terminalFeat2') }}</li>
            <li><ChartCandlestick :size="14" /> {{ t('home.terminalFeat3') }}</li>
          </ul>
          <AppButton variant="primary" size="md" @click="navigateTo(localePath(`/trade/spot/${DEFAULT_SYMBOL}`))">{{ t('home.terminalCTA') }}</AppButton>
        </div>
        <div class="showcase-visual">
          <div class="showcase-frame">
            <div class="frame-top"><span class="dot"></span><span class="dot"></span><span class="dot"></span><span class="frame-title">BTC/USDT · {{ t('markets.tabSpot') }}</span></div>
            <div class="frame-body">
              <div class="frame-chart">
                <div class="candle-row large"><span v-for="i in 24" :key="i" class="candle" :class="i%4===0?'down':'up'" :style="{height:`${18 + (i*11)%36}px`}"></span></div>
              </div>
              <div class="frame-book">
                <div class="book-line ask" v-for="i in 4" :key="'fa'+i"><span class="price down">67,2{{40+i}}</span><span class="bar" :style="{width: `${20+i*8}%`}"></span></div>
                <div class="book-mid">67,241.08</div>
                <div class="book-line bid" v-for="i in 4" :key="'fb'+i"><span class="price up">67,2{{38-i}}</span><span class="bar" :style="{width: `${24+i*6}%`}"></span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- TRUST — huge numbers -->
    <section ref="trustRef" class="trust" :class="{ 'in-view': trustInView }">
      <div class="section-shell">
        <div class="trust-grid">
          <div class="trust-item">
            <span class="trust-num font-num">99.99%</span>
            <span class="trust-label">{{ t('home.trustLabel1') }}</span>
            <span class="trust-desc">{{ t('home.trustDesc1') }}</span>
          </div>
          <div class="trust-item">
            <span class="trust-num font-num">$42B+</span>
            <span class="trust-label">{{ t('home.trustLabel2') }}</span>
            <span class="trust-desc">{{ t('home.trustDesc2') }}</span>
          </div>
          <div class="trust-item">
            <span class="trust-num font-num">1.2M+</span>
            <span class="trust-label">{{ t('home.trustLabel3') }}</span>
            <span class="trust-desc">{{ t('home.trustDesc3') }}</span>
          </div>
          <div class="trust-item">
            <span class="trust-num font-num">24/7</span>
            <span class="trust-label">{{ t('home.trustLabel4') }}</span>
            <span class="trust-desc">{{ t('home.trustDesc4') }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- APP SHOWCASE — phone -->
    <section ref="appRef" class="app-section" :class="{ 'in-view': appInView }">
      <div class="section-shell app-grid">
        <div class="phone-wrap">
          <div class="phone">
            <div class="phone-notch"></div>
            <div class="phone-screen">
              <div class="phone-head">{{ t('home.assetsTitle') }} <span class="font-num">$86,420</span></div>
              <div class="phone-row"><CoinIcon asset="BTC" :size="20" /><span>BTC</span><span class="font-num" style="margin-left:auto">1.2842</span></div>
              <div class="phone-row"><CoinIcon asset="ETH" :size="20" /><span>ETH</span><span class="font-num" style="margin-left:auto">12.04</span></div>
              <div class="phone-row"><CoinIcon asset="SOL" :size="20" /><span>SOL</span><span class="font-num" style="margin-left:auto">42.5</span></div>
              <div class="phone-chart"><span v-for="i in 12" :key="i" class="candle" :class="i%3?'up':'down'" :style="{height:`${8+i%6*4}px`}"></span></div>
            </div>
          </div>
        </div>
        <div class="app-copy">
          <p class="eyebrow">{{ t('home.appEyebrow') }}</p>
          <h2 style="white-space: pre-line">{{ t('home.appTitle') }}</h2>
          <p class="copy-body">{{ t('home.appDesc') }}</p>
          <div class="app-ctas">
            <AppButton variant="primary" size="md">{{ t('home.appCTA1') }}</AppButton>
            <AppButton variant="secondary" size="md">{{ t('home.appCTA2') }}</AppButton>
          </div>
        </div>
      </div>
    </section>

    <!-- FINAL CTA -->
    <section class="cta">
      <div class="section-shell cta-shell">
        <h2>{{ t('home.ctaTitle') }}</h2>
        <p>{{ t('home.ctaDesc') }}</p>
        <div class="cta-actions">
          <AppButton variant="primary" size="lg" @click="navigateTo(localePath(`/trade/spot/${DEFAULT_SYMBOL}`))">{{ t('home.startTrading') }}</AppButton>
          <AppButton variant="secondary" size="lg" @click="navigateTo(localePath('/markets'))">{{ t('home.viewMarkets') }}</AppButton>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.home{ background: var(--color-bg); }

/* HERO — 1.1fr 0.9fr, 72px header offset, huge title */
.hero{ position:relative; min-height: calc(100vh - var(--header-height)); display:flex; align-items:center; padding: 48px var(--content-pad) 64px; overflow:hidden; }
.hero-shell{ width:min(100%, var(--content-max)); margin:0 auto; display:grid; grid-template-columns: 1.1fr 0.9fr; gap: 48px; align-items:center; position:relative; z-index:1; }
.hero-grid{ position:absolute; inset:0; background-image: linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px); background-size: 32px 32px; opacity:0.35; mask-image: radial-gradient(800px 400px at 60% 20%, black, transparent); pointer-events:none; }
.hero-glow{ position:absolute; inset:0; background:
    radial-gradient(700px 420px at 22% 14%, rgba(23,212,162,0.09), transparent 68%),
    radial-gradient(520px 360px at 78% 8%, rgba(255,255,255,0.045), transparent 70%); opacity:1; pointer-events:none; }

.eyebrow{ font-size: 10.5px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-text-muted); margin:0 0 20px; display:inline-flex; align-items:center; gap:8px; font-weight:600; }
.eyebrow-dot{ width:5px; height:5px; border-radius:50%; background: var(--color-positive); box-shadow: 0 0 8px rgba(33,199,138,0.35); }

.hero-title{ font-family: var(--font-display); font-size: var(--text-hero); font-weight: 650; line-height:0.92; letter-spacing:-0.045em; margin:0 0 20px; color: #FFF; }
.title-line{ display:block; }
.title-line.accent{ color: #FFF; }
.hero-desc{ font-size: 16px; line-height:1.6; color: var(--color-text-secondary); max-width: 520px; margin:0 0 28px; }
.hero-ctas{ display:flex; gap:12px; flex-wrap:wrap; margin-bottom: 24px; }
.hero-trust{ display:flex; align-items:center; gap:8px; font-size: 11px; letter-spacing:0.04em; color: var(--color-text-muted); text-transform:uppercase; }
.trust-label{ color: var(--color-text-secondary); font-weight:600; }
.trust-dot{ opacity:0.4; }

/* hero right — layered terminal */
.hero-right{ position:relative; height: 520px; }
.terminal-mock{ position:absolute; inset: 0 0 0 0; background: var(--color-surface); border:1px solid var(--color-border); border-radius: 20px; overflow:hidden; box-shadow: 0 20px 60px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.06) inset; }
.tm-head{ display:flex; align-items:center; gap:12px; padding:14px 16px; border-bottom:1px solid var(--color-border); font-size:12px; }
.tm-pair{ display:flex; align-items:center; gap:6px; font-weight:700; }
.tm-badge{ padding:2px 6px; border-radius:4px; background: transparent; border:1px solid var(--color-border-strong); font-size:10px; letter-spacing:0.06em; font-weight:600; color: var(--color-text-muted); }
.tm-price{ margin-left:auto; font-weight:700; font-size:14px; }
.tm-change{ padding:2px 6px; border-radius:4px; font-size:11px; font-weight:600; }
.tm-change.up{ color:var(--color-positive); background:var(--color-positive-soft); }
.tm-change.down{ color:var(--color-negative); background:var(--color-negative-soft); }
.tm-body{ display:grid; grid-template-columns: 1.7fr 0.9fr; height: calc(100% - 45px); }
.tm-chart{ padding:16px; display:flex; flex-direction:column; gap:12px; border-right:1px solid var(--color-border); }
.candle-row{ display:flex; align-items:flex-end; gap:4px; height:120px; }
.candle{ width:6px; border-radius:2px; background: var(--color-positive); }
.candle.down{ background: var(--color-negative); }
.candle-row.large .candle{ width:8px; }
.tm-volume{ display:flex; align-items:flex-end; gap:4px; opacity:0.6; }
.vol{ width:6px; background: var(--color-text-muted); border-radius:2px; }
.tm-side{ display:flex; flex-direction:column; }
.tm-book{ flex:1; padding:12px; display:flex; flex-direction:column; gap:4px; }
.book-line{ display:flex; align-items:center; justify-content:space-between; font-size:11px; position:relative; }
.book-line .price{ position:relative; z-index:1; }
.book-line .bar{ position:absolute; right:0; top:0; bottom:0; background: currentColor; opacity:0.08; border-radius:2px; }
.book-line.ask{ color: var(--color-negative); }
.book-line.bid{ color: var(--color-positive); }
.book-mid{ text-align:center; font-weight:700; padding:8px 0; border-top:1px solid var(--color-border); border-bottom:1px solid var(--color-border); margin:4px 0; }
.tm-actions{ display:grid; grid-template-columns:1fr 1fr; gap:8px; padding:12px; }
.tm-btn{ height:32px; display:flex; align-items:center; justify-content:center; border-radius: 8px; font-size:12px; font-weight:700; }
.tm-btn.buy{ background: var(--color-positive); color:#050505; }
.tm-btn.sell{ background: var(--color-negative); color:#050505; }

/* 实底浮层：不透明以杜绝下方盘口数字透出（截图重叠根因） */
.float-card{ position:absolute; background: #0E0E10; border:1px solid rgba(255,255,255,0.10); border-radius:16px; padding:14px; box-shadow: 0 20px 50px rgba(0,0,0,0.7), 0 1px 0 rgba(255,255,255,0.06) inset; z-index:2; }
.market-float{ top: 18px; right: -6px; width: 248px; animation: float 6s ease-in-out infinite; }
.portfolio-float{ bottom: 18px; left: -10px; width: 214px; animation: float 6s ease-in-out infinite reverse; }
.float-head{ font-size:9px; letter-spacing:0.1em; text-transform:uppercase; color: var(--color-text-muted); margin-bottom:10px; font-weight:700; }
.float-row{ display:grid; grid-template-columns: 20px 38px 88px 62px; align-items:center; gap:8px; font-size:12px; padding:6px 0; border-bottom:1px solid rgba(255,255,255,0.06); }
.float-row:last-child{ border-bottom:none; }
.float-coin{ display:flex; justify-content:center; }
.float-symbol{ font-weight:700; font-size:11px; letter-spacing:-0.02em; }
.float-price{ text-align:right; font-weight:600; font-size:12px; white-space:nowrap; font-variant-numeric: tabular-nums; }
.float-change{ font-size:11px; min-width:62px; text-align:right; white-space:nowrap; }
.float-change :deep(.price-flash){ padding:2px 4px; border-radius:4px; }
.pf-row{ display:flex; align-items:center; gap:8px; font-size:12px; padding:5px 0; }
.pf-row span:last-child{ margin-left:auto; font-weight:600; }
.pf-total{ margin-top:8px; padding-top:10px; border-top:1px solid var(--color-border); display:flex; justify-content:space-between; font-weight:700; font-size:13px; }
.up{ color:var(--color-positive); } .down{ color:var(--color-negative); }
@keyframes float{ 0%,100%{ transform: translateY(0) } 50%{ transform: translateY(-6px) } }

/* TICKER STRIP — marquee, Mock 时也持续跑动 */
.ticker-strip{ border-top:1px solid var(--color-border); border-bottom:1px solid var(--color-border); background: #080808; overflow:hidden; position:relative; }
.ticker-strip::before, .ticker-strip::after{ content:''; position:absolute; top:0; bottom:0; width:40px; z-index:1; pointer-events:none; }
.ticker-strip::before{ left:0; background: linear-gradient(90deg, #080808, transparent); }
.ticker-strip::after{ right:0; background: linear-gradient(-90deg, #080808, transparent); }
.strip-track{ overflow:hidden; }
.strip-inner{ display:flex; gap: 0; width: max-content; animation: marquee 28s linear infinite; }
.ticker-strip:hover .strip-inner{ animation-play-state: paused; }
.strip-inner.no-motion{ animation: none; width: auto; overflow-x:auto; scrollbar-width:none; }
.ticker-item{ display:flex; align-items:center; gap:8px; padding: 14px 22px; border-right:1px solid rgba(255,255,255,0.06); text-decoration:none; white-space:nowrap; flex: 0 0 auto; min-width: 196px; justify-content:center; }
.ticker-symbol{ font-weight:700; font-size:12px; color:#FFF; letter-spacing:-0.02em; }
.ticker-price{ font-size:13px !important; font-weight:600; }
@keyframes marquee{ 0%{ transform: translateX(0) } 100%{ transform: translateX(-50%) } }

/* POPULAR ASSETS — per-coin icons */
.popular-assets{ padding: var(--section-pad) 0; background: var(--color-bg); }
.popular-assets .section-desc{ color: var(--color-text-secondary); font-size:14px; margin:8px 0 0; }
.asset-grid{ display:grid; grid-template-columns: repeat(6,1fr); gap:16px; margin-top:32px; }
.asset-card{ background: var(--color-surface); border:1px solid var(--color-border); border-radius:16px; padding:20px; display:flex; flex-direction:column; gap:10px; align-items:center; text-align:center; text-decoration:none; transition: border-color var(--motion-fast) var(--ease-standard), transform var(--motion-fast) var(--ease-standard); }
.asset-card:hover{ border-color: var(--color-border-strong); transform: translateY(-2px); }
.asset-card .asset-symbol{ font-weight:700; font-size:13px; color:var(--color-text-primary); }
.asset-card .asset-price{ font-size:13px; color:var(--color-text-primary); }
.asset-card .asset-change{ font-size:12px; font-weight:600; }
.asset-card .asset-change.up{ color:var(--color-positive); } .asset-card .asset-change.down{ color:var(--color-negative); }
@media (max-width: 1024px){ .asset-grid{ grid-template-columns: repeat(3,1fr); } }
@media (max-width: 640px){ .asset-grid{ grid-template-columns: repeat(2,1fr); } }

/* SHARED section shell */
.section-shell{ width:min(100%, var(--content-max)); margin:0 auto; padding: 0 var(--content-pad); }
.product-section{ padding: var(--section-pad) 0; position:relative; background-image: url('/images/product-mesh.webp'); background-size: 575px 357px; background-repeat: repeat; background-position: 0 0; }
.section-head{ margin-bottom: 48px; }
.section-head .eyebrow{ margin-bottom:12px; }
.section-title{ font-family: var(--font-display); font-size: clamp(32px, 4vw, 44px); font-weight:700; letter-spacing:-0.03em; line-height:1; margin:0; }
.product-grid{ display:grid; grid-template-columns: repeat(3,1fr); gap: 16px; }
.product-card{ background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-card); padding:28px; display:flex; flex-direction:column; gap:12px; transition: border-color var(--motion-fast) var(--ease-standard), transform var(--motion-fast) var(--ease-standard); }
.product-card:hover{ border-color: var(--color-border-strong); transform: translateY(-2px); }
.pc-icon{ width:40px; height:40px; border-radius:10px; background: rgba(255,255,255,0.06); color:#FFF; display:flex; align-items:center; justify-content:center; }
.product-card h3{ font-size:16px; font-weight:700; margin:0; }
.product-card p{ font-size:13px; color:var(--color-text-secondary); line-height:1.6; margin:0; flex:1; }
.pc-link{ font-size:13px; font-weight:600; color:#FFF; text-decoration:none; display:inline-flex; align-items:center; gap:4px; }
.pc-link:hover{ gap:8px; }

/* SHOWCASE */
.showcase{ padding: var(--section-pad) 0; background: #080808; border-top:1px solid var(--color-border); border-bottom:1px solid var(--color-border); position:relative; overflow:hidden; }
.showcase::before{ content:''; position:absolute; inset:0; background-image: url('/images/showcase-grid.webp'); background-size: 537px 268px; background-repeat: repeat; opacity:0.35; pointer-events:none; }
.showcase-grid{ display:grid; grid-template-columns: 0.9fr 1.1fr; gap: 64px; align-items:center; }
.showcase-copy h2{ font-family:var(--font-display); font-size: clamp(32px, 4vw, 42px); font-weight:700; letter-spacing:-0.03em; line-height:1; margin:12px 0 16px; }
.copy-body{ color:var(--color-text-secondary); line-height:1.7; margin:0 0 20px; }
.copy-list{ list-style:none; padding:0; margin:0 0 24px; display:flex; flex-direction:column; gap:8px; font-size:13px; color:var(--color-text-secondary); }
.copy-list li{ display:flex; align-items:center; gap:8px; }
.showcase-frame{ background: var(--color-surface); border:1px solid var(--color-border); border-radius:20px; overflow:hidden; box-shadow: 0 24px 64px rgba(0,0,0,0.5); }
.frame-top{ display:flex; align-items:center; gap:6px; padding:12px 16px; border-bottom:1px solid var(--color-border); font-size:12px; }
.frame-top .dot{ width:8px; height:8px; border-radius:50%; background: rgba(255,255,255,0.2); }
.frame-title{ margin-left:8px; font-weight:600; }
.frame-body{ display:grid; grid-template-columns:1.6fr 0.9fr; min-height: 260px; }
.frame-chart{ padding:16px; border-right:1px solid var(--color-border); display:flex; align-items:flex-end; }
.frame-book{ padding:16px; display:flex; flex-direction:column; gap:6px; justify-content:center; }

/* TRUST */
.trust{ padding: var(--section-pad) 0; position:relative; overflow:hidden; }
.trust::before{ content:''; position:absolute; inset:0; background-image: url('/images/trust-bg.webp'); background-size: 745px 215px; background-repeat: no-repeat; background-position: 80% 50%; opacity:0.18; pointer-events:none; }
.trust-grid{ display:grid; grid-template-columns: repeat(4,1fr); gap:32px; }
.trust-item{ display:flex; flex-direction:column; gap:6px; padding-left:24px; border-left:1px solid var(--color-border); }
.trust-item:first-child{ padding-left:0; border-left:none; }
.trust-num{ font-family: var(--font-display); font-size: 48px; font-weight:700; letter-spacing:-0.04em; line-height:1; }
.trust-label{ font-size:13px; font-weight:600; color:#FFF; letter-spacing:-0.01em; }
.trust-desc{ font-size:12px; color:var(--color-text-muted); }

/* APP */
.app-section{ padding: var(--section-pad) 0; background: #080808; border-top:1px solid var(--color-border); }
.app-grid{ display:grid; grid-template-columns: 0.9fr 1.1fr; gap:64px; align-items:center; }
.phone-wrap{ display:flex; justify-content:center; }
.phone{ width:260px; height:520px; background: #111; border:1px solid rgba(255,255,255,0.12); border-radius:36px; padding:12px; box-shadow: 0 24px 64px rgba(0,0,0,0.6); position:relative; }
.phone-notch{ position:absolute; top:12px; left:50%; transform:translateX(-50%); width:80px; height:18px; background:#050505; border-radius:0 0 12px 12px; }
.phone-screen{ height:100%; background: #0A0A0A; border-radius:24px; padding:24px 16px 16px; display:flex; flex-direction:column; gap:12px; overflow:hidden; }
.phone-head{ display:flex; justify-content:space-between; font-size:12px; font-weight:600; padding-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.06); }
.phone-row{ display:flex; align-items:center; gap:8px; font-size:13px; padding:8px; background: rgba(255,255,255,0.04); border-radius:10px; }
.phone-chart{ margin-top:auto; display:flex; align-items:flex-end; gap:3px; height:60px; }
.app-copy h2{ font-family:var(--font-display); font-size: clamp(32px,4vw,44px); font-weight:700; letter-spacing:-0.03em; line-height:1; margin:12px 0 16px; }
.app-ctas{ display:flex; gap:12px; margin-top:24px; }

/* CTA */
.cta{ padding: 100px 0; text-align:center; }
.cta-shell h2{ font-family:var(--font-display); font-size: clamp(36px,5vw,56px); font-weight:700; letter-spacing:-0.04em; line-height:1; margin:0 0 12px; }
.cta-shell p{ color:var(--color-text-secondary); margin:0 0 32px; }
.cta-actions{ display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }

/* reveal */
.product-card, .trust-item, .showcase-copy, .app-copy{ opacity:1; }
@media (prefers-reduced-motion: no-preference){
  .in-view .product-card{ animation: reveal 600ms var(--ease-standard) both; }
  .in-view .product-card:nth-child(2){ animation-delay:100ms; }
  .in-view .product-card:nth-child(3){ animation-delay:200ms; }
  .in-view .trust-item{ animation: reveal 600ms var(--ease-standard) both; }
  .in-view .trust-item:nth-child(2){ animation-delay:80ms; }
  .in-view .trust-item:nth-child(3){ animation-delay:160ms; }
  .in-view .trust-item:nth-child(4){ animation-delay:240ms; }
}
@keyframes reveal{ from{ opacity:0; transform: translateY(16px) } to{ opacity:1; transform:translateY(0) } }

/* responsive */
@media(max-width:1024px){
  .hero-shell{ grid-template-columns:1fr; gap:32px; }
  .hero-right{ height:420px; }
  .product-grid{ grid-template-columns:1fr; }
  .showcase-grid, .app-grid{ grid-template-columns:1fr; }
  .trust-grid{ grid-template-columns: repeat(2,1fr); }
  .trust-item:nth-child(3){ border-left:none; padding-left:0; }
}
@media(max-width:640px){
  .hero{ padding:32px 16px 40px; min-height:auto; }
  .hero-title{ font-size: var(--text-hero-sm); }
  .hero-right{ height:360px; }
  .market-float{ display:none; }
  .portfolio-float{ left:0; right:0; width:auto; bottom:12px; }
  .strip-inner{ padding:12px 16px; gap:16px; }
  .trust-grid{ grid-template-columns:1fr; }
  .trust-item{ border-left:none; padding-left:0; border-top:1px solid var(--color-border); padding-top:16px; }
  .trust-item:first-child{ border-top:none; padding-top:0; }
  .phone{ width:220px; height:440px; }
}
</style>
