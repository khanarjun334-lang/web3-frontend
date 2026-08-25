<script setup lang="ts">
import { computed } from 'vue'
import { Briefcase } from '@lucide/vue'
import { formatAmount, formatPrice } from '@/utils/format'
import AppEmpty from '@/components/common/AppEmpty.vue'
import { splitSymbol } from '@/utils/constants'
import type { Position } from '@/types/position'

const props = withDefaults(
  defineProps<{
    positions: Position[]
    loading: boolean
    /** 本次会话累计已实现盈亏（仓位全平后保留） */
    sessionRealizedPnl?: number
  }>(),
  { sessionRealizedPnl: 0 },
)

const emit = defineEmits<{
  (e: 'close-position', positionId: string): void
}>()

const { t } = useI18n()

const positionsPnl = computed(() => props.positions.reduce((sum, p) => sum + p.unrealizedPnl, 0))

function baseAssetOf(symbol: string): string {
  return splitSymbol(symbol).base
}

function close(pos: Position) {
  emit('close-position', pos.id)
}
</script>

<template>
  <UiAppPanel class="positions-panel" :title="t('futures.positions.title')" flush>
    <template #actions>
      <div class="pnl-summary">
        <span class="pnl-label">{{ t('futures.positions.totalPnl') }}</span>
        <TradingPnlDisplay :value="positionsPnl" :digits="2" suffix="USDT" size="sm" />
        <span class="pnl-divider" aria-hidden="true">|</span>
        <span class="pnl-label">{{ t('futures.positions.sessionRealizedPnl') }}</span>
        <TradingPnlDisplay :value="sessionRealizedPnl" :digits="2" suffix="USDT" size="sm" />
      </div>
    </template>

    <!-- 加载态：骨架行 -->
    <div v-if="loading" class="table-skeleton" aria-hidden="true">
      <UiAppSkeleton v-for="i in 4" :key="i" variant="rect" width="100%" height="28px" />
    </div>

    <AppEmpty
      v-else-if="positions.length === 0"
      :icon="Briefcase"
      :text="t('futures.positions.empty')"
    />

    <div v-else class="table-wrap">
      <table class="pos-table">
        <thead>
          <tr>
            <th>{{ t('futures.positions.symbol') }}</th>
            <th>{{ t('futures.positions.side') }}</th>
            <th>{{ t('futures.positions.size') }}</th>
            <th>{{ t('futures.positions.entryPrice') }}</th>
            <th>{{ t('futures.positions.markPrice') }}</th>
            <th>{{ t('futures.positions.leverage') }}</th>
            <th>{{ t('futures.positions.margin') }}</th>
            <th>{{ t('futures.positions.unrealizedPnl') }}</th>
            <th>{{ t('futures.positions.roe') }}</th>
            <th>{{ t('futures.positions.liquidationPrice') }}</th>
            <th>{{ t('futures.positions.realizedPnl') }}</th>
            <th>{{ t('futures.positions.action') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="pos in positions" :key="pos.id">
            <td class="cell-symbol">{{ pos.symbol }}</td>
            <td :class="pos.side === 'long' ? 'side-long' : 'side-short'">
              {{ pos.side === 'long' ? t('futures.positions.long') : t('futures.positions.short') }}
              <span class="mode-tag">{{ pos.marginMode === 'isolated' ? t('futures.positions.isolated') : t('futures.positions.cross') }}</span>
            </td>
            <td>{{ formatAmount(pos.size, 4) }} {{ baseAssetOf(pos.symbol) }}</td>
            <td>{{ formatPrice(pos.entryPrice) }}</td>
            <td>{{ formatPrice(pos.markPrice) }}</td>
            <td>{{ pos.leverage }}x</td>
            <td>{{ formatAmount(pos.margin, 2) }}</td>
            <td><TradingPnlDisplay :value="pos.unrealizedPnl" :digits="2" size="sm" /></td>
            <td><TradingPnlDisplay :value="pos.unrealizedPnlPercent" :digits="2" percent size="sm" /></td>
            <td class="liq">{{ formatPrice(pos.liquidationPrice) }}</td>
            <td><TradingPnlDisplay :value="pos.realizedPnl" :digits="2" size="sm" /></td>
            <td>
              <UiAppButton variant="ghost" size="sm" class="row-action" @click="close(pos)">
                {{ t('futures.positions.close') }}
              </UiAppButton>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </UiAppPanel>
</template>

<style scoped>
.positions-panel {
  height: 100%;
}

.pnl-summary {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  font-size: var(--text-caption);
}

.pnl-label {
  color: var(--color-text-muted);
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

.pos-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-caption);
}

.pos-table th {
  text-align: right;
  font-weight: 400;
  font-size: var(--text-label);
  color: var(--color-text-muted);
  padding: var(--space-2) var(--space-3);
  background: var(--color-surface-input);
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
}

.pos-table th:first-child,
.pos-table td:first-child {
  text-align: left;
}

.pos-table td {
  text-align: right;
  padding: var(--space-2) var(--space-3);
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.pos-table td:last-child,
.pos-table th:last-child {
  position: sticky;
  right: 0;
  background: var(--color-surface);
}

.pos-table tbody tr:hover {
  background: var(--color-surface-hover);
}

.pos-table tbody tr:last-child td {
  border-bottom: none;
}

.cell-symbol {
  color: var(--color-text-primary) !important;
  font-weight: 600;
}

.side-long {
  color: var(--color-positive) !important;
}

.side-short {
  color: var(--color-negative) !important;
}

.mode-tag {
  font-size: var(--text-label);
  color: var(--color-text-muted);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-chip);
  padding: 0 var(--space-1);
  margin-left: var(--space-1);
  font-family: var(--font-base);
}

.liq {
  color: var(--color-warning) !important;
}

/* 行内操作：ghost 按钮，hover 才显危险语义 */
.row-action:hover:not(:disabled) {
  color: var(--color-negative);
}
</style>
