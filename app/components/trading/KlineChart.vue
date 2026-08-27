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
import { ArrowLeftRight, Loader2 } from '@lucide/vue'
import AppEmpty from '@/components/common/AppEmpty.vue'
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

/** 在运行时读取 CSS Variables，把 Design Token 传给 Canvas 层 */
function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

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
    color: k.close >= k.open ? token('--color-positive-soft', 'rgba(33,199,138,0.13)') : token('--color-negative-soft', 'rgba(240,82,95,0.13)'),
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

  const positive = token('--color-positive', '#21c78a')
  const negative = token('--color-negative', '#f0525f')
  const grid = token('--chart-grid', 'rgba(43,53,66,0.35)')
  const scaleBorder = token('--chart-scale-border', '#222b38')
  const crosshair = token('--chart-crosshair', '#5b6672')
  const labelBg = token('--color-surface-raised', '#171e28')
  const text = token('--chart-text', '#75829a')
  const font = token('--font-mono', "'JetBrains Mono', Consolas, Menlo, monospace")

  chart = createChart(chartEl.value, {
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      textColor: text,
      fontFamily: font,
      fontSize: 11,
    },
    grid: {
      vertLines: { color: grid },
      horzLines: { color: grid },
    },
    rightPriceScale: { borderColor: scaleBorder },
    timeScale: { borderColor: scaleBorder, timeVisible: true, secondsVisible: false },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: crosshair, labelBackgroundColor: labelBg },
      horzLine: { color: crosshair, labelBackgroundColor: labelBg },
    },
    autoSize: true,
  })

  candleSeries = chart.addCandlestickSeries({
    upColor: positive,
    downColor: negative,
    borderUpColor: positive,
    borderDownColor: negative,
    wickUpColor: positive,
    wickDownColor: negative,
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
          class="interval-tab font-num"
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

      <!-- 加载态：居中 spinner，不模拟图表形状 -->
      <div v-if="loading && klines.length === 0" class="overlay loading-overlay" aria-hidden="true">
        <Loader2 class="spin-icon" :size="28" aria-hidden="true" />
        <span class="loading-text">{{ t('trading.chart.loading') }}</span>
      </div>

      <AppEmpty
        v-else-if="!loading && klines.length === 0"
        class="overlay empty-overlay"
        :icon="ArrowLeftRight"
        :text="t('trading.chart.empty')"
      />
    </div>
  </section>
</template>

<style scoped>
.kline-panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-panel);
  box-shadow: inset 0 1px 0 var(--border-highlight);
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
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.interval-tabs {
  display: flex;
  gap: var(--space-1);
}

.interval-tab {
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-control);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.interval-tab:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.interval-tab.active {
  color: var(--color-brand);
  background: var(--color-surface-hover);
  font-weight: 600;
}

.chart-hint {
  font-size: var(--text-label);
  color: var(--color-text-muted);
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
  z-index: 5;
}

.loading-overlay {
  gap: var(--space-3);
  background: var(--color-surface);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.spin-icon {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.empty-overlay {
  background: var(--color-surface);
}
</style>
