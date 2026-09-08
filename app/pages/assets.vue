<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAccountStore } from '@/stores/account'
import { getAllTickers, getCurrencies } from '@/api/trading'
import { formatAmount, formatPrice, formatTime } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import AppError from '@/components/common/AppError.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppTabs from '@/components/ui/AppTabs.vue'
import WalletActionModal from '@/components/account/WalletActionModal.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import type { CurrencyInfo, MarketTicker } from '@/types/market'
import type { Deposit, Withdraw, AccountTransaction } from '@/types/wallet'

definePageMeta({ title: 'Portfolio', middleware: 'auth', requiresAuth: true })

const account = useAccountStore()
const { balances, loading, deposits, withdraws, transactions, loadingRecords } = storeToRefs(account)

const activeRecordTab = ref<'deposit' | 'withdraw' | 'transaction'>('deposit')
const recordError = ref(false)
const modalAsset = ref('USDT')
const modalMode = ref<'deposit' | 'withdraw'>('deposit')
const modalOpen = ref(false)

function openWalletModal(asset: string, mode: 'deposit' | 'withdraw') {
  modalAsset.value = asset
  modalMode.value = mode
  modalOpen.value = true
}

const tickers = ref<Map<string, MarketTicker>>(new Map())
const priceError = ref(false)

async function loadPrices() {
  priceError.value = false
  try {
    tickers.value = await getAllTickers()
  } catch {
    priceError.value = true
    tickers.value = new Map()
  }
}

function priceOf(asset: string): number | null {
  if (asset === 'USDT') return 1
  return tickers.value.get(`${asset}USDT`)?.lastPrice ?? null
}

interface AssetRow {
  asset: string
  available: number
  frozen: number
  total: number
  price: number | null
  usdValue: number | null
}

const assetRows = computed<AssetRow[]>(() =>
  balances.value.map((b) => {
    const price = priceOf(b.asset)
    return { ...b, price, usdValue: price === null ? null : b.total * price }
  }),
)

const valuedRows = computed(() => assetRows.value.filter((a): a is AssetRow & { usdValue: number } => a.usdValue !== null))
const totalUsd = computed(() => valuedRows.value.reduce((sum, a) => sum + a.usdValue, 0))
const btcPrice = computed(() => priceOf('BTC'))
const totalBtc = computed(() => (btcPrice.value && btcPrice.value > 0 ? totalUsd.value / btcPrice.value : null))

const balanceError = ref(false)

async function loadBalances() {
  balanceError.value = false
  try {
    await account.fetchBalances()
  } catch {
    balanceError.value = true
  }
}

const distribution = computed(() => {
  const total = totalUsd.value || 1
  const rows = [...valuedRows.value].sort((a, b) => b.usdValue - a.usdValue).slice(0, 4)
  return rows.map((a) => ({
    asset: a.asset,
    percent: Math.round((a.usdValue / total) * 100),
  }))
})

const leftRows = computed(() => assetRows.value.slice(0, Math.ceil(assetRows.value.length / 2)))
const rightRows = computed(() => assetRows.value.slice(Math.ceil(assetRows.value.length / 2)))

async function loadRecords() {
  recordError.value = false
  try {
    await account.fetchWalletRecords()
  } catch {
    recordError.value = true
  }
}

onMounted(() => {
  void loadBalances()
  void loadCurrencies()
  void loadPrices()
  void loadRecords()
})

const recordRows = computed<(Deposit | Withdraw | AccountTransaction)[]>(() => {
  if (activeRecordTab.value === 'deposit') return deposits.value.list
  if (activeRecordTab.value === 'withdraw') return withdraws.value.list
  return transactions.value.list
})

const { t } = useI18n()
const localePath = useLocalePath()

const recordTabs = computed(() => [
  { key: 'deposit', label: t('assets.depositRecords') },
  { key: 'withdraw', label: t('assets.withdrawRecords') },
  { key: 'transaction', label: t('assets.transactionRecords') },
])

const coinNameKey: Record<string, string> = {
  BTC: 'assets.bitcoin',
  ETH: 'assets.ethereum',
  USDT: 'assets.tether',
}

const currencies = ref<Map<string, CurrencyInfo>>(new Map())

async function loadCurrencies() {
  try {
    const list = await getCurrencies()
    currencies.value = new Map(list.map((c) => [c.id.toUpperCase(), c]))
  } catch {
    currencies.value = new Map()
  }
}

function currencyOf(asset: string): CurrencyInfo | null {
  return currencies.value.get(asset.toUpperCase()) ?? null
}

function coinName(asset: string): string {
  return currencyOf(asset)?.name ?? (coinNameKey[asset] ? t(coinNameKey[asset]) : asset)
}

function depositEnabled(asset: string): boolean {
  return currencyOf(asset)?.depositEnabled ?? true
}

function withdrawEnabled(asset: string): boolean {
  return currencyOf(asset)?.withdrawalEnabled ?? true
}
</script>

<template>
  <div class="assets-page">
    <div class="page-head">
      <h1 class="title">{{ t('assets.title') }}</h1>
      <div class="head-actions">
        <AppButton variant="primary" size="sm" @click="openWalletModal('USDT', 'deposit')">{{ t('assets.deposit') }}</AppButton>
        <AppButton variant="secondary" size="sm" @click="openWalletModal('USDT', 'withdraw')">{{ t('assets.withdraw') }}</AppButton>
      </div>
    </div>

    <div class="summary" data-testid="estimated-balance">
      <div class="balance-main">
        <div class="balance-label">{{ t('assets.estimatedBalance') }}</div>
        <div class="balance-value">
          <template v-if="!balanceError">
            <span class="amount">${{ formatPrice(totalUsd, 2) }}</span>
            <span class="unit">USD</span>
          </template>
          <span v-else class="error">{{ t('common.loadFailed') }}</span>
        </div>
        <div v-if="!balanceError && totalBtc !== null" class="balance-sub mono">≈ {{ formatAmount(totalBtc, 6) }} BTC</div>
        <div v-if="!balanceError" class="dist-bar">
          <span v-for="d in distribution" :key="d.asset" class="seg" :style="{ width: d.percent + '%' }"></span>
        </div>
        <div v-if="!balanceError" class="dist-legend">
          <span v-for="d in distribution" :key="d.asset" class="legend-item"><span class="dot"></span> {{ d.asset }} {{ d.percent }}%</span>
        </div>
      </div>
      <div v-if="balanceError" class="balance-error">
        <AppButton variant="secondary" size="sm" @click="loadBalances">{{ t('common.retry') }}</AppButton>
      </div>
    </div>

    <AppPanel flush>
      <AppError v-if="balanceError" :text="t('common.loadFailed')" @retry="loadBalances" />
      <template v-else>
      <div class="table-grid desktop-only" data-testid="asset-list">
        <template v-if="loading && balances.length === 0">
          <div class="table-col"><table class="assets-table"><tbody><tr v-for="n in 3" :key="`skl-${n}`"><td><AppSkeleton width="80px"/></td><td class="num"><AppSkeleton width="80px"/></td><td class="num"><AppSkeleton width="80px"/></td></tr></tbody></table></div>
          <div class="table-col"><table class="assets-table"><tbody><tr v-for="n in 2" :key="`skr-${n}`"><td><AppSkeleton width="80px"/></td><td class="num"><AppSkeleton width="80px"/></td><td class="num"><AppSkeleton width="80px"/></td></tr></tbody></table></div>
        </template>
        <template v-else-if="assetRows.length > 0">
          <div class="table-col">
            <table class="assets-table">
              <thead><tr><th>{{ t('assets.coin') }}</th><th class="num">{{ t('assets.total') }}</th><th class="num">{{ t('assets.available') }}</th><th class="num">{{ t('assets.inOrder') }}</th><th class="num">{{ t('assets.usdValue') }}</th><th class="action">{{ t('assets.action') }}</th></tr></thead>
              <tbody>
                <tr v-for="a in leftRows" :key="a.asset">
                  <td><div class="coin-cell"><CoinIcon :asset="a.asset" :size="18"/><span class="coin-name">{{ a.asset }}</span></div></td>
                  <td class="num mono">{{ formatAmount(a.total, a.asset === 'USDT' ? 2 : 8) }}</td>
                  <td class="num mono">{{ formatAmount(a.available, a.asset === 'USDT' ? 2 : 8) }}</td>
                  <td class="num mono">{{ formatAmount(a.frozen, a.asset === 'USDT' ? 2 : 8) }}</td>
                  <td class="num mono muted">${{ formatPrice(a.usdValue, 2) }}</td>
                  <td class="action"><button class="link" @click="openWalletModal(a.asset, 'deposit')">{{ t('assets.deposit') }}</button><button class="link" @click="openWalletModal(a.asset, 'withdraw')">{{ t('assets.withdraw') }}</button></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="table-col">
            <table class="assets-table">
              <thead><tr><th>{{ t('assets.coin') }}</th><th class="num">{{ t('assets.total') }}</th><th class="num">{{ t('assets.available') }}</th><th class="num">{{ t('assets.inOrder') }}</th><th class="num">{{ t('assets.usdValue') }}</th><th class="action">{{ t('assets.action') }}</th></tr></thead>
              <tbody>
                <tr v-for="a in rightRows" :key="a.asset">
                  <td><div class="coin-cell"><CoinIcon :asset="a.asset" :size="18"/><span class="coin-name">{{ a.asset }}</span></div></td>
                  <td class="num mono">{{ formatAmount(a.total, a.asset === 'USDT' ? 2 : 8) }}</td>
                  <td class="num mono">{{ formatAmount(a.available, a.asset === 'USDT' ? 2 : 8) }}</td>
                  <td class="num mono">{{ formatAmount(a.frozen, a.asset === 'USDT' ? 2 : 8) }}</td>
                  <td class="num mono muted">${{ formatPrice(a.usdValue, 2) }}</td>
                  <td class="action"><button class="link" @click="openWalletModal(a.asset, 'deposit')">{{ t('assets.deposit') }}</button><button class="link" @click="openWalletModal(a.asset, 'withdraw')">{{ t('assets.withdraw') }}</button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <AppEmpty v-else :text="t('common.empty')" image="/images/empty-tray.webp" />
      </div>

      <div class="mobile-list mobile-only" data-testid="asset-list-mobile">
        <template v-if="loading && balances.length === 0">
          <div v-for="n in 4" :key="`msk-${n}`" class="asset-card skeleton">
            <AppSkeleton variant="text" width="40%" />
            <AppSkeleton variant="text" width="70%" />
            <AppSkeleton variant="text" width="60%" />
          </div>
        </template>
        <div v-for="a in assetRows" v-else :key="`m-${a.asset}`" class="asset-card">
          <div class="asset-card-head">
            <div class="coin-cell">
              <CoinIcon :asset="a.asset" :size="20" />
              <span class="coin-name">{{ a.asset }}<em>{{ coinName(a.asset) }}</em></span>
            </div>
            <button class="link" @click="navigateTo(localePath(`/trade/spot/${a.asset}USDT`))">{{ t('assets.trade') }}</button>
          </div>
          <div class="asset-card-row">
            <span>{{ t('assets.total') }}</span><span class="mono">{{ formatAmount(a.total, 4) }}</span>
          </div>
          <div class="asset-card-row">
            <span>{{ t('assets.available') }}</span><span class="mono">{{ formatAmount(a.available, 4) }}</span>
          </div>
          <div class="asset-card-row">
            <span>{{ t('assets.inOrder') }}</span><span class="mono">{{ formatAmount(a.frozen, 4) }}</span>
          </div>
          <div class="asset-card-row">
            <span>{{ t('assets.usdValue') }}</span><span class="mono">${{ formatPrice(a.usdValue, 2) }}</span>
          </div>
          <div class="asset-card-actions">
            <button class="link" :disabled="!depositEnabled(a.asset)" @click="openWalletModal(a.asset, 'deposit')">{{ t('assets.deposit') }}</button>
            <button class="link" :disabled="!withdrawEnabled(a.asset)" @click="openWalletModal(a.asset, 'withdraw')">{{ t('assets.withdraw') }}</button>
          </div>
        </div>
        <AppEmpty v-if="!loading && assetRows.length === 0" :text="t('common.empty')" image="/images/empty-tray.webp" />
      </div>
      </template>
    </AppPanel>

    <AppPanel class="records-panel" flush data-testid="records-panel">
      <div class="panel-head">
        <h3>{{ t('assets.transactionRecords') }}</h3>
        <AppTabs :tabs="recordTabs" :model-value="activeRecordTab" size="sm" @update:model-value="activeRecordTab = $event as any" />
      </div>
      <div v-if="loadingRecords && recordRows.length === 0" class="record-skeleton">
        <div v-for="n in 4" :key="`rsk-${n}`" class="row"><AppSkeleton width="80px"/><AppSkeleton width="120px"/><AppSkeleton width="100px"/></div>
      </div>
      <div v-else-if="recordError" class="record-error">
        <AppEmpty :text="t('common.loadFailed')">
          <template #actions><AppButton size="sm" @click="loadRecords">{{ t('common.retry') }}</AppButton></template>
        </AppEmpty>
      </div>
      <div v-else class="table-wrap">
        <table v-if="activeRecordTab === 'deposit'" class="assets-table">
          <thead><tr><th>{{ t('assets.coin') }}</th><th class="num">{{ t('assets.amount') }}</th><th>TxID</th><th>{{ t('assets.status') }}</th><th>{{ t('assets.time') }}</th></tr></thead>
          <tbody><tr v-for="item in deposits.list" :key="item.id"><td>{{ item.currency }}</td><td class="num mono">{{ formatAmount(item.amount, 4) }}</td><td class="mono muted">{{ item.txid || '--' }}</td><td><span class="badge">{{ item.state }}</span></td><td class="mono muted">{{ formatTime(item.createdAt) }}</td></tr></tbody>
        </table>
        <table v-else-if="activeRecordTab === 'withdraw'" class="assets-table">
          <thead><tr><th>{{ t('assets.coin') }}</th><th class="num">{{ t('assets.amount') }}</th><th>{{ t('assets.address') }}</th><th>{{ t('assets.status') }}</th><th>{{ t('assets.time') }}</th></tr></thead>
          <tbody><tr v-for="item in withdraws.list" :key="item.id"><td>{{ item.currency }}</td><td class="num mono">{{ formatAmount(item.amount, 4) }}</td><td class="mono muted">{{ item.address }}</td><td><span class="badge">{{ item.state }}</span></td><td class="mono muted">{{ formatTime(item.createdAt) }}</td></tr></tbody>
        </table>
        <table v-else class="assets-table">
          <thead><tr><th>{{ t('assets.coin') }}</th><th>{{ t('assets.type') }}</th><th class="num">{{ t('assets.amount') }}</th><th>{{ t('assets.time') }}</th></tr></thead>
          <tbody><tr v-for="item in transactions.list" :key="item.id"><td>{{ item.currency }}</td><td>{{ item.kind }}</td><td class="num mono" :class="item.amount>=0?'up':'down'">{{ formatAmount(item.amount, 4) }}</td><td class="mono muted">{{ formatTime(item.createdAt) }}</td></tr></tbody>
        </table>
        <AppEmpty v-if="recordRows.length === 0" :text="t('common.empty')" image="/images/empty-clipboard.webp" />
      </div>
    </AppPanel>

    <WalletActionModal v-model="modalOpen" :mode="modalMode" :asset="modalAsset" />
  </div>
</template>

<style scoped>
.assets-page{ max-width: 1120px; margin: 0 auto; padding: 32px 24px 48px; }
.page-head{ display:flex; justify-content:space-between; align-items:center; margin:12px 0 28px; }
.page-head .title{ margin:0; font-size:28px; font-weight:700; letter-spacing:-0.02em; }
.head-actions{ display:flex; gap:8px; }
.summary{ background: var(--color-surface); border:1px solid rgba(23,212,162,0.20); border-radius:16px; padding:24px 28px; margin-bottom:24px; display:flex; justify-content:space-between; gap:24px; align-items:center; box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 12px 36px rgba(0,0,0,0.30); }
.balance-main{ flex:1; min-width:0; }
.balance-label{ font-size:12px; color:var(--color-text-secondary); margin-bottom:6px; }
.balance-value{ display:flex; align-items:baseline; gap:8px; margin-bottom:4px; }
.balance-value .amount{ font-family: var(--font-display); font-size:32px; font-weight:800; letter-spacing:-0.02em; line-height:1; color: var(--color-brand-hover); }
.balance-value .unit{ font-size:14px; color:var(--color-text-secondary); }
.balance-sub{ font-size:12px; color:var(--color-text-muted); margin-bottom:12px; }
.dist-bar{ height:4px; background: var(--color-border); border-radius:999px; overflow:hidden; display:flex; margin-bottom:8px; }
.dist-bar .seg{ height:100%; background: var(--color-text-primary); }
.dist-bar .seg:nth-child(1){ background:#fff; } .seg:nth-child(2){ background:#A1A1AA; } .seg:nth-child(3){ background:#52525B; } .seg:nth-child(4){ background:#27272A; }
.dist-legend{ display:flex; gap:12px; flex-wrap:wrap; }
.legend-item{ display:flex; gap:6px; align-items:center; font-size:12px; color:var(--color-text-secondary); }
.legend-item .dot{ width:6px; height:6px; border-radius:50%; background: currentColor; }
.balance-error{ display:flex; align-items:center; gap:8px; }
.table-wrap{ overflow-x:auto; }
.table-grid{ display:grid; grid-template-columns: 1fr 1fr; gap:1px; background: var(--color-border); border:1px solid var(--color-border); border-radius:12px; overflow:hidden; }
.table-grid .table-col{ background: var(--color-surface); }
.table-grid .assets-table{ min-width:0; }
.assets-table{ width:100%; border-collapse:collapse; font-size:13px; min-width:720px; }
.table-grid .assets-table{ min-width:0; font-size:12px; }
.table-grid .assets-table th, .table-grid .assets-table td{ padding:10px 12px; }
.assets-table th{ text-align:left; padding:12px 16px; color:var(--color-text-secondary); font-size:12px; font-weight:500; border-bottom:1px solid var(--color-border); }
.assets-table td{ padding:12px 16px; border-bottom:1px solid var(--color-border); }
.assets-table .num{ text-align:right; }
.assets-table .action{ text-align:right; }
.coin-cell{ display:flex; align-items:center; gap:8px; }
.coin-cell em{ font-style:normal; font-size:12px; color:var(--color-text-secondary); margin-left:4px; }
.link{ background:none; border:none; font-size:13px; color:var(--color-text-secondary); cursor:pointer; padding:0 6px; }
.link:disabled{ opacity:0.4; cursor:not-allowed; }
.link:hover:not(:disabled){ color:var(--color-text-primary); text-decoration:underline; }
.panel-head{ display:flex; justify-content:space-between; align-items:center; padding:16px 20px; border-bottom:1px solid var(--color-border); }
.panel-head h3{ margin:0; font-size:14px; font-weight:600; }
.record-skeleton{ padding:16px; display:flex; flex-direction:column; gap:12px; }
.record-skeleton .row{ display:flex; justify-content:space-between; }
.badge{ padding:2px 6px; border-radius:4px; font-size:11px; border:1px solid var(--color-border); background: var(--color-surface-input); }
.up{ color:var(--color-positive); } .down{ color:var(--color-negative); }
.mono{ font-family:var(--font-mono); font-variant-numeric: tabular-nums; }
.muted{ color:var(--color-text-muted); }
.mobile-only{ display:none; }
.mobile-list{ display:none; }
.asset-card{ background: var(--color-surface); border:1px solid var(--color-border); border-radius:12px; padding:16px; display:flex; flex-direction:column; gap:8px; }
.asset-card-row{ display:flex; justify-content:space-between; font-size:13px; }
.asset-card-actions{ display:flex; gap:12px; padding-top:12px; border-top:1px solid var(--color-border); margin-top:4px; }
.records-panel{ margin-top:20px; }
@media (max-width: 900px){
  .summary{ flex-direction:column; align-items:stretch; }
  .desktop-only{ display:none; }
  .mobile-only{ display:block; }
  .mobile-list{ display:flex; flex-direction:column; gap:12px; padding:16px; }
}
</style>
