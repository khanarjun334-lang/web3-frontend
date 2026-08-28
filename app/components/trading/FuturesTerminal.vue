<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useFuturesStore } from '@/stores/futures'
import { getNextFundingTime } from '@/api/futures'
import { DEFAULT_SYMBOL, splitSymbol } from '@/utils/constants'
import MarketHeader from '@/components/trading/MarketHeader.vue'
import KlineChart from '@/components/trading/KlineChart.vue'
import OrderBook from '@/components/trading/OrderBook.vue'
import RecentTrades from '@/components/trading/RecentTrades.vue'
import FuturesOrderForm from '@/components/trading/FuturesOrderForm.vue'
import FuturesBottomPanel from '@/components/futures/FuturesBottomPanel.vue'
import AppError from '@/components/common/AppError.vue'
import type { OrderSide } from '@/types/order'

/**
 * 合约终端（参考币安/OKX U 本位布局）：
 * MarketHeader(资金费率/标记价/倒计时) → 三栏（Chart | 盘口+成交 | 下单面板）→ 仓位带。
 * 公开行情走真实数据流；仓位/下单为契约占位（后端未实现）。
 */
const props = defineProps<{
  symbol?: string
}>()

const store = useFuturesStore()
const baseAsset = computed(() => splitSymbol(props.symbol ?? DEFAULT_SYMBOL).base)
const quoteAsset = computed(() => splitSymbol(props.symbol ?? DEFAULT_SYMBOL).quote)

const formRef = ref<InstanceType<typeof FuturesOrderForm> | null>(null)

function onOrderBookPriceClick(payload: { price: number; side: OrderSide; precision: number }) {
  formRef.value?.fillPrice(payload.price, payload.precision)
}

function onMarketChanged() {
  store.switchSymbol(props.symbol ?? DEFAULT_SYMBOL)
  store.stopPolling()
  void store.init()
  void store.fetchPositions()
}

onMounted(onMarketChanged)
watch(() => props.symbol, onMarketChanged)

onBeforeUnmount(() => {
  store.stopPolling()
})

/* 资金费率：费率数值待后端；结算节拍为真实世界时间（每 8h UTC 整点） */
const nextFundingTime = getNextFundingTime()

function onSubmit(payload: {
  side: 'buy' | 'sell'
  positionMode: 'open' | 'close'
  marginMode: 'cross' | 'isolated'
  orderType: 'limit' | 'market'
  price: number | null
  amount: number
  leverage: number
  takeProfit: number | null
  stopLoss: number | null
}) {
  void store.submitOrder({ ...payload, symbol: props.symbol ?? DEFAULT_SYMBOL })
}
</script>

<template>
  <div class="terminal-page">
    <MarketHeader
      :symbol="props.symbol ?? DEFAULT_SYMBOL"
      :ticker="store.ticker"
      :is-up="store.isUp"
      variant="futures"
      :funding-rate="null"
      :next-funding-time="nextFundingTime"
      :mark-price="store.lastPrice"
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
          :mark-price="store.lastPrice"
          @price-click="onOrderBookPriceClick"
        />
        <RecentTrades
          class="trades-slot"
          :trades="store.recentTrades"
          :last-price="store.lastPrice"
          :loading="store.loadingOrderBook"
          :base-asset="baseAsset"
        />
      </div>

      <div class="col form-col">
        <FuturesOrderForm
          ref="formRef"
          class="form-slot"
          :symbol="props.symbol ?? DEFAULT_SYMBOL"
          :base-asset="baseAsset"
          :quote-asset="quoteAsset"
          :last-price="store.lastPrice"
          :account="store.accountSummary"
          :submitting="store.submitting"
          @submit="onSubmit"
        />
      </div>
    </div>

    <!-- 底部信息带：仓位/当前委托/历史委托/成交/资金流水 -->
    <div class="positions-row">
      <FuturesBottomPanel
        :positions="store.positions"
        :history-orders="store.historyOrders"
        :history-trades="store.historyTrades"
        :loading="store.loadingOrders"
        :symbol="props.symbol ?? DEFAULT_SYMBOL"
        @go-trade="formRef?.$el?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })"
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

/* 订单簿零基准弹性填充：高度由父容器决定，内容不反撑 */
.book-slot {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}

.trades-slot {
  flex: 0 0 auto;
  height: clamp(140px, 18vh, 200px);
}

.positions-row {
  flex: 0 0 auto;
  min-height: 96px;
  max-height: 240px;
  overflow: auto;
  background: var(--color-surface);
  border-radius: var(--radius-panel);
  padding: var(--space-2) var(--space-3);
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

@media (max-width: 768px) {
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

  .positions-row {
    max-height: none;
  }
}
</style>
