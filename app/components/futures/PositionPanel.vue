<script setup lang="ts">
import { computed } from 'vue'
import { formatAmount, formatPrice } from '@/utils/format'
import type { Position } from '@/types/position'

const props = defineProps<{
  positions: Position[]
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'close-position', positionId: string): void
}>()

const { t } = useI18n()

const positionsPnl = computed(() => props.positions.reduce((sum, p) => sum + p.unrealizedPnl, 0))

function close(pos: Position) {
  emit('close-position', pos.id)
}

function signed(n: number, digits = 2): string {
  return `${n >= 0 ? '+' : ''}${formatAmount(n, digits)}`
}
</script>

<template>
  <section class="positions-panel">
    <div class="panel-head">
      <h3 class="panel-title">{{ t('futures.positions.title') }}</h3>
      <div class="pnl-summary">
        <span class="pnl-label">{{ t('futures.positions.totalPnl') }}</span>
        <span class="pnl-value" :class="positionsPnl >= 0 ? 'up' : 'down'">
          {{ signed(positionsPnl) }} USDT
        </span>
      </div>
    </div>

    <div v-if="loading" class="positions-state">
      <span class="spinner"></span>
      <span>{{ t('futures.positions.loading') }}</span>
    </div>

    <div v-else-if="positions.length === 0" class="positions-state">
      <span>{{ t('futures.positions.empty') }}</span>
    </div>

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
            <td>{{ pos.symbol }}</td>
            <td :class="pos.side === 'long' ? 'side-buy' : 'side-sell'">
              {{ pos.side === 'long' ? t('futures.positions.long') : t('futures.positions.short') }}
              <span class="mode-tag">{{ pos.marginMode === 'isolated' ? t('futures.positions.isolated') : t('futures.positions.cross') }}</span>
            </td>
            <td>{{ formatAmount(pos.size, 4) }} BTC</td>
            <td>{{ formatPrice(pos.entryPrice) }}</td>
            <td>{{ formatPrice(pos.markPrice) }}</td>
            <td>{{ pos.leverage }}x</td>
            <td>{{ formatAmount(pos.margin, 2) }}</td>
            <td :class="pos.unrealizedPnl >= 0 ? 'up' : 'down'">
              {{ signed(pos.unrealizedPnl) }}
            </td>
            <td :class="pos.unrealizedPnlPercent >= 0 ? 'up' : 'down'">
              {{ signed(pos.unrealizedPnlPercent) }}%
            </td>
            <td class="danger">{{ formatPrice(pos.liquidationPrice) }}</td>
            <td :class="pos.realizedPnl >= 0 ? 'up' : 'down'">
              {{ signed(pos.realizedPnl) }}
            </td>
            <td>
              <button type="button" class="close-btn" @click="close(pos)">{{ t('futures.positions.close') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.positions-panel {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  border-bottom: 1px solid var(--color-border);
  flex: 0 0 auto;
}

.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  padding: 12px 0;
}

.pnl-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.pnl-label {
  color: var(--color-text-tertiary);
}

.pnl-value {
  font-family: var(--font-mono);
  font-weight: 600;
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

.positions-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px 0;
  color: var(--color-text-secondary);
  font-size: 13px;
  flex: 1 1 auto;
  min-height: 0;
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

.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

.pos-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.pos-table th {
  text-align: right;
  font-weight: 400;
  font-size: 12px;
  color: var(--color-text-tertiary);
  padding: 8px 14px;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.pos-table th:first-child,
.pos-table td:first-child {
  text-align: left;
}

.pos-table td {
  text-align: right;
  padding: 8px 14px;
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.pos-table tbody tr:hover {
  background: var(--color-bg-hover);
}

.pos-table tbody tr:last-child td {
  border-bottom: none;
}

.side-buy {
  color: var(--color-up);
}

.side-sell {
  color: var(--color-down);
}

.mode-tag {
  font-size: 10px;
  color: var(--color-text-tertiary);
  border: 1px solid var(--color-border-strong);
  border-radius: 3px;
  padding: 0 4px;
  margin-left: 4px;
}

.close-btn {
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

.close-btn:hover {
  border-color: var(--color-up);
  color: var(--color-up);
}
</style>
