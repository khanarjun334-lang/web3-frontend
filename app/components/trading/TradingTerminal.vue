<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTradingStore } from '@/stores/trading'
import { DEFAULT_SYMBOL, splitSymbol } from '@/utils/constants'
import MarketHeader from '@/components/trading/MarketHeader.vue'
import KlineChart from '@/components/trading/KlineChart.vue'
import OrderBook from '@/components/trading/OrderBook.vue'
import OrderForm from '@/components/trading/OrderForm.vue'
import OrderHistory from '@/components/trading/OrderHistory.vue'
import RecentTrades from '@/components/trading/RecentTrades.vue'
import AppError from '@/components/common/AppError.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import type { OrderSide } from '@/types/order'

const props = defineProps<{
  symbol?: string
}>()

const store = useTradingStore()
const baseAsset = computed(() => splitSymbol(props.symbol ?? DEFAULT_SYMBOL).base)
const quoteAsset = computed(() => splitSymbol(props.symbol ?? DEFAULT_SYMBOL).quote)

const formRef = ref<InstanceType<typeof OrderForm> | null>(null)

function onOrderBookPriceClick(payload: { price: number; side: OrderSide; precision: number }) {
  formRef.value?.fillPrice(payload.price, payload.side, payload.precision)
}

/** 撤销全部未成交委托：应用内确认对话框（替代原生 confirm） */
const cancelAllConfirm = ref(false)
const cancellingAll = ref(false)

function onCancelAll() {
  if (store.openOrders.length === 0) return
  cancelAllConfirm.value = true
}

async function onCancelAllConfirmed() {
  cancellingAll.value = true
  try {
    await store.cancelAllOrders()
  } finally {
    cancellingAll.value = false
    cancelAllConfirm.value = false
  }
}

function onMarketChanged() {
  const next = props.symbol ?? DEFAULT_SYMBOL
  // 路由参数驱动数据层：store 为单例，切换交易对时先同步 symbol 再重建数据流
  // switchSymbol 内部已 stopPolling，此处不再重复调用；marketStream 内部对
  // ticker/orderbook/trades/K线均有 symbol/seq 守卫，旧 symbol 在途响应会被丢弃
  store.switchSymbol(next)
  void store.init().catch(() => {
    // init 内部已处理 error 状态，此处仅避免未捕获 rejection
  })
}

onMounted(onMarketChanged)
watch(
  () => props.symbol,
  (next, prev) => {
    if (next !== prev) onMarketChanged()
  },
)

onBeforeUnmount(() => {
  store.stopPolling()
})
</script>

<template>
  <div class="terminal-page">
    <MarketHeader
      :symbol="props.symbol ?? DEFAULT_SYMBOL"
      :ticker="store.ticker"
      :is-up="store.isUp"
    />

    <AppError
      v-if="store.hasError"
      class="terminal-error"
      :text="$t('trading.loadError')"
      @retry="onMarketChanged"
    />

    <div class="main-grid">
      <div class="col chart-col">
        <KlineChart
          :klines="store.klines"
          :loading="store.loadingKlines"
          :interval="store.klineInterval"
          :data-version="store.klineVersion"
          @interval-change="store.fetchKlines"
        />
      </div>

      <div class="col book-col">
        <OrderBook
          class="book-slot"
          :order-book="store.orderBook"
          :last-price="store.lastPrice"
          :is-up="store.isUp"
          :loading="store.loadingOrderBook"
          @price-click="onOrderBookPriceClick"
        />
        <RecentTrades
          class="trades-slot"
          :trades="store.recentTrades"
          :last-price="store.lastPrice"
          :loading="false"
          :base-asset="baseAsset"
        />
      </div>

      <div class="col form-col">
        <OrderForm ref="formRef" class="form-slot" />
      </div>
    </div>

    <div class="history-row">
      <OrderHistory
        :open-orders="store.openOrders"
        :history-orders="store.historyOrders"
        :history-trades="store.historyTrades"
        :loading="store.loadingOrders"
        :cancelling-all="cancellingAll"
        :base-asset="baseAsset"
        :quote-asset="quoteAsset"
        @cancel-order="store.cancelOrder"
        @cancel-all="onCancelAll"
      />
    </div>

    <AppConfirmDialog
      :open="cancelAllConfirm"
      :title="$t('trading.orders.cancelAll')"
      :description="$t('trading.orders.cancelAllConfirm')"
      :confirm-text="$t('trading.orders.cancelAll')"
      :loading="cancellingAll"
      @confirm="onCancelAllConfirmed"
      @cancel="cancelAllConfirm = false"
    />
  </div>
</template>

<style scoped>
.terminal-page {
  min-height: 100dvh;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 1px;
  box-sizing: border-box;
  background: var(--color-bg);
}

.terminal-error {
  flex: 0 0 auto;
  margin: var(--space-2) var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-panel);
  background: var(--color-negative-soft);
  border: 1px solid var(--color-negative);
  color: var(--color-text-secondary);
}

.main-grid {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  gap: 1px;
  grid-template-columns:
    minmax(0, 1.8fr)
    clamp(220px, 16vw, 300px)
    clamp(240px, 18vw, 340px);
  grid-template-rows: minmax(0, 1fr);
  align-items: stretch;
}

.col {
  min-width: 0;
  min-height: 0;
}

.book-col {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-height: 0;
}

/* 订单簿以零基准弹性填充剩余空间：
 * 高度完全由父容器决定，行数误测时多余内容只会被裁剪，
 * 不会反向撑高列/页面（消除内容↔测量反馈循环） */
.book-slot {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}

.form-slot,
.trades-slot {
  flex: 1 1 auto;
  min-height: 0;
}

.trades-slot {
  flex: 0 0 auto;
  height: clamp(140px, 18vh, 200px);
}

.history-row {
  flex: 0 0 auto;
  height: clamp(170px, 22vh, 240px);
  min-height: 0;
}

@media (max-width: 1279px) {
  .main-grid {
    grid-template-columns: minmax(0, 1fr) clamp(240px, 30vw, 340px);
    grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
  }

  .chart-col {
    grid-column: 1;
    grid-row: 1;
  }

  .form-col {
    grid-column: 2;
    grid-row: 1;
  }

  .book-col {
    grid-column: 1 / -1;
    grid-row: 2;
    flex-direction: row;
  }

  .book-col > * {
    flex: 1 1 50%;
    min-width: 0;
    height: 100%;
    min-height: 0;
  }
}

@media (max-width: 700px) {
  .terminal-page {
    height: auto;
    min-height: auto;
    overflow: visible;
    padding: 1px;
  }

  .main-grid {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: none;
  }

  .chart-col {
    grid-column: auto;
    grid-row: auto;
    order: 1;
    /* 移动端 height:auto 后父无高度，absolute canvas 会塌到 0，给固定最小高度 */
    min-height: 340px;
  }

  .chart-col :deep(.kline-panel) {
    min-height: 320px;
  }

  .book-col {
    grid-column: auto;
    grid-row: auto;
    order: 2;
    flex-direction: column;
  }

  .book-col > * {
    flex: 1 1 auto;
    height: auto;
  }

  .form-col {
    grid-column: auto;
    grid-row: auto;
    order: 3;
  }

  .history-row {
    height: auto;
    max-height: none;
  }
}
</style>
