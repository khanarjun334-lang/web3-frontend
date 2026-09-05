<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeftRight, ArrowRight, FileText, Inbox } from '@lucide/vue'
import { formatAmount, formatPrice, formatTime } from '@/utils/format'
import { priceDigitsForDisplay } from '@/utils/precision'
import AppEmpty from '@/components/common/AppEmpty.vue'
import type { Order } from '@/types/order'
import type { Trade } from '@/types/trading'

const props = withDefaults(
  defineProps<{
    openOrders: Order[]
    historyOrders: Order[]
    historyTrades: Trade[]
    loading: boolean
    /** 撤销全部进行中（按钮 loading 态） */
    cancellingAll?: boolean
    /** 当前交易对的计价/基准币（表头动态展示，避免硬编码 BTC/USDT） */
    baseAsset?: string
    quoteAsset?: string
  }>(),
  { baseAsset: 'BTC', quoteAsset: 'USDT' },
)

const emit = defineEmits<{
  (e: 'cancel-order', orderId: string): void
  (e: 'cancel-all'): void
}>()

const { t } = useI18n()

type TabKey = 'open' | 'history' | 'trades'

const activeTab = ref<TabKey>('open')

const tabs = computed(() => [
  { key: 'open' as TabKey, label: t('trading.orders.open') },
  { key: 'history' as TabKey, label: t('trading.orders.history') },
  { key: 'trades' as TabKey, label: t('trading.orders.trades') },
])

function setTab(key: string) {
  activeTab.value = key as TabKey
}

function statusText(status: Order['status']): string {
  return t(`trading.orders.status${status.charAt(0).toUpperCase()}${status.slice(1)}`)
}

function statusVariant(status: Order['status']): 'brand' | 'positive' | 'neutral' {
  if (status === 'filled') return 'positive'
  if (status === 'cancelled') return 'neutral'
  return 'brand'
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

/** 价格按量级自适应精度（低价币固定 2 位会显示成 0.00） */
function priceText(value: number | null | undefined): string {
  return formatPrice(value, priceDigitsForDisplay(value))
}

const isEmpty: Record<TabKey, () => boolean> = {
  open: () => props.openOrders.length === 0,
  history: () => props.historyOrders.length === 0,
  trades: () => props.historyTrades.length === 0,
}

const emptyIcon = computed(() => {
  if (activeTab.value === 'trades') return ArrowLeftRight
  if (activeTab.value === 'history') return Inbox
  return FileText
})

const emptyText = computed(() =>
  t('trading.orders.empty', {
    tab: tabs.value.find((tab) => tab.key === activeTab.value)?.label ?? '',
  }),
)

const localePath = useLocalePath()
</script>

<template>
  <UiAppPanel class="orders-panel" flush>
    <div class="orders-toolbar">
      <UiAppTabs size="md" :tabs="tabs" :model-value="activeTab" @update:model-value="setTab" />
      <UiAppButton
        v-if="activeTab === 'open' && openOrders.length > 0"
        variant="ghost"
        size="sm"
        class="cancel-all-btn"
        :loading="cancellingAll"
        :title="t('trading.orders.cancelAllConfirm')"
        @click="emit('cancel-all')"
      >
        {{ t('trading.orders.cancelAll') }}
      </UiAppButton>
    </div>

    <!-- 加载态：骨架行 -->
    <div v-if="loading" class="table-skeleton" aria-hidden="true">
      <UiAppSkeleton v-for="i in 4" :key="i" variant="rect" width="100%" height="30px" />
    </div>

    <div v-else-if="isEmpty[activeTab]()" class="empty-slot">
      <AppEmpty :icon="emptyIcon" :text="emptyText" />
      <UiAppButton
        variant="ghost"
        size="sm"
        class="empty-cta"
        @click="navigateTo(localePath('/markets'))"
      >
        {{ t('trading.orders.goMarkets') }}
        <ArrowRight :size="14" aria-hidden="true" />
      </UiAppButton>
    </div>

    <div v-else class="table-wrap">
      <!-- 当前委托 -->
      <table v-if="activeTab === 'open'" class="order-table">
        <thead>
          <tr>
            <th>{{ t('trading.orders.orderId') }}</th>
            <th>{{ t('trading.time') }}</th>
            <th>{{ t('trading.orders.type') }}</th>
            <th>{{ t('trading.price') }}({{ quoteAsset }})</th>
            <th>{{ t('trading.amountLabel') }}({{ baseAsset }})</th>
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
            <td>{{ priceText(order.price) }}</td>
            <td>{{ formatAmount(order.amount) }}</td>
            <td>{{ formatAmount(order.filled) }}</td>
            <td>
              <UiAppBadge :variant="statusVariant(order.status)" size="sm">
                {{ statusText(order.status) }}
              </UiAppBadge>
            </td>
            <td>
              <UiAppButton variant="ghost" size="sm" class="row-action" @click="cancel(order)">
                {{ t('trading.orders.cancel') }}
              </UiAppButton>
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
            <th>{{ t('trading.price') }}({{ quoteAsset }})</th>
            <th>{{ t('trading.amountLabel') }}({{ baseAsset }})</th>
            <th>{{ t('trading.orders.filled') }}</th>
            <th>{{ t('trading.orders.amount') }}({{ quoteAsset }})</th>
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
            <td>{{ priceText(order.price) }}</td>
            <td>{{ formatAmount(order.amount) }}</td>
            <td>{{ formatAmount(order.filled) }}</td>
            <td>{{ formatAmount(orderTotal(order), 2) }}</td>
            <td>
              <UiAppBadge :variant="statusVariant(order.status)" size="sm">
                {{ statusText(order.status) }}
              </UiAppBadge>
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
            <th>{{ t('trading.price') }}({{ quoteAsset }})</th>
            <th>{{ t('trading.amountLabel') }}({{ baseAsset }})</th>
            <th>{{ t('trading.orders.amount') }}({{ quoteAsset }})</th>
            <th>{{ t('trading.orders.fee') }}({{ quoteAsset }})</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="trade in historyTrades" :key="trade.id">
            <td class="order-id">{{ trade.id }}</td>
            <td>{{ formatTime(trade.time) }}</td>
            <td :class="trade.side === 'buy' ? 'side-buy' : 'side-sell'">
              {{ sideText(trade.side) }}
            </td>
            <td>{{ priceText(trade.price) }}</td>
            <td>{{ formatAmount(trade.amount) }}</td>
            <td>{{ formatAmount(tradeTotal(trade), 2) }}</td>
            <td>{{ formatAmount(trade.fee ?? 0, 2) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </UiAppPanel>
</template>

<style scoped>
.orders-panel {
  height: 100%;
}

.empty-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
}

.empty-cta {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
}

.orders-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: 0 var(--space-3);
}

.cancel-all-btn {
  color: var(--color-text-secondary);
}

.cancel-all-btn:hover {
  color: var(--color-negative);
}

/* ---------- 加载骨架 ---------- */
.table-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
}

/* ---------- 表格 ---------- */
.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

.order-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-caption);
}

.order-table th {
  text-align: right;
  font-weight: 400;
  font-size: var(--text-label);
  color: var(--color-text-muted);
  padding: var(--space-2) var(--space-4);
  background: var(--color-surface-input);
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
}

.order-table th:first-child,
.order-table td:first-child {
  text-align: left;
}

.order-table td {
  text-align: right;
  padding: var(--space-2) var(--space-4);
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.order-table tbody tr:hover {
  background: var(--color-surface-hover);
}

.order-table tbody tr:last-child td {
  border-bottom: none;
}

.order-id {
  color: var(--color-text-muted);
  font-size: var(--text-label);
}

.side-buy {
  color: var(--color-positive) !important;
}

.side-sell {
  color: var(--color-negative) !important;
}

/* 行内操作：ghost 按钮，hover 才显危险语义 */
.row-action:hover:not(:disabled) {
  color: var(--color-negative);
}
</style>
