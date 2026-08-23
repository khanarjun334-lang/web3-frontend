<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ColorType,
  createChart,
  CrosshairMode,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts'
import type { Kline, KlineInterval } from '@/types/market'

const props = defineProps<{
  klines: Kline[]
  loading: boolean
  interval: KlineInterval
}>()

const emit = defineEmits<{
  (e: 'interval-change', interval: KlineInterval): void
}>()

const { t } = useI18n()

const INTERVALS: KlineInterval[] = ['1m', '5m', '15m', '1H', '4H', '1D']

const chartEl = ref<HTMLDivElement | null>(null)
let chart: IChartApi | null = null
let candleSeries: ISeriesApi<'Candlestick'> | null = null
let volumeSeries: ISeriesApi<'Histogram'> | null = null
/** 上次全量渲染的标识（interval + 根数）：相同则只增量 update 最后一根，避免每 2s 全量 setData */
let lastRenderKey = ''

function toCandleData(): CandlestickData[] {
  return props.klines.map((k) => ({
    time: k.time as UTCTimestamp,
    open: k.open,
    high: k.high,
    low: k.low,
    close: k.close,
  }))
}

function volumeData() {
  return props.klines.map((k) => ({
    time: k.time as UTCTimestamp,
    value: k.volume,
    color: k.close >= k.open ? 'rgba(14, 203, 129, 0.4)' : 'rgba(246, 70, 93, 0.4)',
  }))
}

function renderCandles() {
  if (!chart || !candleSeries || !volumeSeries) return
  const data = toCandleData()
  const key = `${props.interval}:${data.length}`
  if (key === lastRenderKey && data.length > 0) {
    const lastCandle = data[data.length - 1]
    const vData = volumeData()
    const lastVolume = vData[vData.length - 1]
    if (lastCandle && lastVolume) {
      candleSeries.update(lastCandle)
      volumeSeries.update(lastVolume)
    }
  } else {
    candleSeries.setData(data)
    volumeSeries.setData(volumeData())
    lastRenderKey = key
  }
}

function initChart() {
  if (!chartEl.value) return
  chart = createChart(chartEl.value, {
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      textColor: '#848e9c',
      fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
      fontSize: 11,
    },
    grid: {
      vertLines: { color: 'rgba(43, 49, 57, 0.35)' },
      horzLines: { color: 'rgba(43, 49, 57, 0.35)' },
    },
    rightPriceScale: { borderColor: '#2b3139' },
    timeScale: { borderColor: '#2b3139', timeVisible: true, secondsVisible: false },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: '#5b6672', labelBackgroundColor: '#2b3139' },
      horzLine: { color: '#5b6672', labelBackgroundColor: '#2b3139' },
    },
    autoSize: true,
  })

  candleSeries = chart.addCandlestickSeries({
    upColor: '#0ecb81',
    downColor: '#f6465d',
    borderUpColor: '#0ecb81',
    borderDownColor: '#f6465d',
    wickUpColor: '#0ecb81',
    wickDownColor: '#f6465d',
  })

  volumeSeries = chart.addHistogramSeries({
    priceFormat: { type: 'volume' },
    priceScaleId: '',
  })
  chart.priceScale('').applyOptions({
    scaleMargins: { top: 0.85, bottom: 0 },
  })

  renderCandles()
}

function switchInterval(interval: KlineInterval) {
  if (interval === props.interval) return
  emit('interval-change', interval)
}

watch(
  () => props.klines,
  () => renderCandles(),
)

onMounted(() => {
  initChart()
})

onBeforeUnmount(() => {
  chart?.remove()
  chart = null
  candleSeries = null
  volumeSeries = null
})
</script>

<template>
  <section class="kline-panel">
    <div class="panel-head">
      <div class="interval-tabs">
        <button
          v-for="item in INTERVALS"
          :key="item"
          type="button"
          class="interval-tab"
          :class="{ active: item === interval }"
          @click="switchInterval(item)"
        >
          {{ item }}
        </button>
      </div>
      <span class="chart-hint">{{ t('trading.chart.hint') }}</span>
    </div>

    <div class="chart-wrap">
      <div ref="chartEl" class="chart-canvas"></div>

      <div v-if="loading && klines.length === 0" class="overlay">
        <span class="spinner"></span>
        <span>{{ t('trading.chart.loading') }}</span>
      </div>

      <div v-else-if="!loading && klines.length === 0" class="overlay">
        <span>{{ t('trading.chart.empty') }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.kline-panel {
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
}

.interval-tabs {
  display: flex;
  gap: 2px;
}

.interval-tab {
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  font-family: var(--font-mono);
}

.interval-tab:hover {
  color: var(--color-text);
  background: var(--color-bg-hover);
}

.interval-tab.active {
  color: var(--color-accent);
  background: var(--color-bg-hover);
  font-weight: 600;
}

.chart-hint {
  font-size: 11px;
  color: var(--color-text-tertiary);
}

.chart-wrap {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
}

.chart-canvas {
  position: absolute;
  inset: 0;
}

.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--color-text-secondary);
  font-size: 13px;
  background: var(--color-bg-panel);
  z-index: 5;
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
</style>
