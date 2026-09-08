<script setup lang="ts">
import { computed } from 'vue'
import { Inbox, Loader2 } from '@lucide/vue'
import { formatPrice } from '@/utils/format'
import AppEmpty from '@/components/common/AppEmpty.vue'
import { priceStepLabel } from '@/utils/precision'
import { splitSymbol } from '@/utils/constants'
import { useOrderBook } from '@/composables/useOrderBook'
import { usePriceFlash } from '@/composables/usePriceFlash'
import type { OrderBook } from '@/types/market'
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
  maxTotal,
  priceDigits,
} = useOrderBook(computed(() => props.orderBook), computed(() => props.markPrice))

const baseAsset = computed(() => splitSymbol(props.orderBook.symbol).base)

/* ---------- 分段控件选项（AppToggle 字符串值适配） ---------- */
const modeOptions = computed(() => [
  { value: 'all', label: t('trading.all') },
  { value: 'asks', label: t('trading.asks') },
  { value: 'bids', label: t('trading.bids') },
])

const viewOptions = computed(() => [
  { value: 'amount', label: t('trading.amount') },
  { value: 'total', label: t('trading.total') },
])

const precisionOptions = computed(() =>
  PRICE_OPTIONS.map((d) => ({ value: String(d), label: priceStepLabel(d) })),
)

const modeValue = computed({
  get: () => mode.value,
  set: (v: string) => (mode.value = v as typeof mode.value),
})

const viewValue = computed({
  get: () => view.value,
  set: (v: string) => (view.value = v as typeof view.value),
})

const precisionValue = computed({
  get: () => String(precision.value),
  set: (v: string) => (precision.value = Number(v)),
})

/* ---------- 实时价格 flash（仅 CSS class，无 JS 动画实例） ---------- */
const { flash: lastFlash } = usePriceFlash(computed(() => props.lastPrice))
const { flash: markFlash } = usePriceFlash(computed(() => props.markPrice ?? null))

function onAskClick(price: number) {
  emit('price-click', { price, side: 'sell', precision: precision.value })
}

function onBidClick(price: number) {
  emit('price-click', { price, side: 'buy', precision: precision.value })
}
</script>

<template>
  <UiAppPanel class="orderbook-panel" :title="t('trading.orderBook')" flush>
    <template #actions>
      <UiAppToggle
        v-model="modeValue"
        size="xs"
        :options="modeOptions"
        :aria-label="t('trading.side')"
      />
    </template>

    <!-- 工具行：精度 | 数量/累计 -->
    <div class="book-toolbar">
      <UiAppToggle
        v-model="precisionValue"
        size="xs"
        :options="precisionOptions"
        :aria-label="t('trading.price')"
      />
      <span class="toolbar-spacer"></span>
      <UiAppToggle
        v-model="viewValue"
        size="xs"
        :options="viewOptions"
        :aria-label="t('trading.amount')"
      />
    </div>

    <div class="col-head">
      <span class="head-price">{{ t('trading.price') }}(USDT)</span>
      <span class="head-amount">{{ view === 'amount' ? `${t('trading.amount')}(${baseAsset})` : `${t('trading.total')}(USDT)` }}</span>
      <span class="head-total">{{ t('trading.sum') }}</span>
    </div>

    <div ref="bookBodyEl" class="book-body" :class="`mode-${mode}`">
      <!-- 加载态：居中 spinner，不模拟盘口行 -->
      <div v-if="loading && orderBook.asks.length === 0 && orderBook.bids.length === 0" class="book-loading" aria-hidden="true">
        <Loader2 class="spin-icon" :size="24" aria-hidden="true" />
        <span class="loading-text">{{ t('trading.loadingOrderBook') }}</span>
      </div>

      <AppEmpty v-else-if="!loading && orderBook.asks.length === 0 && orderBook.bids.length === 0" :icon="Inbox" :text="t('trading.noOrderBook')" />

      <template v-else>
        <div v-if="mode !== 'bids'" class="asks">
          <!-- 盘口每轮全量刷新、无稳定身份，索引用 key 避免整表 DOM 重建；
               v-memo 按行值缓存：后端返回全新对象但价格/数量未变的行直接跳过 patch
               （值不变的行占多数时，1Hz 全量刷新的 patch 成本趋近于零）；
               行不位移不缩放，深度条 transform + 行背景 flash 表达数据变化 -->
          <TradingOrderBookRow
            v-for="(item, index) in displayAsks"
            :key="`ask-${index}`"
            :item="item"
            :view="view"
            :price-digits="priceDigits"
            :max-total="maxTotal"
            side="sell"
            v-memo="[item.price, item.amount, item.total, maxTotal, view, priceDigits]"
            @click="onAskClick(item.price)"
          />
        </div>

        <div v-if="mode === 'all'" class="mid-price">
          <div class="mid-row primary-row">
            <span class="mid-value font-num" :class="[isUp ? 'up' : 'down', lastFlash]">
              {{ lastPrice !== null ? formatPrice(lastPrice, priceDigits) : '--' }}
            </span>
            <span class="mid-hint">{{ t('trading.last') }}</span>
          </div>
          <div v-if="markPrice != null" class="mid-row">
            <span class="mid-value font-num secondary" :class="[isUp ? 'up' : 'down', markFlash]">
              {{ formatPrice(markPrice, priceDigits) }}
            </span>
            <span class="mid-hint">{{ t('trading.mark') }}</span>
          </div>
        </div>

        <div v-if="mode !== 'asks'" class="bids">
          <TradingOrderBookRow
            v-for="(item, index) in displayBids"
            :key="`bid-${index}`"
            :item="item"
            :view="view"
            :price-digits="priceDigits"
            :max-total="maxTotal"
            side="buy"
            v-memo="[item.price, item.amount, item.total, maxTotal, view, priceDigits]"
            @click="onBidClick(item.price)"
          />
        </div>

        <!-- 剩余空间全部沉到底部：买卖盘行高不足时不在中段留空隙 -->
        <div class="body-spacer" aria-hidden="true"></div>
      </template>
    </div>
  </UiAppPanel>
</template>

<style scoped>
.orderbook-panel {
  height: 100%;
  min-height: 0;
}

/* 让 panel-body 成为 flex 容器，book-body 才能填满整个面板高度 */
.orderbook-panel :deep(.panel-body) {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ---------- 工具行 ---------- */
.book-toolbar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.toolbar-spacer {
  flex: 1 1 auto;
}

/* ---------- 表头 ---------- */
.col-head {
  display: grid;
  grid-template-columns: minmax(82px, 1.1fr) minmax(62px, 1fr) minmax(54px, 0.9fr);
  gap: 0 var(--space-2);
  padding: var(--space-1) var(--space-3);
  font-size: var(--text-label);
  color: var(--color-text-muted);
  border-bottom: 1px solid var(--color-border);
}

.col-head span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.col-head .head-amount,
.col-head .head-total {
  text-align: right;
}

/* ---------- 盘口主体 ---------- */
.book-body {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.book-loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  z-index: 1;
}

.spin-icon {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.book-state {
  color: var(--color-text-secondary);
  font-size: var(--text-sm);
}

/* 买卖盘按内容自适应高度（行数由 useOrderBook 按容器高度计算），
 * 不再各占一半弹性高度——数据行不足时剩余空间沉到底部 spacer，
 * 避免卖盘与中间价、买盘尾部出现空隙 */
.asks,
.bids {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  min-height: 0;
  overflow: hidden;
}

.body-spacer {
  flex: 1 1 auto;
  min-height: 0;
}

/* ---------- 中间价区 ---------- */
.mid-price {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: var(--space-1) var(--space-3);
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
  cursor: default;
}

.mid-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  line-height: 19px;
}

.mid-value {
  font-size: var(--text-h3);
  font-weight: 700;
}

.mid-value.secondary {
  font-size: var(--text-sm);
  font-weight: 600;
}

.mid-hint {
  font-family: var(--font-base);
  font-size: var(--text-label);
  color: var(--color-text-muted);
  font-weight: 400;
}

.up {
  color: var(--color-positive) !important;
}

.down {
  color: var(--color-negative) !important;
}
</style>
