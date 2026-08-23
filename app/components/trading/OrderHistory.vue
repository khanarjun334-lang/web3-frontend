<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatAmount, formatPrice, formatTime } from '@/utils/format'
import type { Order } from '@/types/order'
import type { Trade } from '@/types/trading'

const props = withDefaults(
  defineProps<{
    openOrders: Order[]
    historyOrders: Order[]
    historyTrades: Trade[]
    loading: boolean
  }>(),
  {},
)

const emit = defineEmits<{
  (e: 'cancel-order', orderId: string): void
}>()

const { t } = useI18n()

type TabKey = 'open' | 'history' | 'trades'

const activeTab = ref<TabKey>('open')

const tabs = computed<{ key: TabKey; label: string }[]>(() => [
  { key: 'open', label: t('trading.orders.open') },
  { key: 'history', label: t('trading.orders.history') },
  { key: 'trades', label: t('trading.orders.trades') },
])

function statusText(status: Order['status']): string {
  return t(`trading.orders.status${status.charAt(0).toUpperCase()}${status.slice(1)}`)
}

function sideText(side: Order['side']): string {
  return side === 'buy' ? t('trading.buySide') : t('trading.sellSide')
}

function orderTypeText(type: Order['type']): string {
  return type === 'limit' ? t('trading.limit') : t('trading.market')
}

function cancel(order: Order) {
  emit('cancel-order', order.id)
}

function orderTotal(order: Order): number {
  return order.price * order.amount
}

function tradeTotal(trade: Trade): number {
  return trade.price * trade.amount
}

const isEmpty: Record<TabKey, () => boolean> = {
  open: () => props.openOrders.length === 0,
  history: () => props.historyOrders.length === 0,
  trades: () => props.historyTrades.length === 0,
}

const currentTabLabel = computed(() => tabs.value.find((tab) => tab.key === activeTab.value)?.label ?? '')
</script>

<template>
  <section class="orders-panel">
    <div class="panel-head">
      <div class="tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="tab"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="orders-state">
      <span class="spinner"></span>
      <span>{{ t('trading.orders.loading') }}</span>
    </div>

    <div v-else-if="isEmpty[activeTab]()" class="orders-state">
      <span class="empty-icon">📋</span>
      <span>{{ t('trading.orders.empty', { tab: currentTabLabel }) }}</span>
    </div>

    <div v-else class="table-wrap">
      <!-- 当前委托 -->
      <table v-if="activeTab === 'open'" class="order-table">
        <thead>
          <tr>
            <th>{{ t('trading.orders.orderId') }}</th>
            <th>{{ t('trading.time') }}</th>
            <th>{{ t('trading.orders.type') }}</th>
            <th>{{ t('trading.price') }}(USDT)</th>
            <th>{{ t('trading.amountLabel') }}(BTC)</th>
            <th>{{ t('trading.orders.filled') }}</th>
            <th>{{ t('trading.orders.status') }}</th>
            <th>{{ t('trading.orders.action') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in openOrders" :key="order.id">
            <td class="order-id">{{ order.id }}</td>
            <td>{{ formatTime(order.createdAt) }}</td>
            <td :class="order.side === 'buy' ? 'side-buy' : 'side-sell'">
              {{ sideText(order.side) }}/{{ orderTypeText(order.type) }}
            </td>
            <td>{{ formatPrice(order.price) }}</td>
            <td>{{ formatAmount(order.amount) }}</td>
            <td>{{ formatAmount(order.filled) }}</td>
            <td>
              <span class="status-badge open">{{ statusText(order.status) }}</span>
            </td>
            <td>
              <button type="button" class="cancel-btn" @click="cancel(order)">{{ t('trading.orders.cancel') }}</button>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- 历史委托 -->
      <table v-else-if="activeTab === 'history'" class="order-table">
        <thead>
          <tr>
            <th>{{ t('trading.orders.orderId') }}</th>
            <th>{{ t('trading.time') }}</th>
            <th>{{ t('trading.orders.type') }}</th>
            <th>{{ t('trading.price') }}(USDT)</th>
            <th>{{ t('trading.amountLabel') }}(BTC)</th>
            <th>{{ t('trading.orders.filled') }}</th>
            <th>{{ t('trading.orders.amount') }}(USDT)</th>
            <th>{{ t('trading.orders.status') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="order in historyOrders" :key="order.id">
            <td class="order-id">{{ order.id }}</td>
            <td>{{ formatTime(order.createdAt) }}</td>
            <td :class="order.side === 'buy' ? 'side-buy' : 'side-sell'">
              {{ sideText(order.side) }}/{{ orderTypeText(order.type) }}
            </td>
            <td>{{ formatPrice(order.price) }}</td>
            <td>{{ formatAmount(order.amount) }}</td>
            <td>{{ formatAmount(order.filled) }}</td>
            <td>{{ formatAmount(orderTotal(order), 2) }}</td>
            <td>
              <span class="status-badge" :class="order.status">
                {{ statusText(order.status) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- 成交记录 -->
      <table v-else class="order-table">
        <thead>
          <tr>
            <th>{{ t('trading.orders.tradeId') }}</th>
            <th>{{ t('trading.time') }}</th>
            <th>{{ t('trading.side') }}</th>
            <th>{{ t('trading.price') }}(USDT)</th>
            <th>{{ t('trading.amountLabel') }}(BTC)</th>
            <th>{{ t('trading.orders.amount') }}(USDT)</th>
            <th>{{ t('trading.orders.fee') }}(USDT)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="trade in historyTrades" :key="trade.id">
            <td class="order-id">{{ trade.id }}</td>
            <td>{{ formatTime(trade.time) }}</td>
            <td :class="trade.side === 'buy' ? 'side-buy' : 'side-sell'">
              {{ sideText(trade.side) }}
            </td>
            <td>{{ formatPrice(trade.price) }}</td>
            <td>{{ formatAmount(trade.amount) }}</td>
            <td>{{ formatAmount(tradeTotal(trade), 2) }}</td>
            <td>{{ formatAmount(trade.fee ?? 0, 2) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.orders-panel {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-head {
  padding: 0 12px;
  border-bottom: 1px solid var(--color-border);
  flex: 0 0 auto;
}

.tabs {
  display: flex;
  gap: 20px;
}

.tab {
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 14px;
  padding: 12px 2px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}

.tab.active {
  color: var(--color-accent);
  border-bottom-color: var(--color-accent);
  font-weight: 600;
}

.orders-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 48px 0;
  color: var(--color-text-secondary);
  font-size: 13px;
  flex: 1 1 auto;
  min-height: 0;
}

.empty-icon {
  font-size: 28px;
}

.spinner {
  width: 22px;
  height: 22px;
  border: 2px solid var(--color-border-strong);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.positions-summary {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 8px 16px;
  font-size: 12px;
  color: var(--color-text-secondary);
  border-bottom: 1px solid var(--color-border);
}

.positions-summary .pnl {
  font-family: var(--font-mono);
  font-weight: 600;
}

.mode-tag {
  font-size: 10px;
  color: var(--color-text-tertiary);
  border: 1px solid var(--color-border-strong);
  border-radius: 3px;
  padding: 0 4px;
  margin-left: 4px;
}

.pnl-pct {
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.order-id {
  color: var(--color-text-tertiary);
  font-size: 12px;
}

.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

.order-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.order-table th {
  text-align: right;
  font-weight: 400;
  font-size: 12px;
  color: var(--color-text-tertiary);
  padding: 10px 16px;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.order-table th:first-child,
.order-table td:first-child {
  text-align: left;
}

.order-table td {
  text-align: right;
  padding: 9px 16px;
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.order-table tbody tr:hover {
  background: var(--color-bg-hover);
}

.order-table tbody tr:last-child td {
  border-bottom: none;
}

.side-buy {
  color: var(--color-up);
}

.side-sell {
  color: var(--color-down);
}

.up {
  color: var(--color-up);
}

.down {
  color: var(--color-down);
}

.danger {
  color: var(--color-down);
}

.status-badge {
  font-family: var(--font-base);
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 4px;
  display: inline-block;
}

.status-badge.open {
  color: var(--color-accent);
  background: rgba(79, 140, 255, 0.12);
}

.status-badge.filled {
  color: var(--color-up);
  background: rgba(14, 203, 129, 0.12);
}

.status-badge.cancelled {
  color: var(--color-text-tertiary);
  background: var(--color-bg-hover);
}

.cancel-btn {
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 4px;
  cursor: pointer;
  font-family: var(--font-base);
  transition: all 0.15s;
}

.cancel-btn:hover {
  border-color: var(--color-down);
  color: var(--color-down);
}
</style>
