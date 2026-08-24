<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useAccountStore } from '@/stores/account'
import { getAllTickers } from '@/api/trading'
import { formatAmount, formatPrice, formatTime } from '@/utils/format'
import AppLoading from '@/components/common/AppLoading.vue'
import AppError from '@/components/common/AppError.vue'
import WalletActionModal from '@/components/account/WalletActionModal.vue'
import type { MarketTicker } from '@/types/market'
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

/* 币价来自公开行情（{BASE}USDT 的最新价），不再硬编码价格表 */
const tickers = ref<Map<string, MarketTicker>>(new Map())

async function loadPrices() {
  try {
    tickers.value = await getAllTickers()
  } catch {
    // 行情不可用时估值为 '--'，不影响余额展示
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
const totalBtc = computed(() =>
  btcPrice.value && btcPrice.value > 0 ? totalUsd.value / btcPrice.value : null,
)

const DIST_COLORS = ['#00d4aa', '#7b5cff', '#f4c542', '#ff7a59', '#4f8cff', '#59d3ff', '#e56fb4']

const distribution = computed(() => {
  const total = totalUsd.value || 1
  const rows = [...valuedRows.value].sort((a, b) => b.usdValue - a.usdValue)
  const result = rows.map((a, i) => ({
    asset: a.asset,
    percent: Math.round((a.usdValue / total) * 100),
    color: DIST_COLORS[i % DIST_COLORS.length] ?? '#8b95a5',
  }))
  if (hasUnvalued.value) {
    result.push({ asset: '—', percent: 0, color: '#8b95a5' })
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
  void account.fetchBalances()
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

const coinNameKey: Record<string, string> = {
  BTC: 'assets.bitcoin',
  ETH: 'assets.ethereum',
  USDT: 'assets.tether',
}

function coinName(asset: string): string {
  return coinNameKey[asset] ? t(coinNameKey[asset]) : asset
}
</script>

<template>
  <div class="assets-page">
    <div class="summary-grid">
      <div class="summary-card balance">
        <span class="summary-label">{{ t('assets.estimatedBalance') }}</span>
        <div class="balance-value">
          <span class="balance-usd">{{ formatPrice(totalUsd, 2) }}</span>
          <span class="balance-unit">USD</span>
        </div>
        <div v-if="totalBtc !== null" class="balance-btc">≈ {{ formatAmount(totalBtc, 8) }} BTC</div>
        <p v-if="hasUnvalued" class="valuation-hint">{{ t('assets.valuationHint') }}</p>
      </div>

      <div class="summary-card distribution">
        <span class="summary-label">{{ t('assets.assetDistribution') }}</span>
        <div class="distribution-list">
          <div v-for="item in distribution" :key="item.asset" class="dist-item">
            <div class="dist-info">
              <span class="dist-dot" :style="{ background: item.color }"></span>
              <span class="dist-asset">{{ item.asset }}</span>
              <span class="dist-pct">{{ item.percent }}%</span>
            </div>
            <div class="dist-bar">
              <div class="dist-fill" :style="{ width: `${item.percent}%`, background: item.color }"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="summary-card actions">
        <span class="summary-label">{{ t('assets.quickActions') }}</span>
        <div class="action-btns">
          <button type="button" class="btn-deposit" @click="openWalletModal('USDT', 'deposit')">{{ t('assets.deposit') }}</button>
          <button type="button" class="btn-withdraw" @click="openWalletModal('USDT', 'withdraw')">{{ t('assets.withdraw') }}</button>
        </div>
      </div>
    </div>

    <div class="assets-panel">
      <h2 class="panel-title">{{ t('assets.title') }}</h2>
      <AppLoading v-if="loading && balances.length === 0" :text="t('assets.loading')" />
      <div v-else class="table-wrap">
        <table class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th>{{ t('assets.total') }}</th>
              <th>{{ t('assets.available') }}</th>
              <th>{{ t('assets.inOrder') }}</th>
              <th>{{ t('assets.usdValue') }}</th>
              <th>{{ t('assets.action') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in assetRows" :key="a.asset">
              <td>
                <div class="coin-cell">
                  <span class="coin-symbol">{{ a.asset }}</span>
                  <span class="coin-name">{{ coinName(a.asset) }}</span>
                </div>
              </td>
              <td class="num">{{ formatAmount(a.total, a.asset === 'USDT' ? 2 : 8) }}</td>
              <td class="num">{{ formatAmount(a.available, a.asset === 'USDT' ? 2 : 8) }}</td>
              <td class="num">{{ formatAmount(a.frozen, a.asset === 'USDT' ? 2 : 8) }}</td>
              <td class="num">{{ formatPrice(a.usdValue, 2) }}</td>
              <td>
                <router-link class="trade-link" :to="localePath(`/trade/spot/${a.asset}USDT`)">{{ t('assets.trade') }}</router-link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 资金记录 -->
    <div class="assets-panel records-panel">
      <div class="panel-toolbar">
        <h2 class="panel-title">{{ t('assets.records') }}</h2>
        <div class="record-tabs">
          <button
            v-for="tab in [
              { key: 'deposit', label: t('assets.depositRecords') },
              { key: 'withdraw', label: t('assets.withdrawRecords') },
              { key: 'transaction', label: t('assets.transactionRecords') },
            ] as { key: 'deposit' | 'withdraw' | 'transaction'; label: string }[]"
            :key="tab.key"
            type="button"
            class="record-tab"
            :class="{ active: activeRecordTab === tab.key }"
            @click="activeRecordTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <AppLoading v-if="loadingRecords && recordRows.length === 0" :text="t('common.loading')" />
      <AppError v-else-if="recordError" :text="t('common.loadFailed')" @retry="loadRecords" />
      <div v-else class="table-wrap">
        <table v-if="activeRecordTab === 'deposit'" class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th>{{ t('assets.amount') }}</th>
              <th>TxID</th>
              <th>{{ t('assets.status') }}</th>
              <th>{{ t('assets.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in deposits.list" :key="item.id">
              <td>{{ item.currency }}</td>
              <td class="num">{{ formatAmount(item.amount, 8) }}</td>
              <td class="mono">{{ item.txid || '--' }}</td>
              <td>{{ item.state }}</td>
              <td class="time">{{ formatTime(item.createdAt) }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else-if="activeRecordTab === 'withdraw'" class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th>{{ t('assets.amount') }}</th>
              <th>{{ t('assets.withdrawAddress') }}</th>
              <th>{{ t('assets.status') }}</th>
              <th>{{ t('assets.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in withdraws.list" :key="item.id">
              <td>{{ item.currency }}</td>
              <td class="num">{{ formatAmount(item.amount, 8) }}</td>
              <td class="mono">{{ item.address }}</td>
              <td>{{ item.state }}</td>
              <td class="time">{{ formatTime(item.createdAt) }}</td>
            </tr>
          </tbody>
        </table>

        <table v-else class="assets-table">
          <thead>
            <tr>
              <th>{{ t('assets.coin') }}</th>
              <th>{{ t('assets.type') }}</th>
              <th>{{ t('assets.amount') }}</th>
              <th>{{ t('assets.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in transactions.list" :key="item.id">
              <td>{{ item.currency }}</td>
              <td>{{ item.kind }}</td>
              <td class="num" :class="item.amount >= 0 ? 'up' : 'down'">{{ formatAmount(item.amount, 8) }}</td>
              <td class="time">{{ formatTime(item.createdAt) }}</td>
            </tr>
          </tbody>
        </table>

        <div v-if="recordRows.length === 0" class="empty">{{ t('common.empty') }}</div>
      </div>
    </div>

    <WalletActionModal v-model="modalOpen" :mode="modalMode" :asset="modalAsset" />
  </div>
</template>

<style scoped>
.assets-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 32px 24px 64px;
}
.summary-grid {
  display: grid;
  grid-template-columns: 1.3fr 1fr 0.7fr;
  gap: 20px;
  margin-bottom: 24px;
}
.summary-card {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 24px;
}
.summary-label {
  display: block;
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 12px;
}
.balance-value {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 4px;
}
.balance-usd {
  font-size: 36px;
  font-weight: 700;
  color: var(--color-text);
  font-family: var(--font-mono);
  line-height: 1;
}
.balance-unit {
  font-size: 14px;
  color: var(--color-text-secondary);
  font-weight: 500;
}
.balance-btc {
  font-size: 13px;
  color: var(--color-text-tertiary);
}

.valuation-hint {
  margin: 0;
  font-size: 12px;
  color: var(--color-text-tertiary);
}
.distribution-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.dist-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  font-size: 13px;
}
.dist-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dist-asset {
  color: var(--color-text);
  font-weight: 600;
}
.dist-pct {
  margin-left: auto;
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
}
.dist-bar {
  height: 6px;
  background: var(--color-bg);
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
  gap: 12px;
}
.btn-deposit,
.btn-withdraw {
  height: 40px;
  border-radius: var(--radius-md);
  font-size: 14px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-deposit {
  background: var(--color-accent);
  color: #000;
}
.btn-deposit:hover {
  background: var(--color-accent-hover);
}
.btn-withdraw {
  background: transparent;
  color: var(--color-text);
  border: 1px solid var(--color-border-strong);
}
.btn-withdraw:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}
.assets-panel {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: 20px;
}
.panel-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text);
  margin: 0 0 16px;
}
.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.record-tabs {
  display: flex;
  gap: 4px;
}

.record-tab {
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.15s;
}

.record-tab:hover,
.record-tab.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.records-panel {
  margin-top: 20px;
}

.time {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--color-text-secondary);
}

.empty {
  padding: 32px;
  text-align: center;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.table-wrap {
  overflow-x: auto;
}

.assets-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  min-width: 700px;
}
.assets-table th {
  text-align: left;
  padding: 12px 14px;
  color: var(--color-text-secondary);
  font-weight: 500;
  border-bottom: 1px solid var(--color-border);
}
.assets-table td {
  padding: 14px;
  border-bottom: 1px solid var(--color-border);
}
.assets-table tbody tr:hover {
  background: var(--color-bg-hover);
}
.coin-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.coin-symbol {
  color: var(--color-text);
  font-weight: 700;
  font-family: var(--font-mono);
}
.coin-name {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.num {
  color: var(--color-text);
  font-family: var(--font-mono);
  text-align: right;
}
.trade-link {
  color: var(--color-accent);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
}
.trade-link:hover {
  text-decoration: underline;
}
@media (max-width: 900px) {
  .summary-grid {
    grid-template-columns: 1fr;
  }
}
</style>
