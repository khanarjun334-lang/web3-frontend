<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import { getAllTickers } from '@/api/trading'
import { formatPercent, formatPrice } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import PriceFlash from '@/components/trading/PriceFlash.vue'
import { useInView } from '@/composables/useInView'
import { useTilt } from '@/composables/useTilt'
import { useVerticalMarquee } from '@/composables/useVerticalMarquee'
import { useCountUp } from '@/composables/useCountUp'
import {
  ArrowRight, ChartCandlestick, Wallet, LineChart, Bot,
} from '@lucide/vue'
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

/* LIVE data for hero cards & market strip */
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

/* ---------- 紫幕：双 radial 产品大卡 3D 倾斜 ---------- */
const spotCardEl = ref<HTMLElement | null>(null)
const buyCardEl = ref<HTMLElement | null>(null)
useTilt(spotCardEl, 5)
useTilt(buyCardEl, 5)

/* ---------- 白幕：评价 marquee ---------- */
const quotesRowA = computed(() => [
  { a: t('home.testi1a'), hl: t('home.testi1b'), c: t('home.testi1c'), name: t('home.testi1Name'), role: t('home.testi1Role') },
  { a: t('home.testi2a'), hl: t('home.testi2b'), c: t('home.testi2c'), name: t('home.testi2Name'), role: t('home.testi2Role') },
  { a: t('home.testi3a'), hl: t('home.testi3b'), c: t('home.testi3c'), name: t('home.testi3Name'), role: t('home.testi3Role') },
])
const quotesRowB = computed(() => [
  { a: t('home.testi4a'), hl: t('home.testi4b'), c: t('home.testi4c'), name: t('home.testi4Name'), role: t('home.testi4Role') },
  { a: t('home.testi5a'), hl: t('home.testi5b'), c: t('home.testi5c'), name: t('home.testi5Name'), role: t('home.testi5Role') },
  { a: t('home.testi6a'), hl: t('home.testi6b'), c: t('home.testi6c'), name: t('home.testi6Name'), role: t('home.testi6Role') },
])
const marqueeRowA = computed(() => [...quotesRowA.value, ...quotesRowA.value])
const marqueeRowB = computed(() => [...quotesRowB.value, ...quotesRowB.value])

// 垂直 marquee：JS 整数像素位移（CSS 连续动画会因亚像素重排导致文字抖动/闪烁）
const trackAEl = ref<HTMLElement | null>(null)
const trackBEl = ref<HTMLElement | null>(null)
const marqueeHovered = ref(false)
const marqueePaused = computed(() => prefersReducedMotion.value || marqueeHovered.value)
useVerticalMarquee(trackAEl, marqueePaused, 22)
useVerticalMarquee(trackBEl, marqueePaused, -18)

/* ---------- 黑幕：统计彩块计数 ---------- */
const statsRef = ref<HTMLElement | null>(null)
const statsInView = useInView(statsRef)
const uptimeNum = useCountUp(99.99, statsInView, { decimals: 2 })
const volumeNum = useCountUp(42, statsInView, { decimals: 0 })
const usersNum = useCountUp(1.2, statsInView, { decimals: 1 })

const marketRef = ref<HTMLElement | null>(null)

onMounted(() => { detectReducedMotion(); void loadOverview() })
onBeforeUnmount(() => { stopWall(); stopReducedMotionWatch() })
</script>

<template>
  <div class="home">
    <!-- ============ 第一幕 · 黑幕 hero（居中斜体大标题） ============ -->
    <section class="hero">
      <div class="hero-shell">
        <div class="hero-copy">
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
        </div>

        <!-- 实时行情大面板：填满右侧幕布 -->
        <div class="hero-panel" aria-hidden="true">
          <div class="hp-head">
            <span class="hp-dot"></span>
            {{ t('home.marketLive') }}
            <span v-if="isMockData" class="hp-badge">Mock</span>
          </div>
          <div class="hp-grid">
            <div v-for="item in overviewPairs.slice(0, 8)" :key="item.symbol" class="hp-row">
              <span class="hp-coin"><CoinIcon :asset="item.symbol" :size="20" /></span>
              <span class="hp-symbol font-num">{{ item.symbol }}</span>
              <span class="hp-price font-num">{{ formatPrice(item.ticker?.lastPrice, priceDigits(item.ticker?.lastPrice)) }}</span>
              <span class="hp-change">
                <PriceFlash :value="item.ticker?.priceChangePercent24h ?? null" :text="formatPercent(item.ticker?.priceChangePercent24h)" :digits="2" colorize />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 行情跑马灯 -->
    <section ref="marketRef" class="ticker-strip" :class="{ 'is-paused': prefersReducedMotion }">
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

    <!-- ============ 第二幕 · 紫幕（黑→紫→淡紫）：双 radial 产品大卡 ============ -->
    <section class="act-products">
      <div class="section-shell">
        <div class="matrix-grid">
          <!-- 现货 · 青蓝宇宙 -->
          <div ref="spotCardEl" class="big-card card-emerald">
            <svg class="bc-art" viewBox="0 0 260 200" fill="none" aria-hidden="true">
              <!-- 玻璃行情面板 -->
              <g transform="rotate(-6 130 100)">
                <rect x="18" y="22" width="224" height="156" rx="18" fill="rgba(255,255,255,0.14)"/>
                <rect x="18" y="22" width="224" height="156" rx="18" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>
                <!-- 网格 -->
                <path d="M34 62h192M34 96h192M34 130h192" stroke="rgba(255,255,255,0.14)"/>
                <!-- 蜡烛 -->
                <g>
                  <rect x="46" y="108" width="10" height="42" rx="3" fill="rgba(255,255,255,0.85)"/>
                  <rect x="70" y="88" width="10" height="52" rx="3" fill="rgba(255,255,255,0.45)"/>
                  <rect x="94" y="72" width="10" height="60" rx="3" fill="rgba(255,255,255,0.85)"/>
                  <rect x="118" y="84" width="10" height="40" rx="3" fill="rgba(255,255,255,0.45)"/>
                  <rect x="142" y="58" width="10" height="58" rx="3" fill="rgba(255,255,255,0.85)"/>
                  <rect x="166" y="44" width="10" height="52" rx="3" fill="rgba(255,255,255,0.45)"/>
                  <rect x="190" y="30" width="10" height="58" rx="3" fill="#FFFFFF"/>
                </g>
                <!-- 趋势线 + 顶点光点 -->
                <path d="M40 128 L88 106 L136 92 L184 62 L226 40" stroke="#02120C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                <circle cx="226" cy="40" r="6" fill="#02120C"/>
                <circle cx="226" cy="40" r="10" fill="rgba(2,18,12,0.25)"/>
                <!-- 价格胶囊 -->
                <rect x="150" y="150" width="76" height="20" rx="10" fill="rgba(2,18,12,0.75)"/>
                <text x="188" y="164" text-anchor="middle" font-family="monospace" font-size="12" fill="#7CFFD4">+12.4%</text>
              </g>
            </svg>
            <div class="bc-chip"><ChartCandlestick :size="18" /></div>
            <h3 class="bc-title">{{ t('home.productCard1Title') }}</h3>
            <p class="bc-desc">{{ t('home.productCard1Desc') }}</p>
            <div class="bc-actions">
              <AppButton variant="secondary" size="md" class="bc-btn-solid" @click="navigateTo(localePath(`/trade/spot/${DEFAULT_SYMBOL}`))">
                {{ t('home.startTrading') }} <ArrowRight :size="14" style="margin-left:4px" />
              </AppButton>
              <AppButton variant="secondary" size="md" class="bc-btn-ghost" @click="navigateTo(localePath('/markets'))">
                {{ t('home.viewMarkets') }}
              </AppButton>
            </div>
          </div>

          <!-- 买币 · 金洋红宇宙 -->
          <div ref="buyCardEl" class="big-card card-amber">
            <svg class="bc-art" viewBox="0 0 260 200" fill="none" aria-hidden="true">
              <g transform="rotate(-6 130 100)">
                <!-- 银行卡 -->
                <rect x="26" y="46" width="190" height="118" rx="16" fill="rgba(255,255,255,0.16)"/>
                <rect x="26" y="46" width="190" height="118" rx="16" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/>
                <rect x="44" y="66" width="30" height="22" rx="5" fill="#FFE1A0"/>
                <path d="M44 118h60" stroke="rgba(255,255,255,0.55)" stroke-width="6" stroke-linecap="round"/>
                <path d="M44 136h38" stroke="rgba(255,255,255,0.3)" stroke-width="6" stroke-linecap="round"/>
                <circle cx="186" cy="128" r="16" fill="rgba(255,255,255,0.25)"/>
                <circle cx="170" cy="128" r="16" fill="rgba(255,255,255,0.45)"/>
                <!-- 币堆 -->
                <g>
                  <ellipse cx="206" cy="34" rx="26" ry="9" fill="rgba(2,18,12,0.35)"/>
                  <rect x="180" y="12" width="52" height="22" rx="11" fill="#FFFFFF"/>
                  <text x="206" y="28" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700" fill="#B4690E">$</text>
                  <ellipse cx="170" cy="16" rx="20" ry="7" fill="rgba(2,18,12,0.3)"/>
                  <rect x="150" y="-2" width="40" height="18" rx="9" fill="rgba(255,255,255,0.75)"/>
                </g>
              </g>
            </svg>
            <div class="bc-chip"><Wallet :size="18" /></div>
            <h3 class="bc-title">{{ t('header.quickBuy') }}</h3>
            <p class="bc-desc">{{ t('home.buyCardDesc') }}</p>
            <div class="bc-actions">
              <AppButton variant="secondary" size="md" class="bc-btn-solid" @click="navigateTo(localePath('/buy'))">
                {{ t('header.quickBuy') }} <ArrowRight :size="14" style="margin-left:4px" />
              </AppButton>
            </div>
          </div>
        </div>

        <!-- 小产品行 -->
        <div class="minor-row">
          <NuxtLink :to="localePath('/markets')" class="minor-card">
            <span class="mc-icon"><LineChart :size="20" /></span>
            <h4>{{ t('home.productCard2Title') }}</h4>
            <p>{{ t('home.productCard2Desc') }}</p>
          </NuxtLink>
          <NuxtLink :to="localePath('/assets')" class="minor-card">
            <span class="mc-icon"><Wallet :size="20" /></span>
            <h4>{{ t('home.productCard3Title') }}</h4>
            <p>{{ t('home.productCard3Desc') }}</p>
          </NuxtLink>
          <NuxtLink :to="localePath('/trade/strategy')" class="minor-card">
            <span class="mc-icon"><Bot :size="20" /></span>
            <h4>{{ t('strategy.title') }}</h4>
            <p>{{ t('home.minorStrategyDesc') }}</p>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- ============ 第三幕 · 白幕（淡紫）：白玻璃评价墙 ============ -->
    <section class="act-testi">
      <div class="section-shell">
        <h2 class="act-title ink">{{ t('home.testiTitle') }}</h2>
        <div class="testi-marquee" @mouseenter="marqueeHovered = true" @mouseleave="marqueeHovered = false">
          <div class="testi-col">
            <div ref="trackAEl" class="testi-track">
              <div v-for="(q, i) in marqueeRowA" :key="'a' + i" class="testi-card">
                <p class="testi-text">"{{ q.a }}<em>{{ q.hl }}</em>{{ q.c }}"</p>
                <div class="testi-meta">
                  <span class="testi-avatar" :class="`av-${i % 4}`">{{ q.name.slice(0, 1) }}</span>
                  <span class="testi-name">{{ q.name }}</span>
                  <span class="testi-role">{{ q.role }}</span>
                </div>
              </div>
            </div>
          </div>
          <div class="testi-col">
            <div ref="trackBEl" class="testi-track">
              <div v-for="(q, i) in marqueeRowB" :key="'b' + i" class="testi-card">
                <p class="testi-text">"{{ q.a }}<em>{{ q.hl }}</em>{{ q.c }}"</p>
                <div class="testi-meta">
                  <span class="testi-avatar" :class="`av-${(i + 2) % 4}`">{{ q.name.slice(0, 1) }}</span>
                  <span class="testi-name">{{ q.name }}</span>
                  <span class="testi-role">{{ q.role }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ 第四幕 · 紫→黑幕：统计彩块 ============ -->
    <section ref="statsRef" class="act-stats">
      <div class="section-shell">
        <h2 class="act-title">{{ t('home.statsTitle') }}</h2>
        <p class="act-sub">{{ t('home.statsSubtitle') }}</p>
        <div class="stats-grid">
          <div class="stat-tile tile-emerald">
            <span class="st-num font-num"><span class="counter">{{ uptimeNum }}</span>%</span>
            <span class="st-label">{{ t('home.trustLabel1') }}</span>
          </div>
          <div class="stat-tile tile-deep">
            <span class="st-num font-num">$<span class="counter">{{ volumeNum }}</span>B+</span>
            <span class="st-label">{{ t('home.trustLabel2') }}</span>
          </div>
          <div class="stat-tile tile-moss">
            <span class="st-num font-num"><span class="counter">{{ usersNum }}</span>M+</span>
            <span class="st-label">{{ t('home.trustLabel3') }}</span>
          </div>
          <div class="stat-tile tile-night">
            <span class="st-num font-num">24/7</span>
            <span class="st-label">{{ t('home.trustLabel4') }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ============ 第五幕 · 黑幕 CTA ============ -->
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
.home{ background: #000; }

/* ---------- 第一幕 · 黑幕 hero ---------- */
.hero{
  position:relative; overflow:hidden;
  /* 第一屏 = hero + 行情跑马灯（约 52px）正好占满一屏，跑马灯压在底缘 */
  min-height: calc(100vh - var(--header-height) - 52px);
  display:flex; align-items:center;
  padding: 96px var(--content-pad);
}
/* 整幅环境光：左右两团翡翠辉光 + 微网格，黑幕不再空旷 */
.hero::before{
  content:''; position:absolute; inset:0; pointer-events:none;
  background:
    radial-gradient(760px 520px at 12% 30%, rgba(23,212,162,0.10), transparent 65%),
    radial-gradient(680px 480px at 88% 62%, rgba(23,212,162,0.07), transparent 65%);
}
.hero::after{
  content:''; position:absolute; inset:0; pointer-events:none; opacity:0.5;
  background-image:
    linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
  background-size: 36px 36px;
  mask-image: radial-gradient(900px 560px at 50% 40%, black, transparent);
}
.hero-shell{
  position:relative; z-index:1;
  width:min(100%, var(--content-max)); margin:0 auto;
  display:grid; grid-template-columns: 1.02fr 0.98fr; gap:64px; align-items:center;
}
.hero-copy{ text-align:left; }
.hero-title{
  font-family: var(--font-display); font-style: italic;
  font-size: clamp(44px, 5vw, 72px); font-weight: 800; line-height:1.05; letter-spacing:-0.02em;
  color:#FFF; margin:0 0 20px;
}
.hero-desc{ font-size:16px; line-height:1.65; color: var(--color-text-secondary); max-width:480px; margin:0 0 36px; }
.hero-ctas{ display:flex; gap:14px; flex-wrap:wrap; }

/* 实时行情大面板 */
.hero-panel{
  background: rgba(255,255,255,0.045);
  border:1px solid rgba(23,212,162,0.22);
  border-radius:24px; padding:22px 24px;
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 24px 72px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08);
}
.hp-head{ display:flex; align-items:center; gap:8px; font-size:10px; letter-spacing:0.12em; text-transform:uppercase; color: var(--color-text-muted); font-weight:700; margin-bottom:16px; }
.hp-dot{ width:7px; height:7px; border-radius:50%; background: var(--color-positive); box-shadow: 0 0 10px var(--color-positive); }
.hp-badge{ padding:1px 8px; border-radius:999px; font-size:9px; border:1px solid rgba(255,255,255,0.2); color: var(--color-text-muted); }
.hp-grid{ display:grid; grid-template-columns:1fr 1fr; column-gap:28px; }
.hp-row{
  display:grid; grid-template-columns: 26px 44px 1fr 78px; align-items:center; gap:8px;
  padding:11px 0; border-bottom:1px solid rgba(255,255,255,0.06); font-size:13px;
}
.hp-row:nth-last-child(-n+2){ border-bottom:none; }
.hp-coin{ display:flex; justify-content:center; }
.hp-symbol{ font-weight:700; font-size:12px; }
.hp-price{ text-align:right; font-weight:600; font-variant-numeric: tabular-nums; white-space:nowrap; }
.hp-change{ text-align:right; white-space:nowrap; }

/* ---------- 行情跑马灯 ---------- */
.ticker-strip{ border-top:1px solid rgba(255,255,255,0.12); border-bottom:1px solid rgba(255,255,255,0.12); background:#000; overflow:hidden; position:relative; }
.ticker-strip::before, .ticker-strip::after{ content:''; position:absolute; top:0; bottom:0; width:40px; z-index:1; pointer-events:none; }
.ticker-strip::before{ left:0; background: linear-gradient(90deg, #000, transparent); }
.ticker-strip::after{ right:0; background: linear-gradient(-90deg, #000, transparent); }
.strip-track{ overflow:hidden; }
.strip-inner{ display:flex; gap:0; width:max-content; animation: marquee 28s linear infinite; }
.ticker-strip:hover .strip-inner{ animation-play-state: paused; }
.strip-inner.no-motion{ animation:none; width:auto; overflow-x:auto; scrollbar-width:none; }
.ticker-item{ display:flex; align-items:center; gap:8px; padding:14px 22px; border-right:1px solid rgba(255,255,255,0.08); text-decoration:none; white-space:nowrap; flex:0 0 auto; min-width:196px; justify-content:center; }
.ticker-symbol{ font-weight:700; font-size:12px; color:#FFF; letter-spacing:-0.02em; }
.ticker-price{ font-size:13px !important; font-weight:600; }
@keyframes marquee{ 0%{ transform: translateX(0) } 100%{ transform: translateX(-50%) } }

/* ---------- 第二幕 · 紫幕产品大卡 ---------- */
.act-products{
  padding: 150px 0 var(--section-pad); position:relative;
  background: var(--curtain-to-light);
}
.section-shell{ width:min(100%, var(--content-max)); margin:0 auto; padding: 0 var(--content-pad); }
.matrix-grid{ display:grid; grid-template-columns: 1fr 1fr; gap:24px; }
.big-card{
  position:relative; overflow:hidden; border-radius:32px; min-height:420px;
  padding:36px; display:flex; flex-direction:column; justify-content:flex-end; gap:10px;
  color:#FFF; transition: transform 400ms var(--ease-standard), box-shadow 400ms var(--ease-standard);
  will-change: transform;
}
.big-card:hover{ transform: translateY(-6px); }
.card-emerald{
  background: radial-gradient(66.79% 78.36% at 5.58% 3.36%, #34F5C5 0%, #0B8F5E 100%);
  box-shadow: 0 24px 64px rgba(29,209,161,0.32);
}
.card-emerald:hover{ box-shadow: 0 32px 80px rgba(29,209,161,0.46); }
.card-amber{
  background: radial-gradient(88.32% 103.62% at 5.88% 0%, #FFE1A0 0%, #E89B3C 100%);
  box-shadow: 0 24px 64px rgba(232,182,76,0.30);
}
.card-amber:hover{ box-shadow: 0 32px 80px rgba(232,182,76,0.44); }
.bc-art{
  position:absolute; right:-14px; top:18px; width:54%; max-width:290px;
  filter: drop-shadow(0 18px 36px rgba(0,0,0,0.22));
  transition: transform 400ms var(--ease-standard); pointer-events:none;
}
.big-card:hover .bc-art{ transform: scale(1.04) rotate(-1deg); }
.bc-chip{
  width:44px; height:44px; border-radius:13px; display:flex; align-items:center; justify-content:center;
  background:#FFFFFF; color: var(--ink);
  box-shadow: 0 6px 18px rgba(0,0,0,0.18);
  margin-bottom:6px;
}
.bc-title{ font-family: var(--font-display); font-size:26px; font-weight:800; margin:0; letter-spacing:-0.01em; }
.bc-desc{ font-size:14px; line-height:1.6; color: rgba(255,255,255,0.92); margin:0 0 18px; max-width:420px; }
.bc-actions{ display:flex; gap:12px; flex-wrap:wrap; }
/* 大卡上的按钮覆写：白实心 + 白描边（HitPaw 卡内按钮语法） */
.bc-btn-solid.variant-secondary{ background:#FFF; border:none; color: var(--ink); }
.bc-btn-solid.variant-secondary:hover:not(:disabled){ background:#F4F0FF; border:none; }
.bc-btn-ghost.variant-secondary{ background:transparent; border:2px solid rgba(255,255,255,0.5); color:#FFF; }
.bc-btn-ghost.variant-secondary:hover:not(:disabled){ border-color:#FFF; background:transparent; }

/* 小产品行 */
.minor-row{
  margin-top:24px; display:grid; grid-template-columns: repeat(3, 1fr); gap:24px;
  background: rgba(8,2,17,0.55); border-radius:24px; padding:28px;
  backdrop-filter: blur(10px);
}
.minor-card{ text-decoration:none; color:#FFF; display:flex; flex-direction:column; gap:8px; padding:0 20px; border-left:1px solid rgba(255,255,255,0.14); }
.minor-card:first-child{ border-left:none; padding-left:0; }
.mc-icon{
  width:38px; height:38px; border-radius:11px; display:flex; align-items:center; justify-content:center;
  background: rgba(255,255,255,0.10); border:1px solid rgba(255,255,255,0.16);
  color:#FFF; margin-bottom:4px;
}
.minor-card h4{ margin:0; font-size:15px; font-weight:700; font-family: var(--font-display); }
.minor-card p{ margin:0; font-size:12px; line-height:1.6; color: rgba(255,255,255,0.75); }

/* ---------- 第三幕 · 白幕评价墙 ---------- */
.act-testi{ padding: var(--section-pad) 0; background: var(--curtain-pale); }
.act-title{ font-family: var(--font-display); font-size: clamp(30px, 3.6vw, 42px); font-weight:800; letter-spacing:-0.02em; margin:0 0 40px; color:#FFF; }
.act-title.ink{ color: var(--ink); }
.testi-marquee{
  display:grid; grid-template-columns: 1fr 1fr; gap:24px; height:520px;
  mask-image: linear-gradient(180deg, transparent, black 9%, black 91%, transparent);
}
.testi-col{ overflow:hidden; }
.testi-track{
  display:flex; flex-direction:column; gap:20px;
  will-change: transform; transform: translate3d(0, 0, 0);
}
.testi-card{
  width:100%; background: rgba(255,255,255,0.4); border-radius:24px; padding:24px;
  border:1px solid rgba(255,255,255,0.5);
}
.testi-text{ margin:0 0 14px; font-size:14px; line-height:1.7; color: var(--ink); }
.testi-text em{ font-style:normal; color:#0a8f6c; font-weight:700; }
.testi-meta{ display:flex; align-items:center; gap:10px; font-size:13px; }
.testi-avatar{
  width:32px; height:32px; border-radius:50%; display:flex; align-items:center; justify-content:center;
  font-size:13px; font-weight:700; color:#FFF;
}
.testi-avatar.av-0{ background: linear-gradient(135deg, #54a0ff, #7c5cff); }
.testi-avatar.av-1{ background: linear-gradient(135deg, #ff6b81, #ff9f43); }
.testi-avatar.av-2{ background: linear-gradient(135deg, #1dd1a1, #54a0ff); }
.testi-avatar.av-3{ background: linear-gradient(135deg, #6C1AE5, #ff6b81); }
.testi-name{ font-weight:700; color: var(--ink); }
.testi-role{ color: rgba(8,2,17,0.55); }

/* ---------- 第四幕 · 紫→黑统计彩块 ---------- */
.act-stats{
  padding: var(--section-pad) 0 120px; position:relative;
  background: var(--curtain-to-dark);
}
.act-sub{ color: rgba(255,255,255,0.65); font-size:15px; margin:-28px 0 40px; }
.stats-grid{ display:grid; grid-template-columns: repeat(4, 1fr); gap:20px; }
.stat-tile{
  border-radius:24px; padding:32px 28px; min-height:190px;
  display:flex; flex-direction:column; justify-content:flex-end; gap:6px;
  color:#FFF; overflow:hidden; position:relative;
  transition: transform 300ms var(--ease-standard), box-shadow 300ms var(--ease-standard);
}
.stat-tile:hover{ transform: translateY(-6px); }
.tile-emerald{ background: linear-gradient(135deg, #2ce2b2 0%, #0a8f6c 100%); box-shadow: 0 16px 44px rgba(29,209,161,0.28); }
.tile-deep{ background: radial-gradient(120% 100% at 30% 100%, #1dd1a1 0%, #0b2b20 55%, #04120c 100%); box-shadow: 0 16px 44px rgba(10,60,42,0.5); }
.tile-moss{ background: linear-gradient(135deg, #14543f 0%, #0a2e22 100%); box-shadow: 0 16px 44px rgba(6,30,22,0.6); }
.tile-night{ background: radial-gradient(100% 100% at 80% 0%, rgba(29,209,161,0.30), transparent 55%), #04120C; border:1px solid rgba(29,209,161,0.35); }
.st-num{ font-family: var(--font-display); font-style:italic; font-size:44px; font-weight:800; letter-spacing:-0.02em; line-height:1; }
.st-label{ font-size:13px; color: rgba(255,255,255,0.85); }

/* ---------- 第五幕 · 黑幕 CTA ---------- */
.cta{ padding: 110px 0 130px; text-align:center; background:#000; }
.cta-shell h2{ font-family:var(--font-display); font-style:italic; font-size: clamp(36px,5vw,56px); font-weight:800; letter-spacing:-0.02em; line-height:1; margin:0 0 12px; color:#FFF; }
.cta-shell p{ color:var(--color-text-secondary); margin:0 0 32px; }
.cta-actions{ display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }

/* ---------- reveal ---------- */
@media (prefers-reduced-motion: no-preference){
  .hero-title, .hero-desc, .hero-ctas{ animation: reveal 700ms var(--ease-standard) both; }
  .hero-desc{ animation-delay:120ms; }
  .hero-ctas{ animation-delay:240ms; }
  .big-card{ animation: reveal 700ms var(--ease-standard) both; }
  .big-card:nth-child(2){ animation-delay:140ms; }
}
@keyframes reveal{ from{ opacity:0; transform: translateY(24px) } to{ opacity:1; transform:translateY(0) } }

/* ---------- responsive ---------- */
@media(max-width:1024px){
  .hero-shell{ grid-template-columns:1fr; gap:40px; }
  .hp-grid{ grid-template-columns:1fr; }
  .hp-row:nth-last-child(2){ border-bottom:none; }
  .matrix-grid{ grid-template-columns:1fr; }
  .minor-row{ grid-template-columns:1fr; gap:20px; }
  .minor-card{ border-left:none; padding-left:0; border-top:1px solid rgba(255,255,255,0.14); padding-top:20px; }
  .minor-card:first-child{ border-top:none; padding-top:0; }
  .stats-grid{ grid-template-columns: repeat(2,1fr); }
}
@media(max-width:640px){
  .hero{ padding:72px 16px 64px; }
  .big-card{ min-height:340px; }
  .testi-marquee{ grid-template-columns:1fr; height:460px; }
  .stats-grid{ grid-template-columns:1fr; }
}
</style>
