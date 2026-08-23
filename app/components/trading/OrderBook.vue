<script setup lang="ts">
import { computed } from 'vue'
import { formatAmount, formatPrice } from '@/utils/format'
import { priceStepLabel } from '@/utils/precision'
import { useOrderBook } from '@/composables/useOrderBook'
import type { OrderBook, OrderBookItem } from '@/types/market'
import type { OrderSide } from '@/types/order'

const { t } = useI18n()

const props = defineProps<{
  orderBook: OrderBook
  lastPrice: number | null
  isUp: boolean
  loading: boolean
  /** 合约场景传入标记价，中间区域显示「最新 + 标记」两行 */
  markPrice?: number | null
}>()

const emit = defineEmits<{
  (e: 'price-click', payload: { price: number; side: OrderSide; precision: number }): void
}>()

const {
  mode,
  view,
  precision,
  bookBodyEl,
  PRICE_OPTIONS,
  displayAsks,
  displayBids,
  depthPct,
  priceDigits,
} = useOrderBook(computed(() => props.orderBook), computed(() => props.markPrice))

function displayValue(item: OrderBookItem): string {
  return view.value === 'amount' ? formatAmount(item.amount, 3) : formatAmount(item.total, 3)
}

function onAskClick(price: number) {
  emit('price-click', { price, side: 'sell', precision: precision.value })
}

function onBidClick(price: number) {
  emit('price-click', { price, side: 'buy', precision: precision.value })
}
</script>

<template>
  <section class="orderbook-panel">
    <div class="panel-head">
      <h2 class="panel-title">{{ t('trading.orderBook') }}</h2>
      <div class="head-tools">
        <div class="precision-toggle">
          <button
            v-for="d in PRICE_OPTIONS"
            :key="d"
            type="button"
            :class="{ active: precision === d }"
            @click="precision = d"
          >
            {{ priceStepLabel(d) }}
          </button>
        </div>
        <div class="view-toggle">
          <button type="button" :class="{ active: view === 'amount' }" @click="view = 'amount'">
            {{ t('trading.amount') }}
          </button>
<button type="button" :class="{ active: view === 'total' }" @click="view = 'total'">
            {{ t('trading.total') }}
          </button>
        </div>
      </div>
    </div>

    <div class="mode-row">
      <button type="button" :class="{ active: mode === 'all' }" @click="mode = 'all'">{{ t('trading.all') }}</button>
      <button type="button" :class="{ active: mode === 'asks' }" @click="mode = 'asks'">
        {{ t('trading.asks') }}
      </button>
      <button type="button" :class="{ active: mode === 'bids' }" @click="mode = 'bids'">
        {{ t('trading.bids') }}
      </button>
    </div>

    <div class="col-head">
      <span>{{ t('trading.price') }}(USDT)</span>
      <span>{{ view === 'amount' ? t('trading.amount') + '(BTC)' : t('trading.total') + '(USDT)' }}</span>
      <span>{{ t('trading.sum') }}</span>
    </div>

    <div ref="bookBodyEl" class="book-body" :class="`mode-${mode}`">
      <div v-if="loading && orderBook.asks.length === 0" class="book-state">
        <span class="spinner"></span>
        <span>{{ t('trading.loadingOrderBook') }}</span>
      </div>

      <div v-else-if="!loading && orderBook.asks.length === 0" class="book-state">
        <span>{{ t('trading.noOrderBook') }}</span>
      </div>

      <template v-else>
        <div v-if="mode !== 'bids'" class="asks">
          <!-- 盘口每轮全量刷新、无稳定身份，索引用 key 避免整表 DOM 重建 -->
          <div
            v-for="(item, index) in displayAsks"
            :key="`ask-${index}`"
            class="book-row"
            @click="onAskClick(item.price)"
          >
            <span class="depth-bar sell" :style="{ width: depthPct(item.total) }"></span>
            <span class="cell price sell">{{ formatPrice(item.price, priceDigits) }}</span>
            <span class="cell">{{ displayValue(item) }}</span>
            <span class="cell total">{{ formatAmount(item.total, 3) }}</span>
          </div>
        </div>

        <div v-if="mode === 'all'" class="mid-price">
          <div class="mid-row">
            <span :class="isUp ? 'up' : 'down'">
              {{ lastPrice !== null ? formatPrice(lastPrice, priceDigits) : '--' }}
            </span>
            <span class="mid-hint">{{ t('trading.last') }}</span>
          </div>
          <div v-if="markPrice != null" class="mid-row">
            <span :class="isUp ? 'up' : 'down'">
              {{ formatPrice(markPrice, priceDigits) }}
            </span>
            <span class="mid-hint">{{ t('trading.mark') }}</span>
          </div>
        </div>

        <div v-if="mode !== 'asks'" class="bids">
          <div
            v-for="(item, index) in displayBids"
            :key="`bid-${index}`"
            class="book-row"
            @click="onBidClick(item.price)"
          >
            <span class="depth-bar buy" :style="{ width: depthPct(item.total) }"></span>
            <span class="cell price buy">{{ formatPrice(item.price, priceDigits) }}</span>
            <span class="cell">{{ displayValue(item) }}</span>
            <span class="cell total">{{ formatAmount(item.total, 3) }}</span>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.orderbook-panel {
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

.head-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.precision-toggle {
  display: flex;
  gap: 2px;
}

.precision-toggle button {
  border: none;
  background: transparent;
  color: var(--color-text-tertiary);
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
}

.precision-toggle button.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
  font-weight: 600;
}

.view-toggle {
  display: flex;
  gap: 2px;
}

.view-toggle button {
  border: none;
  background: transparent;
  color: var(--color-text-tertiary);
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
}

.view-toggle button.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.mode-row {
  display: flex;
  gap: 4px;
  padding: 6px 12px 0;
  flex: 0 0 auto;
}

.mode-row button {
  border: none;
  background: transparent;
  color: var(--color-text-tertiary);
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 4px;
  cursor: pointer;
}

.mode-row button:hover {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.mode-row button.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
  font-weight: 600;
}

.col-head {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  padding: 6px 12px;
  font-size: 11px;
  color: var(--color-text-tertiary);
  border-bottom: 1px solid var(--color-border);
  flex: 0 0 auto;
}

.book-body {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.book-state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--color-text-secondary);
  font-size: 13px;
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

/* 各视图下买卖块占满剩余高度，行拉伸填满面板、无空余 */
.asks,
.bids {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-height: 0;
}

.book-row {
  flex: 1 1 26px;
  min-height: 26px;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  align-items: center;
  padding: 0 12px;
  position: relative;
  cursor: pointer;
  font-size: 12px;
  line-height: 26px;
  overflow: hidden;
}

.book-row:hover {
  background: var(--color-bg-hover);
}

.depth-bar {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  opacity: 0.14;
  pointer-events: none;
}

.depth-bar.sell {
  background: var(--color-down);
}

.depth-bar.buy {
  background: var(--color-up);
}

.cell {
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  text-align: right;
  white-space: nowrap;
}

.cell.price {
  text-align: left;
}

.cell.total {
  color: var(--color-text-tertiary);
}

.price.sell {
  color: var(--color-down);
}

.price.buy {
  color: var(--color-up);
}

.mid-price {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 2px 12px;
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
  cursor: default;
}

.mid-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 600;
  line-height: 19px;
}

.mid-hint {
  font-family: var(--font-base);
  font-size: 11px;
  color: var(--color-text-tertiary);
  font-weight: 400;
}

.up {
  color: var(--color-up);
}

.down {
  color: var(--color-down);
}
</style>

