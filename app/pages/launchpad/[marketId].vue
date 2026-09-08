<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  getCurveMarketDetail, getCurveQuote, createCurveOrder,
  submitCurveSignedTransaction, getCurveOrder, walletChallenge,
  getMarketCatalog,
} from '@/api/launchpad'
import type { CurveMarketDetail, CurveQuote, CurveOrder, CurveTrade } from '@/types/launchpad'
import { useSolanaWallet } from '@/composables/useSolanaWallet'
import { useToastStore } from '@/stores/toast'
import KlineChart from '@/components/trading/KlineChart.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import { formatPrice, formatCompact } from '@/utils/format'
import type { Kline, KlineInterval } from '@/types/market'
import { ArrowLeft, RefreshCw } from '@lucide/vue'

definePageMeta({ title: 'Curve Trading' })

const route = useRoute()
const marketId = computed(() => String(route.params.marketId || ''))
const { t } = useI18n()
const localePath = useLocalePath()
const toast = useToastStore()

/* ---------- 行情：详情聚合快照，10s 轮询 ---------- */
const detail = ref<CurveMarketDetail | null>(null)
const loading = ref(true)
const loadError = ref(false)
let pollTimer: ReturnType<typeof setInterval> | null = null

const PRICE_SCALE_DEFAULT = 1_000_000_000
/** curve 代币 decimals 固定 9：十进制输入 → raw 整数字符串（BigInt 无浮点误差） */
function decimalToRaw(input: string, decimals = 9): string {
  const t = input.trim()
  if (!/^\d*\.?\d*$/.test(t) || t === '') return '0'
  const [int, frac = ''] = t.split('.')
  const padded = (frac + '0'.repeat(decimals)).slice(0, decimals)
  return String(BigInt((int || '0') + padded))
}
function scale(): number {
  return detail.value?.ticker?.price_scale || detail.value?.market?.price_scale || PRICE_SCALE_DEFAULT
}
function lastPrice(): number | null {
  const last = detail.value?.ticker?.last
  if (last === undefined || last === null) return null
  return Number(last) / scale()
}
function tradable(): boolean {
  return !!detail.value?.data_freshness?.tradable && !detail.value?.market?.stale
}
function graduated(): boolean {
  const s = detail.value?.market?.state || ''
  return s === 'GraduationPending' || s === 'Migrated' || !!detail.value?.orderbook_market_id
}

/** K 线：raw → 浮点 + 空桶前向填充 + 单笔桶 open 锚定前收（契约建议） */
const interval = ref<KlineInterval>('15m')
const PERIOD_MAP: Record<KlineInterval, number> = { '1m': 1, '5m': 5, '15m': 15, '1H': 60, '4H': 240, '1D': 1440 }
const klines = ref<Kline[]>([])
const klineVersion = ref(0)

function buildKlines(): Kline[] {
  const raw = detail.value?.k_line
  if (!raw || raw.length === 0) return []
  const sc = scale()
  const out: Kline[] = []
  let prevClose: number | null = null
  const stepSec = (PERIOD_MAP[interval.value] || 15) * 60
  for (const row of raw) {
    const [ts, o, h, l, c, v] = row
    const close = Number(c) / sc
    let open = Number(o) / sc
    // 单笔成交桶：open 锚定上一根收，避免细横线
    if (open === close && prevClose !== null) open = prevClose
    const high = Math.max(Number(h) / sc, open, close)
    const low = Math.min(Number(l) / sc, open, close)
    out.push({ time: Number(ts), open, high, low, close, volume: Number(v) })
    prevClose = close
    void stepSec
  }
  return out
}

function rebuild() {
  klines.value = buildKlines()
  klineVersion.value++
}

async function loadDetail() {
  try {
    detail.value = await getCurveMarketDetail(marketId.value, { period: PERIOD_MAP[interval.value] || 15, trades_limit: 30 })
    loadError.value = false
    rebuild()
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function onIntervalChange(v: KlineInterval) {
  interval.value = v
  void loadDetail()
}

/* ---------- 最近成交 ---------- */
const trades = computed<CurveTrade[]>(() => detail.value?.trades ?? [])
function tradePrice(tr: CurveTrade): string {
  return formatPrice(Number(tr.price_raw) / (tr.price_scale || scale()), 6)
}
function tradeAmount(tr: CurveTrade): string {
  return formatCompact(Number(tr.token_amount_raw) / 1e9)
}

/* ---------- 钱包 ---------- */
const wallet = useSolanaWallet()
const walletBusy = ref(false)
const walletBound = ref(false)

async function connectWallet() {
  walletBusy.value = true
  try {
    await wallet.connect()
  } catch {
    toast.push(t('launchpad.err.walletConnect'), 'error')
  } finally {
    walletBusy.value = false
  }
}

/** 钱包绑定（一次性）：challenge → signMessage(原文) → 提交验证 */
async function bindWallet() {
  if (!wallet.address.value) return
  walletBusy.value = true
  try {
    const ch = await walletChallenge({ wallet: wallet.address.value })
    if (!ch.challenge) { walletBound.value = true; return }
    const signature = await wallet.signMessage(ch.challenge)
    const res = await walletChallenge({
      wallet: wallet.address.value,
      challenge: ch.challenge,
      signature,
    })
    if (res.verified) {
      walletBound.value = true
      toast.push(t('launchpad.walletBound'), 'success')
    } else {
      toast.push(t('launchpad.err.walletBind'), 'error')
    }
  } catch {
    toast.push(t('launchpad.err.walletBind'), 'error')
  } finally {
    walletBusy.value = false
  }
}

/* ---------- 交易表单 ---------- */
const side = ref<'buy' | 'sell'>('buy')
const amount = ref('')
const slippage = ref(200)
const SLIPPAGES = [50, 100, 200, 500]
const amountError = ref('')

const quote = ref<CurveQuote | null>(null)
const quoteLoading = ref(false)
let quoteTimer: ReturnType<typeof setTimeout> | null = null
onBeforeUnmount(() => { if (quoteTimer) clearTimeout(quoteTimer) })

const isBuy = computed(() => side.value === 'buy')
const amountLabel = computed(() => (isBuy.value ? t('launchpad.payIn') + ' SOL' : t('launchpad.sellIn') + ` ${detail.value?.market?.token_id?.toUpperCase() || 'TOKEN'}`))

function requestQuote() {
  if (quoteTimer) clearTimeout(quoteTimer)
  const amt = amount.value.trim()
  if (!amt || !/^\d*\.?\d+$/.test(amt) || Number(amt) <= 0) { quote.value = null; return }
  quoteTimer = setTimeout(async () => {
    if (!wallet.address.value || !tradable()) return
    quoteLoading.value = true
    try {
      // buy：SOL→lamports；sell：token→raw（按 1e6 近似展示精度，链上以 decimals 为准）
      quote.value = await getCurveQuote(marketId.value, side.value, decimalToRaw(amt), slippage.value)
    } catch {
      quote.value = null
    } finally {
      quoteLoading.value = false
    }
  }, 450)
}
watch([amount, side, slippage], requestQuote)

function expectedOutText(): string {
  if (!quote.value) return '--'
  const raw = Number(quote.value.expected_out_raw)
  if (isBuy.value) return formatPrice(raw / 1e9, 4)
  return formatPrice(raw / 1e9, 6) + ' SOL'
}
function priceImpactText(): string {
  if (!quote.value) return '--'
  const bps = quote.value.price_impact_bps
  return bps >= 0 ? `${(bps / 100).toFixed(2)}%` : `${(bps / 100).toFixed(2)}%`
}

/* ---------- 下单生命周期 ---------- */
type Phase = 'idle' | 'creating' | 'signing' | 'submitting' | 'polling' | 'finalized' | 'failed' | 'manual'
const phase = ref<Phase>('idle')
const activeOrder = ref<CurveOrder | null>(null)
const orderError = ref('')
let orderPollTimer: ReturnType<typeof setTimeout> | null = null
let countdownTimer: ReturnType<typeof setInterval> | null = null
const countdown = ref(0)

function stopTimers() {
  if (orderPollTimer) { clearTimeout(orderPollTimer); orderPollTimer = null }
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null }
}

function startCountdown(deadline: number) {
  countdownTimer = setInterval(() => {
    countdown.value = Math.max(0, deadline - Math.floor(Date.now() / 1000))
  }, 1000)
}

async function submitTrade() {
  orderError.value = ''
  if (!wallet.address.value) { await connectWallet(); return }
  const amt = amount.value.trim()
  if (!amt || Number(amt) <= 0) { amountError.value = t('launchpad.err.amount'); return }
  if (!tradable()) { orderError.value = t('launchpad.err.notTradable'); return }

  const amountRaw = decimalToRaw(amt)

  phase.value = 'creating'
  try {
    // 确保钱包已绑定：直接下单，not_bound 时走绑定后重试一次
    let order: CurveOrder
    try {
      order = await createCurveOrder({
        market_id: marketId.value,
        side: side.value,
        amount_raw: amountRaw,
        slippage_bps: slippage.value,
        user_wallet: wallet.address.value,
        idempotency_key: `curve-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
      })
    } catch (err) {
      const codes = (err as { codes?: readonly string[] })?.codes ?? []
      if (codes.includes('curve_trade.wallet.not_bound')) {
        await bindWallet()
        order = await createCurveOrder({
          market_id: marketId.value,
          side: side.value,
          amount_raw: amountRaw,
          slippage_bps: slippage.value,
          user_wallet: wallet.address.value,
          idempotency_key: `curve-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        })
      } else throw err
    }

    activeOrder.value = order
    const txBase64 = order.transaction?.transaction
    if (!txBase64) { phase.value = 'failed'; orderError.value = t('launchpad.err.noTx'); return }

    // 防盲签/过期签：订单过期则不再唤起钱包，钱包掉线也直接回 idle
    if (order.deadline !== null && order.deadline <= Math.floor(Date.now() / 1000)) {
      phase.value = 'failed'
      orderError.value = t('launchpad.err.orderExpired')
      stopTimers()
      return
    }
    if (!wallet.address.value) {
      phase.value = 'idle'
      stopTimers()
      return
    }

    // 补签（VersionedTransaction，保留 wire 字节）
    phase.value = 'signing'
    countdown.value = order.deadline ? Math.max(0, order.deadline - Math.floor(Date.now() / 1000)) : 60
    startCountdown(order.deadline ?? 0)
    let signed: string
    try {
      signed = await wallet.signTransactionBase64(txBase64)
    } catch (err) {
      stopTimers()
      if ((err as Error)?.message === 'SOLANA_TX_MALFORMED') {
        phase.value = 'failed'
        orderError.value = t('launchpad.err.malformedTx')
        return
      }
      phase.value = 'idle'
      toast.push(t('launchpad.err.signCancelled'), 'info')
      return
    }

    phase.value = 'submitting'
    await submitCurveSignedTransaction(order.uuid, signed)

    // 轮询至终态
    phase.value = 'polling'
    orderPollTimer = setTimeout(async function poll() {
      try {
        const o = await getCurveOrder(order.uuid)
        activeOrder.value = o
        if (o.state === 'finalized') { phase.value = 'finalized'; stopTimers(); toast.push(t('launchpad.orderFinalized'), 'success'); void loadDetail(); return }
        if (o.state === 'failed') { phase.value = 'failed'; orderError.value = t('launchpad.err.orderFailed'); stopTimers(); return }
        if (o.state === 'manual_review') { phase.value = 'manual'; stopTimers(); return }
        orderPollTimer = setTimeout(poll, 2000)
      } catch {
        orderPollTimer = setTimeout(poll, 3000)
      }
    }, 1500)
  } catch (err) {
    phase.value = 'failed'
    const codes = (err as { codes?: readonly string[] })?.codes ?? []
    const first = codes[0] ?? ''
    orderError.value = first.startsWith('curve_trade.')
      ? t('launchpad.err.curveTrade') + first
      : t('common.loadFailed')
  }
}

/* ---------- 毕业导流：catalog 校验后允许跳转现货 ---------- */
const communitySpotMarketId = ref<string | null>(null)
async function checkGraduatedSpot() {
  if (!graduated()) return
  try {
    const catalog = await getMarketCatalog()
    const ob = detail.value?.orderbook_market_id || detail.value?.market?.orderbook_market_id
    if (ob && catalog.community_market_ids.includes(ob)) communitySpotMarketId.value = ob
  } catch { /* 目录不可用时保持锁定 */ }
}
watch(detail, () => { void checkGraduatedSpot() })

/* ---------- 生命周期 ---------- */
onMounted(() => {
  wallet.detect()
  void loadDetail()
  pollTimer = setInterval(() => { void loadDetail() }, 10_000)
})
onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
  stopTimers()
})

const fmtAvail = (v: number | null) => (v === null ? '--' : formatPrice(v, priceDigits(v)))
function priceDigits(v: number | null): number {
  if (v === null) return 2
  return v >= 1000 ? 2 : v >= 1 ? 4 : v >= 0.01 ? 6 : 8
}
</script>

<template>
  <div class="curve-page">
    <div class="page-head">
      <NuxtLink :to="localePath('/launchpad')" class="back">
        <ArrowLeft :size="14" /> {{ t('launchpad.backToMarkets') }}
      </NuxtLink>
    </div>

    <div v-if="loading && !detail" class="loading">{{ t('common.loading') }}</div>
    <div v-else-if="loadError && !detail" class="loading">{{ t('common.loadFailed') }}</div>

    <template v-else>
      <!-- 价格头 -->
      <div class="price-head">
        <div class="ph-left">
          <h1 class="ph-title">{{ detail?.market?.symbol || marketId }}</h1>
          <span class="mono ph-id">{{ marketId }}</span>
          <span class="badge" :class="tradable() ? 'badge-live' : 'badge-stale'">
            {{ graduated() ? t('launchpad.graduated') : tradable() ? t('launchpad.trading') : t('launchpad.stale') }}
          </span>
        </div>
        <div class="ph-price mono">{{ fmtAvail(lastPrice()) }} SOL</div>
      </div>

      <!-- 毕业态提示 -->
      <div v-if="graduated()" class="grad-notice">
        <p>{{ t('launchpad.graduatedNotice') }}</p>
        <AppButton
          v-if="communitySpotMarketId"
          variant="primary"
          size="sm"
          @click="navigateTo(localePath(`/trade/spot/${communitySpotMarketId.toUpperCase()}`))"
        >
          {{ t('launchpad.goSpot') }}
        </AppButton>
        <span v-else class="grad-wait">{{ t('launchpad.waitingMigration') }}</span>
      </div>

      <div class="curve-grid">
        <!-- 左：K 线 + 成交 -->
        <div class="left-col">
          <AppPanel flush>
            <div class="chart-head">
              <span class="mono chart-price">{{ fmtAvail(lastPrice()) }} SOL</span>
              <button class="refresh" :title="t('common.retry')" @click="loadDetail"><RefreshCw :size="13" /></button>
            </div>
            <KlineChart
              :klines="klines"
              :loading="loading"
              :interval="interval"
              :data-version="klineVersion"
              @interval-change="onIntervalChange"
            />
          </AppPanel>

          <AppPanel :title="t('launchpad.recentTrades')" flush class="trades-panel">
            <div class="trades-list">
              <div v-for="(tr, i) in trades" :key="tr.signature + i" class="trade-row" :class="tr.side">
                <span class="mono">{{ tradePrice(tr) }}</span>
                <span class="mono">{{ tradeAmount(tr) }}</span>
                <span class="mono time">{{ new Date(tr.t * 1000).toLocaleTimeString() }}</span>
              </div>
              <p v-if="trades.length === 0" class="no-trades">{{ t('launchpad.noTrades') }}</p>
            </div>
          </AppPanel>
        </div>

        <!-- 右：交易面板 -->
        <AppPanel flush class="trade-panel">
          <div class="side-switch">
            <button type="button" :class="{ active: isBuy }" @click="side = 'buy'">{{ t('trading.buy') }}</button>
            <button type="button" :class="{ active: !isBuy }" @click="side = 'sell'">{{ t('trading.sell') }}</button>
          </div>

          <!-- 钱包状态 -->
          <div class="wallet-box">
            <template v-if="!wallet.walletAvailable">
              <p class="hint">{{ t('launchpad.needWallet') }}</p>
            </template>
            <template v-else-if="!wallet.connected.value">
              <AppButton variant="primary" size="sm" block :loading="walletBusy" @click="connectWallet">
                {{ t('launchpad.connectWallet') }}
              </AppButton>
            </template>
            <template v-else>
              <div class="wallet-row">
                <span class="mono addr">{{ wallet.address.value?.slice(0, 6) }}…{{ wallet.address.value?.slice(-4) }}</span>
                <span class="badge" :class="walletBound ? 'badge-live' : 'badge-stale'">
                  {{ walletBound ? t('launchpad.walletBound') : t('launchpad.walletUnbound') }}
                </span>
              </div>
              <AppButton v-if="!walletBound" variant="secondary" size="sm" block :loading="walletBusy" @click="bindWallet">
                {{ t('launchpad.bindWallet') }}
              </AppButton>
            </template>
          </div>

          <!-- 表单 -->
          <div class="form">
            <AppInput
              v-model="amount"
              :label="amountLabel"
              type="number"
              numeric
              placeholder="0.0"
            />
            <div class="slippage-row">
              <span class="sl-label">{{ t('launchpad.slippage') }}</span>
              <button
                v-for="s in SLIPPAGES"
                :key="s"
                type="button"
                class="sl-btn"
                :class="{ active: slippage === s }"
                @click="slippage = s"
              >{{ s / 100 }}%</button>
            </div>

            <div class="quote-box">
              <div class="q-row"><span>{{ t('launchpad.expectedOut') }}</span><span class="mono">{{ expectedOutText() }}</span></div>
              <div class="q-row"><span>{{ t('launchpad.priceImpact') }}</span><span class="mono">{{ priceImpactText() }}</span></div>
              <div class="q-row"><span>{{ t('launchpad.spotPrice') }}</span><span class="mono">{{ quote ? formatPrice(Number(quote.spot_price_raw) / (quote.price_scale || scale()), 8) : '--' }} SOL</span></div>
            </div>

            <AppButton
              variant="primary"
              size="md"
              block
              :disabled="!tradable() || phase !== 'idle' || !wallet.connected.value"
              :loading="phase === 'creating' || phase === 'submitting'"
              @click="submitTrade"
            >
              {{ phase === 'idle' ? (isBuy ? t('launchpad.buyAction') : t('launchpad.sellAction')) : t('launchpad.processing') }}
            </AppButton>
            <p v-if="!tradable()" class="form-warn">{{ t('launchpad.err.notTradable') }}</p>
            <p v-if="amountError" class="form-warn">{{ amountError }}</p>
            <p v-if="orderError" class="form-warn">{{ orderError }}</p>
          </div>

          <!-- 订单生命周期 -->
          <div v-if="phase !== 'idle'" class="lifecycle">
            <div class="lc-step done">{{ t('launchpad.lcCreated') }}</div>
            <div class="lc-step" :class="{ done: ['signing', 'submitting', 'polling', 'finalized'].includes(phase), active: phase === 'signing' }">
              {{ t('launchpad.lcSign') }}
              <span v-if="phase === 'signing'" class="mono countdown">{{ countdown }}s</span>
            </div>
            <div class="lc-step" :class="{ done: ['polling', 'finalized'].includes(phase), active: phase === 'submitting' || phase === 'polling' }">
              {{ t('launchpad.lcSubmit') }}
            </div>
            <div class="lc-step" :class="{ done: phase === 'finalized', fail: phase === 'failed', warn: phase === 'manual' }">
              {{ phase === 'finalized' ? t('launchpad.lcFinalized') : phase === 'failed' ? t('launchpad.lcFailed') : phase === 'manual' ? t('launchpad.lcManual') : t('launchpad.lcPending') }}
            </div>
            <p v-if="phase === 'manual'" class="manual-hint">{{ t('launchpad.manualHint') }}</p>
          </div>
        </AppPanel>
      </div>
    </template>
  </div>
</template>

<style scoped>
.curve-page{ max-width:1280px; margin:0 auto; padding:32px 24px 64px; }
.page-head{ margin-bottom:16px; }
.back{ display:inline-flex; align-items:center; gap:6px; color:var(--color-text-secondary); font-size:13px; text-decoration:none; }
.back:hover{ color:var(--color-text-primary); }
.loading{ padding:80px; text-align:center; color:var(--color-text-secondary); }

.price-head{ display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; }
.ph-left{ display:flex; align-items:center; gap:12px; }
.ph-title{ font-family:var(--font-display); font-size:30px; font-weight:800; letter-spacing:-0.02em; margin:0; color:#FFF; }
.ph-id{ font-size:12px; color:var(--color-text-muted); }
.ph-price{ font-size:26px; font-weight:700; color:#FFF; }

.badge{ padding:3px 10px; border-radius:999px; font-size:11px; font-weight:600; white-space:nowrap; }
.badge-live{ color:var(--color-positive); background:var(--color-positive-soft); }
.badge-stale{ color:var(--color-text-muted); background:var(--color-surface-input); }
.badge-grad{ color:#E8B64C; background:rgba(232,182,76,0.13); }

.grad-notice{ background:rgba(232,182,76,0.08); border:1px solid rgba(232,182,76,0.3); border-radius:12px; padding:14px 18px; margin-bottom:20px; display:flex; align-items:center; gap:16px; }
.grad-notice p{ margin:0; font-size:13px; color:#E8B64C; flex:1; }
.grad-wait{ font-size:12px; color:var(--color-text-muted); }

.curve-grid{ display:grid; grid-template-columns: 1.6fr 0.9fr; gap:24px; align-items:start; }
.left-col{ display:flex; flex-direction:column; gap:20px; }
.chart-head{ display:flex; justify-content:space-between; align-items:center; padding:14px 18px; border-bottom:1px solid var(--color-border); }
.chart-price{ font-size:20px; font-weight:700; color:#FFF; }
.refresh{ appearance:none; border:1px solid var(--color-border); background:transparent; color:var(--color-text-secondary); border-radius:8px; width:28px; height:28px; display:flex; align-items:center; justify-content:center; cursor:pointer; }

.trades-list{ max-height:280px; overflow:auto; }
.trade-row{ display:grid; grid-template-columns:1fr 1fr 80px; gap:8px; padding:8px 16px; font-size:12px; border-bottom:1px solid rgba(255,255,255,0.04); }
.trade-row.buy .mono:first-child{ color:var(--color-positive); }
.trade-row.sell .mono:first-child{ color:var(--color-negative); }
.trade-row .time{ text-align:right; color:var(--color-text-muted); }
.no-trades{ padding:24px; text-align:center; color:var(--color-text-muted); font-size:12px; }

/* 交易面板 */
.trade-panel{ padding:20px; }
.side-switch{ display:grid; grid-template-columns:1fr 1fr; gap:6px; background:var(--color-surface-input); border-radius:12px; padding:4px; margin-bottom:16px; }
.side-switch button{
  appearance:none; border:none; border-radius:9px; padding:9px 0; font-size:13px; font-weight:700;
  background:transparent; color:var(--color-text-secondary); cursor:pointer; transition:all var(--motion-fast) var(--ease-standard);
}
.side-switch button.active{ background:var(--color-surface-raised); color:#FFF; box-shadow:0 2px 8px rgba(0,0,0,0.3); }

.wallet-box{ margin-bottom:16px; display:flex; flex-direction:column; gap:8px; }
.wallet-box .hint{ margin:0; font-size:12px; color:var(--color-text-muted); }
.wallet-row{ display:flex; justify-content:space-between; align-items:center; }
.addr{ font-size:12px; color:var(--color-text-primary); }

.form{ display:flex; flex-direction:column; gap:14px; }
.slippage-row{ display:flex; align-items:center; gap:6px; }
.sl-label{ font-size:11px; color:var(--color-text-muted); margin-right:auto; }
.sl-btn{
  appearance:none; border:1px solid var(--color-border); background:transparent; color:var(--color-text-secondary);
  font-size:11px; padding:4px 10px; border-radius:8px; cursor:pointer;
}
.sl-btn.active{ border-color:var(--color-brand); color:var(--color-brand); }

.quote-box{ background:var(--color-surface-input); border-radius:12px; padding:12px 14px; display:flex; flex-direction:column; gap:8px; }
.q-row{ display:flex; justify-content:space-between; font-size:12px; color:var(--color-text-secondary); }
.q-row .mono{ color:var(--color-text-primary); }
.form-warn{ margin:0; font-size:12px; color:var(--color-negative); }

.lifecycle{ margin-top:18px; display:flex; flex-direction:column; gap:8px; }
.lc-step{ font-size:12px; color:var(--color-text-muted); padding:8px 12px; border-radius:8px; border:1px solid var(--color-border); display:flex; justify-content:space-between; }
.lc-step.done{ color:var(--color-positive); border-color:rgba(23,212,162,0.3); }
.lc-step.active{ color:#FFF; border-color:var(--color-brand); }
.lc-step.fail{ color:var(--color-negative); border-color:rgba(240,82,95,0.4); }
.lc-step.warn{ color:#E8B64C; border-color:rgba(232,182,76,0.4); }
.countdown{ color:#E8B64C; }
.manual-hint{ margin:4px 0 0; font-size:11px; color:#E8B64C; line-height:1.6; }

@media(max-width:1024px){ .curve-grid{ grid-template-columns:1fr; } }
</style>
