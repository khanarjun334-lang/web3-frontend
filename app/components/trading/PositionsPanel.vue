<script setup lang="ts">
import { computed } from 'vue'
import { Layers } from '@lucide/vue'
import { formatAmount, formatPrice, formatPercent } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import type { FuturesPosition } from '@/types/futures'

/**
 * 合约仓位表（参考币安 U 本位）。
 * 后端未实现：始终呈现空态 + 开仓引导；列结构/着色规则已按产品契约完成。
 */
const props = defineProps<{
  positions: FuturesPosition[]
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'close-position', position: FuturesPosition): void
  (e: 'go-trade'): void
}>()

const { t } = useI18n()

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

const isEmpty = computed(() => !props.loading && props.positions.length === 0)
</script>

<template>
  <div class="positions-wrap">
    <!-- 加载态 -->
    <div v-if="loading" class="pos-skeleton" aria-hidden="true">
      <AppSkeleton v-for="n in 2" :key="n" variant="rect" width="100%" height="36px" />
    </div>

    <!-- 空态：方向性引导 -->
    <AppEmpty v-else-if="isEmpty" :icon="Layers" :text="t('futures.noPositions')">
      <template #actions>
        <AppButton variant="ghost" size="sm" @click="emit('go-trade')">
          {{ t('futures.goOpen') }}
        </AppButton>
      </template>
    </AppEmpty>

    <!-- 仓位表 -->
    <div v-else class="pos-scroll">
      <table class="pos-table">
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
              <span class="pos-symbol font-num">{{ p.symbol }}</span>
              <span class="pos-leverage">{{ p.leverage }}x · {{ p.marginMode === 'cross' ? t('futures.cross') : t('futures.isolated') }}</span>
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
  </div>
</template>

<style scoped>
.positions-wrap {
  min-height: 0;
}

.pos-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
}

.pos-scroll {
  overflow-x: auto;
}

.pos-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
  min-width: 760px;
}

.pos-table th {
  text-align: left;
  padding: var(--space-2) var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--text-caption);
  font-weight: 600;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.pos-table td {
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}

.pos-table .num { text-align: right; }
.pos-table .action { text-align: right; }

.pos-symbol {
  color: var(--color-text-primary);
  font-weight: 600;
}

.pos-leverage {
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
.neutral { color: var(--color-text-muted); }
</style>
