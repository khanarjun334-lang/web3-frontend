<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useFuturesStore } from '@/stores/futures'
import { useMockMarket } from '@/composables/useMockMarket'
import { getNextFundingTime } from '@/api/futures'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import MarketHeader from '@/components/trading/MarketHeader.vue'
import KlineChart from '@/components/trading/KlineChart.vue'
import OrderBook from '@/components/trading/OrderBook.vue'
import RecentTrades from '@/components/trading/RecentTrades.vue'
import FuturesOrderForm from '@/components/trading/FuturesOrderForm.vue'
import FuturesBottomPanel from '@/components/futures/FuturesBottomPanel.vue'

/**
 * 合约终端（前端 Mock 版）—— 无后端依赖，行情由本地 Mock 流驱动，
 * 盘口/K线/成交与现货同规格实时跳动，下单/仓位走本地 store。
 */
const props = defineProps<{
  symbol?: string
}>()

const store = useFuturesStore()

const formRef = ref<InstanceType<typeof FuturesOrderForm> | null>(null)

const symbol = computed(() => props.symbol ?? DEFAULT_SYMBOL)

function onMarketChanged() {
  store.switchSymbol(symbol.value)
  void store.fetchPositions()
}

onMounted(onMarketChanged)
watch(symbol, (next, prev) => {
  if (next !== prev) onMarketChanged()
})

/* 资金费结算节拍：真实世界时间（每 8h UTC 整点），每分钟刷新保证 00:00 跨点准确 */
const nextFundingTime = ref(getNextFundingTime())
const mockFunding = ref(0.0001 + (Math.random() * 0.0004 - 0.0002))
let fundingTimer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  fundingTimer = setInterval(() => {
    nextFundingTime.value = getNextFundingTime()
    // 模拟资金费率微幅波动
    mockFunding.value = 0.0001 + (Math.random() * 0.0004 - 0.0002)
  }, 60_000)
})
onBeforeUnmount(() => {
  if (fundingTimer) clearInterval(fundingTimer)
})

/* Mock 行情流：K线/盘口/成交本地生成，与杠杆页同源 */
const mock = useMockMarket(symbol.value, '1m')
watch(symbol, (next) => mock.setSymbol(next))
const mockMark = computed(() => mock.ticker.value.lastPrice * (1 + (Math.random() * 0.0002 - 0.0001)))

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
  void store.submitOrder({ ...payload, symbol: symbol.value })
}
</script>

<template>
  <div class="terminal-page">
    <MarketHeader
      :symbol="symbol"
      :ticker="mock.ticker.value"
      :is-up="mock.isUp.value"
      variant="futures"
      :funding-rate="mockFunding"
      :next-funding-time="nextFundingTime"
      :mark-price="mockMark"
    />

    <div class="main-grid">
      <div class="col chart-col">
        <KlineChart :klines="mock.klines.value" :loading="false" :interval="mock.klineInterval.value" @interval-change="mock.setInterval($event)" />
      </div>

      <div class="col book-col">
        <OrderBook class="book-slot" :order-book="mock.orderBook.value" :last-price="mock.lastPrice.value" :is-up="mock.isUp.value" :loading="false" :mark-price="mockMark" @price-click="formRef?.fillPrice?.($event.price, $event.precision)" />
        <RecentTrades class="trades-slot" :trades="mock.trades.value" :last-price="mock.lastPrice.value" :loading="false" :base-asset="symbol.replace(/USDT$/, '')" />
      </div>

      <!-- 下单面板：交互完整（杠杆/保证金模式/TPSL/双按钮），提交占位提示 -->
      <div class="col form-col">
        <FuturesOrderForm
          ref="formRef"
          class="form-slot"
          :symbol="symbol"
          :base-asset="symbol.replace(/USDT$/, '')"
          quote-asset="USDT"
          :last-price="mock.lastPrice.value"
          :account="store.accountSummary"
          :submitting="store.submitting"
          @submit="onSubmit"
        />
      </div>
    </div>

    <!-- 底部信息带 -->
    <div class="positions-row">
      <FuturesBottomPanel
        :positions="store.positions"
        :history-orders="[]"
        :history-trades="[]"
        :loading="false"
        :symbol="symbol"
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

/* 与现货终端完全一致的盘口/成交弹性布局（避免合约盘口过高） */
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

.form-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.form-slot {
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.positions-row {
  flex: 0 0 auto;
  height: clamp(170px, 22vh, 240px);
  min-height: 0;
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

  .chart-col,
  .form-col,
  .book-col {
    grid-column: auto;
    grid-row: auto;
  }

  .chart-col { order: 1; min-height: 340px; }

  .chart-col :deep(.kline-panel) {
    min-height: 320px;
  }
  .book-col { order: 2; flex-direction: column; }
  .form-col { order: 3; }

  .book-col > * {
    flex: 1 1 auto;
    height: auto;
  }

  .positions-row {
    height: auto;
    max-height: none;
  }
}
</style>
