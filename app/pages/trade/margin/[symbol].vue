<script setup lang="ts">
import { computed, watch } from 'vue'
import { DEFAULT_SYMBOL, isValidSymbolFormat, splitSymbol } from '@/utils/constants'
import { useMockMarket } from '@/composables/useMockMarket'
import { useMockLeverageStore } from '@/stores/mockLeverage'
import MarketHeader from '@/components/trading/MarketHeader.vue'
import KlineChart from '@/components/trading/KlineChart.vue'
import OrderBook from '@/components/trading/OrderBook.vue'
import RecentTrades from '@/components/trading/RecentTrades.vue'
import MarginOrderForm from '@/components/trading/MarginOrderForm.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppPanel from '@/components/ui/AppPanel.vue'

definePageMeta({ layout: 'trading', pageTransition: false, validate(route) { return isValidSymbolFormat(String(route.params.symbol)) } })

const route = useRoute()
const symbol = computed(() => String(route.params.symbol ?? DEFAULT_SYMBOL))
const baseAsset = computed(() => splitSymbol(symbol.value).base)
const { t } = useI18n()

const mock = useMockMarket(symbol.value, '1m')
const lev = useMockLeverageStore()

watch(symbol, (next) => mock.setSymbol(next))
watch(() => mock.ticker.value.lastPrice, (price) => { if (price) lev.tick(price) })

function onSubmit(payload: { side: 'buy' | 'sell'; price: number | null; amount: number; leverage: number }) {
  const price = payload.price ?? mock.ticker.value.lastPrice
  void lev.openPosition({
    symbol: symbol.value,
    side: payload.side === 'buy' ? 'long' : 'short',
    leverage: payload.leverage,
    margin: (price * payload.amount) / payload.leverage,
    price,
  })
}

useHead({ title: () => `${t('margin.title')} · ${symbol.value}` })
</script>

<template>
  <div class="terminal-page">
    <MarketHeader :symbol="symbol" :ticker="mock.ticker.value" :is-up="mock.isUp.value" />

    <div class="main-grid">
      <div class="col chart-col">
        <KlineChart :klines="mock.klines.value" :loading="false" :interval="mock.klineInterval.value" @interval-change="mock.setInterval($event)" />
      </div>
      <div class="col book-col">
        <OrderBook class="book-slot" :order-book="mock.orderBook.value" :last-price="mock.lastPrice.value" :is-up="mock.isUp.value" :loading="false" />
        <RecentTrades class="trades-slot" :trades="mock.trades.value" :last-price="mock.lastPrice.value" :loading="false" :base-asset="baseAsset" />
      </div>
      <div class="col form-col">
        <AppPanel flush class="form-panel">
          <MarginOrderForm :base-asset="baseAsset" quote-asset="USDT" :last-price="mock.lastPrice.value" :submitting="lev.submitting" @submit="onSubmit" />
        </AppPanel>
      </div>
    </div>

    <div class="history-row">
      <AppPanel :title="t('margin.positions')" flush>
        <div v-if="!lev.hasPositions" class="empty-state">
          <p class="empty-text">{{ t('margin.noPositions') }}</p>
          <AppButton variant="ghost" size="sm" @click="navigateTo(`/trade/spot/${symbol}`)">{{ t('trading.goSpot') }}</AppButton>
        </div>
        <div v-else class="table-wrap">
          <table class="pos-table">
            <thead><tr><th>{{ t('margin.symbol') }}</th><th>{{ t('margin.side') }}</th><th>{{ t('margin.leverage') }}</th><th>{{ t('margin.entry') }}</th><th>{{ t('margin.mark') }}</th><th>{{ t('margin.pnl') }}</th><th>{{ t('margin.action') }}</th></tr></thead>
            <tbody>
              <tr v-for="p in lev.positions" :key="p.id">
                <td class="font-num">{{ p.symbol }}</td>
                <td :class="p.side === 'long' ? 'up' : 'down'">{{ p.side === 'long' ? t('futures.long') : t('futures.short') }} {{ p.leverage }}x</td>
                <td class="font-num">{{ p.leverage }}x</td>
                <td class="font-num">{{ p.entry }}</td>
                <td class="font-num">{{ p.mark }}</td>
                <td class="font-num" :class="p.pnl >= 0 ? 'up' : 'down'">{{ p.pnl > 0 ? '+' : '' }}{{ p.pnl }} ({{ p.roe }}%)</td>
                <td><AppButton variant="ghost" size="sm" @click="lev.closePosition(p.id)">{{ t('futures.closePosition') }}</AppButton></td>
              </tr>
            </tbody>
          </table>
        </div>
      </AppPanel>
    </div>
  </div>
</template>

<style scoped>
.terminal-page { min-height:100vh; display:flex; flex-direction:column; gap:1px; padding:1px; background:var(--color-bg); }
.main-grid { flex:1; min-height:0; display:grid; gap:1px; grid-template-columns:minmax(0,1.8fr) clamp(220px,16vw,300px) clamp(240px,18vw,340px); grid-template-rows:minmax(0,1fr); align-items:stretch; }
.col{ min-width:0; min-height:0; }
.book-col{ display:flex; flex-direction:column; gap:1px; }
.book-slot{ flex:1 1 0; min-height:0; }
.trades-slot{ flex:0 0 clamp(140px,18vh,200px); }
.form-panel{ height:100%; }
.history-row{ flex:0 0 clamp(170px,22vh,240px); min-height:0; }
.empty-state{ display:flex; flex-direction:column; align-items:center; gap: var(--space-3); padding: var(--space-8); color: var(--color-text-muted); }
.empty-text{ margin:0; }
.table-wrap{ overflow:auto; }
.pos-table{ width:100%; border-collapse:collapse; font-size:var(--text-caption); }
.pos-table th{ text-align:right; padding: var(--space-2) var(--space-3); color:var(--color-text-muted); font-weight:400; border-bottom:1px solid var(--color-border); background:var(--color-surface-input); white-space:nowrap; position:sticky; top:0; }
.pos-table th:first-child, .pos-table td:first-child{ text-align:left; }
.pos-table td{ text-align:right; padding: var(--space-2) var(--space-3); color:var(--color-text-secondary); border-bottom:1px solid var(--color-border); white-space:nowrap; }
.pos-table .up{ color:var(--color-positive); }
.pos-table .down{ color:var(--color-negative); }
@media(max-width:1279px){ .main-grid{ grid-template-columns:minmax(0,1fr) clamp(240px,30vw,340px); grid-template-rows:minmax(0,1fr) minmax(0,1fr);} .chart-col{grid-column:1;grid-row:1} .form-col{grid-column:2;grid-row:1} .book-col{grid-column:1/-1;grid-row:2;flex-direction:row} .book-col>*{flex:1 1 50%} }
@media(max-width:700px){ .terminal-page{height:auto} .main-grid{grid-template-columns:1fr;grid-template-rows:none} .chart-col{order:1;min-height:340px} .chart-col:deep(.kline-panel){min-height:320px} .book-col{order:2;flex-direction:column} .form-col{order:3} .history-row{height:auto} }
</style>
