<script setup lang="ts">
import { computed } from 'vue'
import { formatAmount, formatPrice } from '@/utils/format'
import { priceDigitsFor } from '@/utils/precision'
import type { Trade } from '@/types/trading'

const props = defineProps<{
  trades: Trade[]
  lastPrice: number | null
}>()

const { t } = useI18n()

const priceDigits = computed(() => priceDigitsFor(props.lastPrice))

function timeOf(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
</script>

<template>
  <section class="recent-trades-panel">
    <div class="panel-head">
      <h2 class="panel-title">{{ t('trading.recentTrades') }}</h2>
      <span class="live-tag">LIVE</span>
    </div>

    <div class="col-head">
      <span>{{ t('trading.price') }}(USDT)</span>
      <span>{{ t('trading.amountLabel') }}(BTC)</span>
      <span>{{ t('trading.time') }}</span>
      <span>{{ t('trading.side') }}</span>
    </div>

    <div class="trades-body">
      <div v-if="trades.length === 0" class="trades-state">
        <span>{{ t('trading.noTrades') }}</span>
      </div>
      <div v-else class="trades-list">
        <div v-for="trade in trades" :key="trade.id" class="trade-row" :class="trade.side">
          <span class="cell price">{{ formatPrice(trade.price, priceDigits) }}</span>
          <span class="cell">{{ formatAmount(trade.amount, 3) }}</span>
          <span class="cell time">{{ timeOf(trade.time) }}</span>
          <span class="cell side">{{ trade.side === 'buy' ? t('trading.buySide') : t('trading.sellSide') }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.recent-trades-panel {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--color-border);
  flex: 0 0 auto;
}

.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.live-tag {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--color-up);
  border: 1px solid var(--color-up);
  border-radius: 3px;
  padding: 1px 5px;
  animation: pulse 1.6s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.35;
  }
}

.col-head {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr 1fr;
  padding: 6px 12px;
  font-size: 11px;
  color: var(--color-text-tertiary);
  border-bottom: 1px solid var(--color-border);
  flex: 0 0 auto;
}

.trades-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.trades-list {
  display: flex;
  flex-direction: column;
}

.trade-row {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr 1fr;
  padding: 3px 12px;
  font-size: 12px;
  line-height: 20px;
}

.trade-row:hover {
  background: var(--color-bg-hover);
}

.trade-row.buy .cell.price,
.trade-row.buy .cell.side {
  color: var(--color-up);
}

.trade-row.sell .cell.price,
.trade-row.sell .cell.side {
  color: var(--color-down);
}

.cell {
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  text-align: right;
  white-space: nowrap;
}

.cell.time {
  color: var(--color-text-tertiary);
  font-size: 11px;
}

.cell.side {
  font-size: 11px;
}

.trades-state {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 0;
  color: var(--color-text-secondary);
  font-size: 13px;
  flex: 1 1 auto;
}
</style>
