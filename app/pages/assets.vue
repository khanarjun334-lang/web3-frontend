<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useAccountStore } from '@/stores/account'
import { formatAmount, formatPrice } from '@/utils/format'
import AppLoading from '@/components/common/AppLoading.vue'
import { useNotImplemented } from '@/composables/useNotImplemented'

definePageMeta({ title: 'Portfolio' })

const account = useAccountStore()
const { balances, loading } = storeToRefs(account)

const assetPrices: Record<string, number> = {
  BTC: 65320.5,
  ETH: 3450.25,
  USDT: 1,
}

const assetsWithValue = computed(() =>
  balances.value.map((b) => {
    const price = assetPrices[b.asset] ?? 0
    return { ...b, price, usdValue: b.total * price }
  }),
)

const totalUsd = computed(() => assetsWithValue.value.reduce((sum, a) => sum + a.usdValue, 0))
const totalBtc = computed(() => totalUsd.value / (assetPrices['BTC'] ?? 1))

const distribution = computed(() => {
  const total = totalUsd.value || 1
  const colors: Record<string, string> = { BTC: '#00d4aa', ETH: '#7b5cff', USDT: '#f4c542' }
  return assetsWithValue.value.map((a) => ({
    asset: a.asset,
    percent: Math.round((a.usdValue / total) * 100),
    color: colors[a.asset] ?? '#8b95a5',
  }))
})

onMounted(() => {
  void account.fetchBalances()
})

const { t } = useI18n()
const localePath = useLocalePath()
const notImplemented = useNotImplemented()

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
        <div class="balance-btc">≈ {{ formatAmount(totalBtc, 8) }} BTC</div>
        <div class="pnl-row">
          <div class="pnl-item">
            <span class="pnl-label">{{ t('assets.todayPnl') }}</span>
            <span class="pnl-value up">+{{ formatPrice(1245.5, 2) }} (+0.88%)</span>
          </div>
          <div class="pnl-item">
            <span class="pnl-label">{{ t('assets.pnl30d') }}</span>
            <span class="pnl-value up">+{{ formatPrice(12450.0, 2) }} (+9.5%)</span>
          </div>
        </div>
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
          <button type="button" class="btn-deposit" @click="notImplemented">{{ t('assets.deposit') }}</button>
          <button type="button" class="btn-withdraw" @click="notImplemented">{{ t('assets.withdraw') }}</button>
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
            <tr v-for="a in assetsWithValue" :key="a.asset">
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
  margin-bottom: 20px;
}
.pnl-row {
  display: flex;
  gap: 32px;
}
.pnl-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pnl-label {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.pnl-value {
  font-size: 14px;
  font-weight: 600;
  font-family: var(--font-mono);
}
.pnl-value.up {
  color: var(--color-up);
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
