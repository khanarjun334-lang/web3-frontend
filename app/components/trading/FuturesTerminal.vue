<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CandlestickChart, Layers, FileText } from '@lucide/vue'
import { useFuturesStore } from '@/stores/futures'
import { getNextFundingTime } from '@/api/futures'
import { DEFAULT_SYMBOL } from '@/utils/constants'
import MarketHeader from '@/components/trading/MarketHeader.vue'
import FuturesOrderForm from '@/components/trading/FuturesOrderForm.vue'
import FuturesBottomPanel from '@/components/futures/FuturesBottomPanel.vue'

/**
 * 合约终端（参考币安/OKX 布局）——**数据占位版**。
 *
 * 后端合约接口未上线：行情区（K线/盘口/成交）呈现「暂未接入」诚实空态，
 * 绝不借用现货市场数据冒充。布局与交互完整，数据区等后端就绪点亮。
 */
const props = defineProps<{
  symbol?: string
}>()

const { t } = useI18n()

const store = useFuturesStore()

const formRef = ref<InstanceType<typeof FuturesOrderForm> | null>(null)

const symbol = computed(() => props.symbol ?? DEFAULT_SYMBOL)

function onMarketChanged() {
  store.switchSymbol(symbol.value)
  void store.fetchPositions()
}

onMounted(onMarketChanged)
watch(symbol, onMarketChanged)

/* 资金费结算节拍：真实世界时间（每 8h UTC 整点） */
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
  void store.submitOrder({ ...payload, symbol: symbol.value })
}
</script>

<template>
  <div class="terminal-page">
    <MarketHeader
      :symbol="symbol"
      :ticker="null"
      :is-up="true"
      variant="futures"
      :funding-rate="null"
      :next-funding-time="nextFundingTime"
      :mark-price="null"
    />

    <div class="main-grid">
      <!-- 行情区：后端未接入合约行情，诚实占位（不借用现货数据） -->
      <div class="col chart-col">
        <div class="placeholder-pane">
          <CandlestickChart :size="40" aria-hidden="true" />
          <p class="ph-title">{{ t('futures.phChartTitle') }}</p>
          <p class="ph-desc">{{ t('futures.phChartDesc') }}</p>
        </div>
      </div>

      <div class="col book-col">
        <div class="placeholder-pane tall">
          <Layers :size="32" aria-hidden="true" />
          <p class="ph-title">{{ t('futures.phBookTitle') }}</p>
          <p class="ph-desc">{{ t('futures.phBookDesc') }}</p>
          <span class="ph-badge">{{ t('futures.phBadge') }}</span>
        </div>
        <div class="placeholder-pane tall">
          <FileText :size="32" aria-hidden="true" />
          <p class="ph-title">{{ t('futures.phTradesTitle') }}</p>
          <p class="ph-desc">{{ t('futures.phTradesDesc') }}</p>
        </div>
      </div>

      <!-- 下单面板：交互完整（杠杆/保证金模式/TPSL/双按钮），提交占位提示 -->
      <div class="col form-col">
        <FuturesOrderForm
          ref="formRef"
          class="form-slot"
          :symbol="symbol"
          :base-asset="symbol.replace(/USDT$/, '')"
          quote-asset="USDT"
          :last-price="store.lastPrice"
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

/* 数据占位卡：布局存在、数据诚实缺席 */
.placeholder-pane {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-6);
  background: var(--color-surface);
  color: var(--color-text-muted);
  text-align: center;
}

.placeholder-pane .ph-title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 600;
  color: var(--color-text-secondary);
}

.placeholder-pane .ph-desc {
  margin: 0;
  max-width: 320px;
  font-size: var(--text-caption);
  line-height: var(--leading-normal);
  color: var(--color-text-muted);
}

.ph-badge {
  margin-top: var(--space-2);
  padding: 2px var(--space-2);
  border-radius: var(--radius-chip);
  font-size: var(--text-label);
  color: var(--color-warning);
  background: rgba(245, 159, 0, 0.08);
  border: 1px solid rgba(245, 159, 0, 0.25);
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

  .book-col > .placeholder-pane {
    flex: 1 1 50%;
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

  .chart-col { order: 1; }
  .book-col { order: 2; flex-direction: column; }
  .form-col { order: 3; }

  .book-col > .placeholder-pane.tall {
    min-height: 200px;
  }
}
</style>
