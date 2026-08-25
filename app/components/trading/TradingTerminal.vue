<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTradingStore } from '@/stores/trading'
import { useFuturesStore } from '@/stores/futures'
import { DEFAULT_SYMBOL, splitSymbol } from '@/utils/constants'
import MarketHeader from '@/components/trading/MarketHeader.vue'
import KlineChart from '@/components/trading/KlineChart.vue'
import OrderBook from '@/components/trading/OrderBook.vue'
import OrderForm from '@/components/trading/OrderForm.vue'
import OrderHistory from '@/components/trading/OrderHistory.vue'
import RecentTrades from '@/components/trading/RecentTrades.vue'
import FuturesOrderForm from '@/components/futures/OrderForm.vue'
import PositionPanel from '@/components/futures/PositionPanel.vue'
import AppError from '@/components/common/AppError.vue'
import type { Market } from '@/types/market'
import type { OrderSide } from '@/types/order'

const props = defineProps<{
  market: Market
  symbol?: string
}>()

const spotStore = useTradingStore()
const futuresStore = useFuturesStore()

const activeStore = computed(() => (props.market === 'spot' ? spotStore : futuresStore))
const baseAsset = computed(() => splitSymbol(props.symbol ?? DEFAULT_SYMBOL).base)

const spotFormRef = ref<InstanceType<typeof OrderForm> | null>(null)
const futuresFormRef = ref<InstanceType<typeof FuturesOrderForm> | null>(null)

function onOrderBookPriceClick(payload: { price: number; side: OrderSide; precision: number }) {
  if (props.market === 'spot') {
    spotFormRef.value?.fillPrice(payload.price, payload.side, payload.precision)
  } else {
    futuresFormRef.value?.fillPrice(payload.price, payload.side, payload.precision)
  }
}

function onMarketChanged() {
  // 路由参数驱动数据层：store 为单例，切换交易对时先同步 symbol 再重建数据流
  const symbol = props.symbol ?? DEFAULT_SYMBOL
  spotStore.switchSymbol(symbol)
  futuresStore.switchSymbol(symbol)
  spotStore.stopPolling()
  futuresStore.stopPolling()
  if (props.market === 'spot') {
    void spotStore.init()
  } else {
    void futuresStore.init()
  }
}

onMounted(onMarketChanged)
watch(() => props.market, onMarketChanged)

onBeforeUnmount(() => {
  spotStore.stopPolling()
  futuresStore.stopPolling()
})
</script>

<template>
  <div class="terminal-page">
    <MarketHeader
      :market="market"
      :symbol="props.symbol ?? DEFAULT_SYMBOL"
      :ticker="activeStore.ticker"
      :is-up="activeStore.isUp"
      :mark-price="market === 'futures' ? futuresStore.markPrice : undefined"
      :index-price="market === 'futures' ? futuresStore.indexPrice : undefined"
      :funding-rate="market === 'futures' ? futuresStore.fundingRate : undefined"
      :next-funding-time="market === 'futures' ? futuresStore.nextFundingTime : undefined"
    />

    <AppError
      v-if="activeStore.hasError"
      class="terminal-error"
      :text="$t('trading.loadError')"
      @retry="onMarketChanged"
    />

    <div class="main-grid">
      <div class="col chart-col">
        <KlineChart
          :klines="activeStore.klines"
          :loading="activeStore.loadingKlines"
          :interval="activeStore.klineInterval"
          @interval-change="activeStore.fetchKlines"
        />
      </div>

      <div class="col book-col">
        <OrderBook
          :order-book="activeStore.orderBook"
          :last-price="activeStore.lastPrice"
          :is-up="activeStore.isUp"
          :loading="activeStore.loadingOrderBook"
          :mark-price="market === 'futures' ? futuresStore.markPrice : undefined"
          @price-click="onOrderBookPriceClick"
        />
        <RecentTrades
          class="trades-slot"
          :trades="activeStore.recentTrades"
          :last-price="activeStore.lastPrice"
          :loading="activeStore.loadingOrderBook"
          :base-asset="baseAsset"
        />
      </div>

      <div class="col form-col">
        <OrderForm v-if="market === 'spot'" ref="spotFormRef" class="form-slot" />
        <FuturesOrderForm v-else ref="futuresFormRef" class="form-slot" />
      </div>
    </div>

    <div v-if="market === 'futures'" class="positions-row">
      <PositionPanel
        :positions="futuresStore.positions"
        :loading="futuresStore.loadingOrders"
        :session-realized-pnl="futuresStore.sessionRealizedPnl"
        @close-position="futuresStore.closePosition"
      />
    </div>

    <div class="history-row">
      <OrderHistory
        :open-orders="activeStore.openOrders"
        :history-orders="activeStore.historyOrders"
        :history-trades="activeStore.historyTrades"
        :loading="activeStore.loadingOrders"
        @cancel-order="activeStore.cancelOrder"
      />
    </div>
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

.form-slot,
.trades-slot {
  flex: 1 1 auto;
  min-height: 0;
}

.trades-slot {
  flex: 0 0 auto;
  height: clamp(140px, 18vh, 200px);
}

.positions-row {
  flex: 0 0 auto;
  height: clamp(150px, 20vh, 220px);
  min-height: 0;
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

  .positions-row,
  .history-row {
    height: auto;
    max-height: none;
  }
}
</style>
