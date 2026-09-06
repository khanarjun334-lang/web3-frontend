<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getOpenOrders, getOrderHistory, cancelOrder, cancelAllOrders } from '@/api/trading'
import { formatAmount, formatPrice, formatTime } from '@/utils/format'
import AppBadge from '@/components/ui/AppBadge.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppDropdownItem from '@/components/ui/AppDropdownItem.vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppTabs from '@/components/ui/AppTabs.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import { Inbox } from '@lucide/vue'
import type { Order, OrderSide, OrderStatus } from '@/types/order'
import { useToastStore } from '@/stores/toast'

definePageMeta({ title: 'Orders', middleware: 'auth', requiresAuth: true })

const { t } = useI18n()
const toast = useToastStore()

const statusTabs = computed(() => [
  { key: 'all', label: t('orders.tabAll') },
  { key: 'open', label: t('orders.tabOpen') },
  { key: 'filled', label: t('orders.tabFilled') },
  { key: 'cancelled', label: t('orders.tabCancelled') },
])

type Market = 'spot' | 'futures'
const market = ref<Market>('spot')
const activeStatus = ref<'all' | 'open' | 'filled' | 'cancelled'>('all')
const orders = ref<Order[]>([])
const loading = ref(false)
const loadError = ref(false)
const cancelling = ref<Set<string>>(new Set())

async function load() {
  // 合约接口后端尚未提供：不发起请求，直接呈现「未实现」空态
  if (market.value === 'futures') {
    orders.value = []
    loadError.value = false
    return
  }
  loading.value = true
  loadError.value = false
  try {
    const [open, history] = await Promise.all([getOpenOrders(), getOrderHistory()])
    orders.value = [...open, ...history.orders]
  } catch {
    loadError.value = true
    orders.value = []
  } finally {
    loading.value = false
  }
}

async function cancel(id: string) {
  if (cancelling.value.has(id)) return
  cancelling.value.add(id)
  try {
    await cancelOrder(id)
    toast.push(t('orders.cancelled'), 'success')
    await load()
  } catch {
    toast.push(t('orders.cancelFailed'), 'error')
  } finally {
    cancelling.value.delete(id)
  }
}

const cancellingAll = ref(false)
const cancelAllConfirmOpen = ref(false)

function onCancelAllClick() {
  cancelAllConfirmOpen.value = true
}

/** 撤销当前用户全部未成交委托（应用内确认对话框） */
async function cancelAll() {
  if (cancellingAll.value) return
  cancellingAll.value = true
  try {
    const count = await cancelAllOrders()
    toast.push(t('orders.cancelledAll', { count }), 'success')
    await load()
  } catch {
    toast.push(t('orders.cancelFailed'), 'error')
  } finally {
    cancellingAll.value = false
    cancelAllConfirmOpen.value = false
  }
}

const filteredOrders = computed(() => {
  if (activeStatus.value === 'all') return orders.value
  return orders.value.filter((o) => o.status === activeStatus.value)
})

const isEmpty = computed(() => filteredOrders.value.length === 0)

function sideVariant(side: OrderSide): 'positive' | 'negative' {
  return side === 'buy' ? 'positive' : 'negative'
}

function statusVariant(status: OrderStatus): 'brand' | 'positive' | 'neutral' {
  if (status === 'open') return 'brand'
  if (status === 'filled') return 'positive'
  return 'neutral'
}

function statusLabel(status: OrderStatus): string {
  if (status === 'open') return t('orders.statusOpen')
  if (status === 'filled') return t('orders.statusFilled')
  return t('orders.statusCancelled')
}

function emptyText(): string {
  if (market.value === 'futures') return t('orders.futuresEmpty')
  if (activeStatus.value === 'open') return t('orders.emptyOpen')
  if (activeStatus.value === 'filled') return t('orders.emptyFilled')
  if (activeStatus.value === 'cancelled') return t('orders.emptyCancelled')
  return t('orders.emptyAll')
}

onMounted(load)
</script>

<template>
  <div class="orders-page">
    <h1 class="page-title">{{ t('orders.title') }}</h1>

    <AppPanel flush>
      <div class="panel-toolbar">
        <AppTabs :tabs="statusTabs" :model-value="activeStatus" size="md" @update:model-value="activeStatus = $event as 'all' | 'open' | 'filled' | 'cancelled'" />
        <div class="toolbar-right">
          <AppButton
            v-if="market === 'spot' && orders.some((o) => o.status === 'open')"
            variant="ghost"
            size="sm"
            @click="onCancelAllClick"
          >
            {{ t('orders.cancelAll') }}
          </AppButton>
          <AppDropdown class="market-dropdown" align="end">
            <template #trigger>
              {{ market === 'spot' ? t('orders.marketSpot') : t('orders.marketFutures') }}
            </template>
            <AppDropdownItem :class="{ 'is-active': market === 'spot' }" @click="market = 'spot'; load()">
              {{ t('orders.marketSpot') }}
            </AppDropdownItem>
            <AppDropdownItem :class="{ 'is-active': market === 'futures' }" @click="market = 'futures'; load()">
              {{ t('orders.marketFutures') }}
            </AppDropdownItem>
          </AppDropdown>
        </div>
      </div>

      <div class="table-wrap desktop-only" data-testid="order-list">
        <table v-if="loading" class="orders-table">
          <tbody>
            <tr v-for="n in 6" :key="`sk-${n}`">
              <td><AppSkeleton variant="text" width="90px" /></td>
              <td><AppSkeleton variant="text" width="56px" /></td>
              <td><AppSkeleton variant="text" width="56px" /></td>
              <td class="num"><AppSkeleton variant="text" width="90px" /></td>
              <td class="num"><AppSkeleton variant="text" width="80px" /></td>
              <td class="num"><AppSkeleton variant="text" width="70px" /></td>
              <td><AppSkeleton variant="text" width="70px" /></td>
              <td class="num"><AppSkeleton variant="text" width="80px" /></td>
              <td class="action"><AppSkeleton variant="text" width="56px" /></td>
            </tr>
          </tbody>
        </table>
        <table v-else-if="filteredOrders.length > 0" class="orders-table">
          <thead>
            <tr>
              <th>{{ t('orders.symbol') }}</th>
              <th>{{ t('orders.side') }}</th>
              <th>{{ t('orders.type') }}</th>
              <th class="num">{{ t('orders.price') }}</th>
              <th class="num">{{ t('orders.amount') }}</th>
              <th class="num">{{ t('orders.filled') }}</th>
              <th>{{ t('orders.status') }}</th>
              <th class="num">{{ t('orders.time') }}</th>
              <th class="action">{{ t('orders.action') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in filteredOrders" :key="order.id">
              <td class="font-num">{{ order.symbol }}</td>
              <td>
                <AppBadge :variant="sideVariant(order.side)" size="sm">
                  {{ order.side === 'buy' ? t('orders.sideBuy') : t('orders.sideSell') }}
                </AppBadge>
              </td>
              <td class="type-cell">{{ order.type }}</td>
              <td class="num font-num">{{ formatPrice(order.price, order.price < 1 ? 4 : 2) }}</td>
              <td class="num font-num">{{ formatAmount(order.amount, 6) }}</td>
              <td class="num font-num">{{ formatAmount(order.filled, 6) }}</td>
              <td>
                <AppBadge :variant="statusVariant(order.status)" size="sm">{{ statusLabel(order.status) }}</AppBadge>
              </td>
              <td class="num font-num">{{ formatTime(order.createdAt) }}</td>
              <td class="action">
                <AppButton
                  v-if="order.status === 'open'"
                  variant="ghost"
                  size="sm"
                  :loading="cancelling.has(order.id)"
                  @click="cancel(order.id)"
                >
                  {{ t('orders.cancel') }}
                </AppButton>
              </td>
            </tr>
          </tbody>
        </table>
        <AppEmpty v-else-if="loadError" :text="t('common.loadFailed')">
          <template #actions>
            <AppButton variant="secondary" size="sm" @click="load">{{ t('common.retry') }}</AppButton>
          </template>
        </AppEmpty>
        <AppEmpty v-else :text="emptyText()" image="/images/empty-clipboard.webp" />
      </div>

      <div class="mobile-list mobile-only" data-testid="order-list-mobile">
        <template v-if="loading">
          <div v-for="n in 4" :key="`msk-${n}`" class="order-card skeleton">
            <AppSkeleton variant="text" width="40%" />
            <AppSkeleton variant="text" width="70%" />
            <AppSkeleton variant="text" width="60%" />
          </div>
        </template>
        <div v-for="order in filteredOrders" v-else :key="`m-${order.id}`" class="order-card">
          <div class="order-card-head">
            <span class="order-symbol font-num">{{ order.symbol }}</span>
            <AppBadge :variant="statusVariant(order.status)" size="sm">{{ statusLabel(order.status) }}</AppBadge>
          </div>
          <div class="order-card-row">
            <span class="card-label">{{ t('orders.side') }}</span>
            <AppBadge :variant="sideVariant(order.side)" size="sm">
              {{ order.side === 'buy' ? t('orders.sideBuy') : t('orders.sideSell') }}
            </AppBadge>
          </div>
          <div class="order-card-row">
            <span class="card-label">{{ t('orders.type') }}</span>
            <span class="card-value">{{ order.type }}</span>
          </div>
          <div class="order-card-row">
            <span class="card-label">{{ t('orders.price') }}</span>
            <span class="card-value font-num">{{ formatPrice(order.price, order.price < 1 ? 4 : 2) }}</span>
          </div>
          <div class="order-card-row">
            <span class="card-label">{{ t('orders.amount') }}</span>
            <span class="card-value font-num">{{ formatAmount(order.amount, 6) }}</span>
          </div>
          <div class="order-card-row">
            <span class="card-label">{{ t('orders.filled') }}</span>
            <span class="card-value font-num">{{ formatAmount(order.filled, 6) }}</span>
          </div>
          <div class="order-card-row">
            <span class="card-label">{{ t('orders.time') }}</span>
            <span class="card-value font-num">{{ formatTime(order.createdAt) }}</span>
          </div>
          <div v-if="order.status === 'open'" class="order-card-action">
            <AppButton variant="secondary" size="sm" block :loading="cancelling.has(order.id)" @click="cancel(order.id)">
              {{ t('orders.cancel') }}
            </AppButton>
          </div>
        </div>
        <AppEmpty v-if="!loading && isEmpty" :text="loadError ? t('common.loadFailed') : emptyText()" :icon="Inbox">
          <template v-if="loadError" #actions>
            <AppButton variant="secondary" size="sm" @click="load">{{ t('common.retry') }}</AppButton>
          </template>
        </AppEmpty>
      </div>
    </AppPanel>

    <AppConfirmDialog
      :open="cancelAllConfirmOpen"
      :title="t('orders.cancelAll')"
      :description="t('orders.cancelAllConfirm')"
      :confirm-text="t('orders.cancelAll')"
      :loading="cancellingAll"
      @confirm="cancelAll"
      @cancel="cancelAllConfirmOpen = false"
    />
  </div>
</template>

<style scoped>
.orders-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-8) var(--space-6) var(--space-12);
}

.page-title {
  margin: 0 0 var(--space-6);
  font-size: var(--text-h1);
  font-weight: 700;
  color: var(--color-text-primary);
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

.market-dropdown :deep(.dd-trigger) {
  min-width: 80px;
  justify-content: center;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.table-wrap {
  overflow-x: auto;
}

.orders-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
  min-width: 900px;
}

.orders-table th {
  text-align: left;
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  border-bottom: 1px solid var(--color-border);
}

.orders-table td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.orders-table tbody tr:hover {
  background: var(--color-surface-hover);
}

.orders-table .num { text-align: right; }
.orders-table .action { text-align: right; }

.type-cell {
  text-transform: capitalize;
  color: var(--color-text-secondary);
}

.mobile-list {
  display: none;
  padding: var(--space-3);
  flex-direction: column;
  gap: var(--space-3);
}

.order-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.order-card.skeleton {
  gap: var(--space-3);
}

.order-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-bottom: var(--space-1);
}

.order-symbol {
  color: var(--color-text-primary);
  font-weight: 600;
}

.order-card-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.card-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
}

.card-value {
  color: var(--color-text-primary);
  font-weight: 500;
}

.order-card-action {
  margin-top: var(--space-2);
}

.mobile-only { display: none; }

@media (max-width: 768px) {
  .orders-page {
    padding: var(--space-6) var(--space-4) var(--space-8);
  }

  .panel-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .desktop-only {
    display: none;
  }

  .mobile-only {
    display: flex;
  }
}
</style>
