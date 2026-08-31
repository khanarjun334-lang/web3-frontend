<script setup lang="ts">
import { computed, ref } from 'vue'
import { Layers, FileText, Inbox } from '@lucide/vue'
import { formatAmount, formatPrice, formatPercent, formatTime } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppTabs from '@/components/ui/AppTabs.vue'
import type { FuturesPosition } from '@/types/futures'
import type { Order } from '@/types/order'
import type { Trade } from '@/types/trading'

/**
 * 合约底部信息带（参考币安）：仓位 | 当前委托 | 历史委托 | 成交记录 | 资金流水。
 * - 仓位/当前委托/资金流水：后端未实现，空态占位
 * - 历史委托/成交：复用真实接口数据（由 store 传入）
 */
const props = defineProps<{
  positions: FuturesPosition[]
  historyOrders: Order[]
  historyTrades: Trade[]
  loading: boolean
  symbol: string
}>()

const emit = defineEmits<{
  (e: 'close-position', position: FuturesPosition): void
  (e: 'go-trade'): void
}>()

const { t } = useI18n()

type TabKey = 'positions' | 'open' | 'history' | 'trades' | 'flow'

const activeTab = ref<TabKey>('positions')

const tabs = computed(() => [
  { key: 'positions' as TabKey, label: t('futures.tabPositions'), badge: props.positions.length || undefined },
  { key: 'open' as TabKey, label: t('trading.orders.open') },
  { key: 'history' as TabKey, label: t('trading.orders.history') },
  { key: 'trades' as TabKey, label: t('trading.orders.trades') },
  { key: 'flow' as TabKey, label: t('futures.tabFlow') },
])

function setTab(key: string) {
  activeTab.value = key as TabKey
}

function pnlClass(v: number): string {
  if (v > 0) return 'positive'
  if (v < 0) return 'negative'
  return 'neutral'
}

function pnlText(v: number): string {
  const sign = v > 0 ? '+' : ''
  return `${sign}${formatAmount(v, 2)}`
}

function roeText(v: number): string {
  const sign = v > 0 ? '+' : ''
  return `${sign}${formatPercent(v * 100)}`
}

function statusText(status: Order['status']): string {
  return t(`trading.orders.status${status.charAt(0).toUpperCase()}${status.slice(1)}`)
}
</script>

<template>
  <div class="bottom-panel">
    <div class="bottom-toolbar">
      <AppTabs size="md" :tabs="tabs" :model-value="activeTab" @update:model-value="setTab" />
    </div>

    <!-- 仓位 -->
    <template v-if="activeTab === 'positions'">
      <div v-if="loading" class="skeleton" aria-hidden="true">
        <AppSkeleton v-for="n in 2" :key="n" variant="rect" width="100%" height="32px" />
      </div>
      <AppEmpty v-else-if="positions.length === 0" :icon="Layers" :text="t('futures.noPositions')">
        <template #actions>
          <AppButton variant="ghost" size="sm" @click="emit('go-trade')">
            {{ t('futures.goOpen') }}
          </AppButton>
        </template>
      </AppEmpty>
      <div v-else class="scroll-x">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ t('futures.contract') }}</th>
              <th>{{ t('futures.side') }}</th>
              <th class="num">{{ t('trading.amountLabel') }}</th>
              <th class="num">{{ t('futures.entryPrice') }}</th>
              <th class="num">{{ t('futures.markPrice') }}</th>
              <th class="num">{{ t('futures.liqPrice') }}</th>
              <th class="num">{{ t('futures.margin') }}</th>
              <th class="num">{{ t('futures.unrealizedPnl') }}({{ t('futures.roe') }})</th>
              <th class="action">{{ t('assets.action') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in positions" :key="p.id">
              <td>
                <span class="strong font-num">{{ p.symbol }}</span>
                <span class="lev-tag">{{ p.leverage }}x · {{ p.marginMode === 'cross' ? t('futures.cross') : t('futures.isolated') }}</span>
              </td>
              <td>
                <span class="side-badge" :class="p.side">
                  {{ p.side === 'long' ? t('futures.long') : t('futures.short') }}
                </span>
              </td>
              <td class="num font-num">{{ formatAmount(p.amount, 4) }}</td>
              <td class="num font-num">{{ formatPrice(p.entryPrice) }}</td>
              <td class="num font-num">{{ formatPrice(p.markPrice) }}</td>
              <td class="num font-num liq">
                {{ p.liquidationPrice !== null ? formatPrice(p.liquidationPrice) : '--' }}
              </td>
              <td class="num font-num">{{ formatAmount(p.margin, 2) }}</td>
              <td class="num font-num" :class="pnlClass(p.unrealizedPnl)">
                {{ pnlText(p.unrealizedPnl) }} ({{ roeText(p.roe) }})
              </td>
              <td class="action">
                <AppButton variant="ghost" size="sm" @click="emit('close-position', p)">
                  {{ t('futures.closePosition') }}
                </AppButton>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- 当前委托（合约占位空态） -->
    <template v-else-if="activeTab === 'open'">
      <AppEmpty :icon="FileText" :text="t('futures.noOpenOrders')">
        <template #actions>
          <AppButton variant="ghost" size="sm" @click="emit('go-trade')">
            {{ t('futures.goOpen') }}
          </AppButton>
        </template>
      </AppEmpty>
    </template>

    <!-- 历史委托（真实数据） -->
    <template v-else-if="activeTab === 'history'">
      <div v-if="loading && historyOrders.length === 0" class="skeleton" aria-hidden="true">
        <AppSkeleton v-for="n in 3" :key="n" variant="rect" width="100%" height="30px" />
      </div>
      <AppEmpty v-else-if="historyOrders.length === 0" :icon="Inbox" :text="t('trading.orders.empty', { tab: t('trading.orders.history') })" />
      <div v-else class="scroll-x">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ t('markets.pair') }}</th>
              <th>{{ t('trading.side') }}</th>
              <th>{{ t('trading.orders.type') }}</th>
              <th class="num">{{ t('trading.price') }}</th>
              <th class="num">{{ t('trading.amountLabel') }}</th>
              <th class="num">{{ t('trading.orders.filled') }}</th>
              <th>{{ t('orders.status') }}</th>
              <th class="num">{{ t('orders.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in historyOrders" :key="o.id">
              <td class="strong font-num">{{ o.market.toUpperCase() }}</td>
              <td :class="o.side === 'buy' ? 'positive' : 'negative'">
                {{ o.side === 'buy' ? t('orders.sideBuy') : t('orders.sideSell') }}
              </td>
              <td>{{ o.type === 'limit' ? t('trading.limit') : t('trading.market') }}</td>
              <td class="num font-num">{{ formatPrice(o.price) }}</td>
              <td class="num font-num">{{ formatAmount(o.amount, 4) }}</td>
              <td class="num font-num">{{ formatAmount(o.filled, 4) }}</td>
              <td>{{ statusText(o.status) }}</td>
              <td class="num font-num time">{{ formatTime(o.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- 成交记录（真实数据） -->
    <template v-else-if="activeTab === 'trades'">
      <div v-if="loading && historyTrades.length === 0" class="skeleton" aria-hidden="true">
        <AppSkeleton v-for="n in 3" :key="n" variant="rect" width="100%" height="30px" />
      </div>
      <AppEmpty v-else-if="historyTrades.length === 0" :icon="Inbox" :text="t('trading.orders.empty', { tab: t('trading.orders.trades') })" />
      <div v-else class="scroll-x">
        <table class="data-table">
          <thead>
            <tr>
              <th>{{ t('markets.pair') }}</th>
              <th>{{ t('trading.side') }}</th>
              <th class="num">{{ t('trading.price') }}</th>
              <th class="num">{{ t('trading.amountLabel') }}</th>
              <th class="num">{{ t('trading.orders.fee') }}</th>
              <th class="num">{{ t('orders.time') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="tr in historyTrades" :key="tr.id">
              <td class="strong font-num">{{ (tr.market ?? 'spot').toUpperCase() }}</td>
              <td :class="tr.side === 'buy' ? 'positive' : 'negative'">
                {{ tr.side === 'buy' ? t('orders.sideBuy') : t('orders.sideSell') }}
              </td>
              <td class="num font-num">{{ formatPrice(tr.price) }}</td>
              <td class="num font-num">{{ formatAmount(tr.amount, 4) }}</td>
              <td class="num font-num">{{ tr.fee !== undefined ? formatAmount(tr.fee, 4) : '--' }}</td>
              <td class="num font-num time">{{ formatTime(tr.time * 1000) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- 资金流水（后端未实现占位） -->
    <template v-else>
      <AppEmpty :icon="FileText" :text="t('futures.noFlow')" />
    </template>
  </div>
</template>

<style scoped>
.bottom-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.bottom-toolbar {
  padding: var(--space-2) var(--space-3) 0;
}

.skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
}

.scroll-x { overflow-x: auto; }

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
  min-width: 680px;
}

.data-table th {
  text-align: left;
  padding: var(--space-2) var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--text-caption);
  font-weight: 600;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.data-table td {
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.data-table .num { text-align: right; }
.data-table .action { text-align: right; }

.strong {
  color: var(--color-text-primary);
  font-weight: 600;
}

.lev-tag {
  margin-left: var(--space-2);
  font-size: var(--text-caption);
  color: var(--color-warning);
}

.side-badge {
  display: inline-block;
  padding: 1px var(--space-2);
  border-radius: var(--radius-chip);
  font-size: var(--text-caption);
  font-weight: 600;
}

.side-badge.long {
  color: var(--color-positive);
  background: var(--color-positive-soft);
}

.side-badge.short {
  color: var(--color-negative);
  background: var(--color-negative-soft);
}

.liq { color: var(--color-warning); }

.positive { color: var(--color-positive); }
.negative { color: var(--color-negative); }

.time { color: var(--color-text-muted); font-size: var(--text-caption); }
</style>
