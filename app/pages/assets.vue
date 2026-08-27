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
import PriceDisplay from '@/components/trading/PriceDisplay.vue'
import WalletActionModal from '@/components/account/WalletActionModal.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import { Wallet } from '@lucide/vue'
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
const hasUnvalued = computed(() => assetRows.value.some((a) => a.usdValue === null))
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

const DIST_COLORS = [
  'var(--color-brand)',
  'var(--color-positive)',
  'var(--color-warning)',
  'var(--color-info)',
  'var(--color-negative)',
  'var(--color-border-strong)',
]

const distribution = computed(() => {
  const total = totalUsd.value || 1
  const rows = [...valuedRows.value].sort((a, b) => b.usdValue - a.usdValue)
  const result = rows.map((a, i) => ({
    asset: a.asset,
    percent: Math.round((a.usdValue / total) * 100),
    color: DIST_COLORS[i % DIST_COLORS.length],
  }))
  if (hasUnvalued.value) {
    result.push({ asset: '—', percent: 0, color: 'var(--color-text-muted)' })
  }
  return result
})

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

/* ---------- 币种元数据（GET /public/currencies）：名称与充提开关 ---------- */
const currencies = ref<Map<string, CurrencyInfo>>(new Map())

async function loadCurrencies() {
  try {
    const list = await getCurrencies()
    currencies.value = new Map(list.map((c) => [c.id.toUpperCase(), c]))
  } catch {
    // 元数据失败不阻塞页面：退回 i18n 名称、充提按钮保持可用（由后端接口兜底报错）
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
    <div class="summary-grid">
      <AppPanel class="summary-card balance" data-testid="estimated-balance">
        <span class="summary-label">{{ t('assets.estimatedBalance') }}</span>
        <div class="balance-value">
          <template v-if="!balanceError">
            <PriceDisplay :value="totalUsd" :digits="2" size="lg" />
            <span class="balance-unit">USD</span>
          </template>
          <span v-else class="balance-error">{{ t('common.loadFailed') }}</span>
        </div>
        <div v-if="!balanceError && totalBtc !== null" class="balance-btc font-num">≈ {{ formatAmount(totalBtc, 8) }} BTC</div>
        <p v-if="!balanceError && hasUnvalued" class="valuation-hint">{{ t('assets.valuationHint') }}</p>
        <div v-if="balanceError" class="balance-actions">
          <AppButton variant="secondary" size="sm" @click="loadBalances">{{ t('common.retry') }}</AppButton>
        </div>
      </AppPanel>

      <AppPanel class="summary-card distribution">
        <span class="summary-label">{{ t('assets.assetDistribution') }}</span>
        <div class="distribution-list">
          <div v-for="item in distribution" :key="item.asset" class="dist-item">
            <div class="dist-info">
              <span class="dist-dot" :style="{ background: item.color }"></span>
              <span class="dist-asset">{{ item.asset }}</span>
              <span class="dist-pct font-num">{{ item.percent }}%</span>
            </div>
            <div class="dist-bar">
              <div class="dist-fill" :style="{ width: `${item.percent}%`, background: item.color }"></div>
            </div>
          </div>
        </div>
      </AppPanel>

      <AppPanel class="summary-card actions">
        <span class="summary-label">{{ t('assets.quickActions') }}</span>
        <div class="action-btns">
          <AppButton
            variant="primary"
            block
            :disabled="!depositEnabled('USDT')"
            :title="depositEnabled('USDT') ? undefined : t('assets.depositDisabled')"
            @click="openWalletModal('USDT', 'deposit')"
          >
            {{ t('assets.deposit') }}
          </AppButton>
          <AppButton
            variant="secondary"
            block
            :disabled="!withdrawEnabled('USDT')"
            :title="withdrawEnabled('USDT') ? undefined : t('assets.withdrawDisabled')"
            @click="openWalletModal('USDT', 'withdraw')"
          >
            {{ t('assets.withdraw') }}
          </AppButton>
        </div>
      </AppPanel>
    </div>

    <AppPanel :title="t('assets.title')" flush>
      <AppError v-if="balanceError" :text="t('common.loadFailed')" @retry="loadBalances" />
      <template v-else>
      <div class="table-wrap desktop-only" data-testid="asset-list">
        <table v-if="loading && balances.length === 0" class="assets-table">
          <tbody>
            <tr v-for="n in 5" :key="`sk-${n}`">
              <td><AppSkeleton variant="text" width="80px" /></td>
              <td class="num"><AppSkeleton variant="text" width="100px" /></td>
              <td class="num"><AppSkeleton variant="text" width="100px" /></td>
              <td class="num"><AppSkeleton variant="text" width="100px" /></td>
              <td class="num"><AppSkeleton variant="text" width="90px" /></td>
              <td class="action"><AppSkeleton variant="text" width="56px" /></td>
            </tr>
          </tbody>
        </table>
        <table v-else-if="assetRows.length > 0" class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th class="num">{{ t('assets.total') }}</th>
              <th class="num">{{ t('assets.available') }}</th>
              <th class="num">{{ t('assets.inOrder') }}</th>
              <th class="num">{{ t('assets.usdValue') }}</th>
              <th class="action">{{ t('assets.action') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in assetRows" :key="a.asset">
              <td>
                <div class="coin-cell">
                  <CoinIcon :asset="a.asset" :size="22" />
                  <span class="coin-symbol font-num">{{ a.asset }}</span>
                  <span class="coin-name">{{ coinName(a.asset) }}</span>
                </div>
              </td>
              <td class="num font-num">{{ formatAmount(a.total, a.asset === 'USDT' ? 2 : 8) }}</td>
              <td class="num font-num">{{ formatAmount(a.available, a.asset === 'USDT' ? 2 : 8) }}</td>
              <td class="num font-num">{{ formatAmount(a.frozen, a.asset === 'USDT' ? 2 : 8) }}</td>
              <td class="num font-num">{{ formatPrice(a.usdValue, 2) }}</td>
              <td class="action">
                <div class="row-actions">
                  <AppButton
                    variant="ghost"
                    size="sm"
                    :disabled="!depositEnabled(a.asset)"
                    :title="depositEnabled(a.asset) ? undefined : t('assets.depositDisabled')"
                    @click="openWalletModal(a.asset, 'deposit')"
                  >
                    {{ t('assets.deposit') }}
                  </AppButton>
                  <AppButton
                    variant="ghost"
                    size="sm"
                    :disabled="!withdrawEnabled(a.asset)"
                    :title="withdrawEnabled(a.asset) ? undefined : t('assets.withdrawDisabled')"
                    @click="openWalletModal(a.asset, 'withdraw')"
                  >
                    {{ t('assets.withdraw') }}
                  </AppButton>
                  <AppButton
                    variant="ghost"
                    size="sm"
                    @click="navigateTo(localePath(`/trade/spot/${a.asset}USDT`))"
                  >
                    {{ t('assets.trade') }}
                  </AppButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <AppEmpty v-else :text="t('common.empty')" :icon="Wallet" />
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
              <span class="coin-symbol font-num">{{ a.asset }}</span>
              <span class="coin-name">{{ coinName(a.asset) }}</span>
            </div>
            <AppButton variant="ghost" size="sm" @click="navigateTo(localePath(`/trade/spot/${a.asset}USDT`))">
              {{ t('assets.trade') }}
            </AppButton>
          </div>
          <div class="asset-card-row">
            <span class="card-label">{{ t('assets.total') }}</span>
            <span class="card-value font-num">{{ formatAmount(a.total, a.asset === 'USDT' ? 2 : 8) }}</span>
          </div>
          <div class="asset-card-row">
            <span class="card-label">{{ t('assets.available') }}</span>
            <span class="card-value font-num">{{ formatAmount(a.available, a.asset === 'USDT' ? 2 : 8) }}</span>
          </div>
          <div class="asset-card-row">
            <span class="card-label">{{ t('assets.inOrder') }}</span>
            <span class="card-value font-num">{{ formatAmount(a.frozen, a.asset === 'USDT' ? 2 : 8) }}</span>
          </div>
          <div class="asset-card-row">
            <span class="card-label">{{ t('assets.usdValue') }}</span>
            <span class="card-value font-num">{{ formatPrice(a.usdValue, 2) }}</span>
          </div>
          <div class="asset-card-actions">
            <AppButton
              variant="secondary"
              size="sm"
              :disabled="!depositEnabled(a.asset)"
              @click="openWalletModal(a.asset, 'deposit')"
            >
              {{ t('assets.deposit') }}
            </AppButton>
            <AppButton
              variant="secondary"
              size="sm"
              :disabled="!withdrawEnabled(a.asset)"
              @click="openWalletModal(a.asset, 'withdraw')"
            >
              {{ t('assets.withdraw') }}
            </AppButton>
          </div>
        </div>
        <AppEmpty v-if="!loading && assetRows.length === 0" :text="t('common.empty')" :icon="Wallet" />
      </div>
      </template>
    </AppPanel>

    <AppPanel class="records-panel" flush data-testid="records-panel">
      <div class="panel-toolbar">
        <h2 class="panel-title">{{ t('assets.records') }}</h2>
        <AppTabs :tabs="recordTabs" :model-value="activeRecordTab" size="sm" @update:model-value="activeRecordTab = $event as 'deposit' | 'withdraw' | 'transaction'" />
      </div>

      <div v-if="loadingRecords && recordRows.length === 0" class="record-skeleton">
        <div v-for="n in 4" :key="`rsk-${n}`" class="record-skeleton-row">
          <AppSkeleton variant="text" width="80px" />
          <AppSkeleton variant="text" width="120px" />
          <AppSkeleton variant="text" width="100px" />
          <AppSkeleton variant="text" width="90px" />
        </div>
      </div>
      <div v-else-if="recordError" class="record-error">
        <AppEmpty :text="t('common.loadFailed')">
          <template #actions>
            <AppButton variant="secondary" size="sm" @click="loadRecords">{{ t('common.retry') }}</AppButton>
          </template>
        </AppEmpty>
      </div>
      <div v-else class="table-wrap">
        <table v-if="activeRecordTab === 'deposit'" class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th class="num">{{ t('assets.amount') }}</th>
              <th>TxID</th>
              <th>{{ t('assets.status') }}</th>
              <th>{{ t('assets.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in deposits.list" :key="item.id">
              <td>{{ item.currency }}</td>
              <td class="num font-num">{{ formatAmount(item.amount, 8) }}</td>
              <td class="mono font-num">{{ item.txid || '--' }}</td>
              <td>{{ item.state }}</td>
              <td class="time font-num">{{ formatTime(item.createdAt) }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else-if="activeRecordTab === 'withdraw'" class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th class="num">{{ t('assets.amount') }}</th>
              <th>{{ t('assets.withdrawAddress') }}</th>
              <th>{{ t('assets.status') }}</th>
              <th>{{ t('assets.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in withdraws.list" :key="item.id">
              <td>{{ item.currency }}</td>
              <td class="num font-num">{{ formatAmount(item.amount, 8) }}</td>
              <td class="mono font-num">{{ item.address }}</td>
              <td>{{ item.state }}</td>
              <td class="time font-num">{{ formatTime(item.createdAt) }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th>{{ t('assets.type') }}</th>
              <th class="num">{{ t('assets.amount') }}</th>
              <th>{{ t('assets.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in transactions.list" :key="item.id">
              <td>{{ item.currency }}</td>
              <td>{{ item.kind }}</td>
              <td class="num font-num" :class="item.amount >= 0 ? 'up' : 'down'">{{ formatAmount(item.amount, 8) }}</td>
              <td class="time font-num">{{ formatTime(item.createdAt) }}</td>
            </tr>
          </tbody>
        </table>

        <AppEmpty v-if="recordRows.length === 0" :text="t('common.empty')" :icon="Wallet" />
      </div>
    </AppPanel>

    <WalletActionModal v-model="modalOpen" :mode="modalMode" :asset="modalAsset" />
  </div>
</template>

<style scoped>
.row-actions {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.assets-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-12);
}

.summary-grid {
  display: grid;
  grid-template-columns: 1.3fr 1fr 0.7fr;
  gap: var(--space-5);
  margin-bottom: var(--space-6);
}

.summary-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.summary-card :deep(.panel-body) {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.summary-label {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-weight: 600;
}

.balance-value {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
}

.balance-unit {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  font-weight: 600;
}

.balance-error {
  font-size: var(--text-body);
  color: var(--color-text-secondary);
}

.balance-actions {
  margin-top: auto;
}

.balance-btc {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.valuation-hint {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  line-height: var(--leading-normal);
}

.distribution-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.dist-info {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
}

.dist-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.dist-asset {
  color: var(--color-text-primary);
  font-weight: 600;
}

.dist-pct {
  margin-left: auto;
  color: var(--color-text-secondary);
}

.dist-bar {
  height: 6px;
  background: var(--color-surface-input);
  border-radius: 3px;
  overflow: hidden;
}

.dist-fill {
  height: 100%;
  border-radius: 3px;
}

.action-btns {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: auto;
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  flex-wrap: wrap;
}

.panel-title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.table-wrap {
  overflow-x: auto;
}

.assets-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
  min-width: 720px;
}

.assets-table th {
  text-align: left;
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-bottom: 1px solid var(--color-border);
}

.assets-table td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.assets-table tbody tr:hover {
  background: var(--color-surface-hover);
}

.assets-table .num { text-align: right; }
.assets-table .action { text-align: right; }

.coin-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.coin-symbol {
  color: var(--color-text-primary);
  font-weight: 700;
}

.coin-name {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
}

.time {
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
}

.up { color: var(--color-positive); }
.down { color: var(--color-negative); }

.records-panel {
  margin-top: var(--space-6);
}

.record-skeleton {
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.record-skeleton-row {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
}

.record-error {
  padding: var(--space-4);
}

.mobile-list {
  display: none;
  padding: var(--space-3);
  flex-direction: column;
  gap: var(--space-3);
}

.asset-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.asset-card.skeleton {
  gap: var(--space-3);
}

.asset-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-1);
}

.asset-card-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.asset-card-actions {
  display: flex;
  gap: var(--space-2);
  margin-top: var(--space-1);
  padding-top: var(--space-3);
  border-top: 1px solid var(--color-border);
}

.card-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
}

.card-value {
  color: var(--color-text-primary);
  font-weight: 500;
}

.mobile-only { display: none; }

@media (max-width: 900px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }

  .desktop-only {
    display: none;
  }

  .mobile-only {
    display: flex;
  }
}

@media (max-width: 768px) {
  .assets-page {
    padding: var(--space-6) var(--space-4) var(--space-8);
  }

  .panel-toolbar {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
