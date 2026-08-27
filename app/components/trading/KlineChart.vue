<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  ColorType,
  createChart,
  CrosshairMode,
  type CandlestickData,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type UTCTimestamp,
} from 'lightweight-charts'
import { ArrowLeftRight, Loader2, Maximize2, Minimize2 } from '@lucide/vue'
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

/** 主图样式：蜡烛或收盘价线 */
type ChartStyle = 'candles' | 'line'
const chartStyle = ref<ChartStyle>('candles')

/* ---------- MA 指标：固定三条 series，开关只控制可见性 ---------- */
type MaPeriod = 5 | 10 | 30
const MA_PERIODS: MaPeriod[] = [5, 10, 30]
const MA_COLORS: Record<MaPeriod, string> = {
  5: '#f59f00',
  10: '#4a6cf7',
  30: '#d6336c',
}
const maEnabled = reactive<Record<MaPeriod, boolean>>({ 5: true, 10: true, 30: false })

/** 成交量均线（副图）：MA7/MA30，参考币安 Vol 面板 */
const VOL_MA_PERIODS = [7, 30] as const
const VOL_MA_COLORS: Record<number, string> = {
  7: '#4aa8ff',
  30: '#e05a78',
}

function slidingMean(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = []
  let sum = 0
  for (let i = 0; i < values.length; i++) {
    sum += values[i]!
    if (i >= period) sum -= values[i - period]!
    out.push(i >= period - 1 ? sum / period : null)
  }
  return out
}

function maValues(period: MaPeriod): (number | null)[] {
  return slidingMean(props.klines.map((k) => k.close), period)
}

const chartEl = ref<HTMLDivElement | null>(null)
const volChartEl = ref<HTMLDivElement | null>(null)
let chart: IChartApi | null = null
let volChart: IChartApi | null = null
let candleSeries: ISeriesApi<'Candlestick'> | null = null
let lineSeries: ISeriesApi<'Line'> | null = null
let volumeSeries: ISeriesApi<'Histogram'> | null = null
const maSeriesMap = new Map<MaPeriod, ISeriesApi<'Line'>>()
const volMaSeriesMap = new Map<number, ISeriesApi<'Line'>>()
/** 上次全量渲染的标识：相同则只增量 update，避免每轮全量 setData */
let lastRenderKey = ''

/** 在运行时读取 CSS Variables，把 Design Token 传给 Canvas 层 */
function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/** 十六进制色转 rgba：成交量柱需要高不透明度才在缩放挤压下仍可见 */
function hexToRgba(hex: string, alpha: number): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!match) return hex
  const int = Number.parseInt(match[1]!, 16)
  return `rgba(${(int >> 16) & 255}, ${(int >> 8) & 255}, ${int & 255}, ${alpha})`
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

function toLineData() {
  return props.klines.map((k) => ({
    time: k.time as UTCTimestamp,
    value: k.close,
  }))
}

function volumeData() {
  // 涨跌柱用主涨跌色的 55% 实心度：soft 色是为大面板背景设计的，
  // 在成交量窗格里会被缩放挤压到不可见
  return props.klines.map((k) => ({
    time: k.time as UTCTimestamp,
    value: k.volume,
    color: k.close >= k.open
      ? hexToRgba(token('--color-positive', '#21c78a'), 0.55)
      : hexToRgba(token('--color-negative', '#f0525f'), 0.55),
  }))
}

function toSeriesData(points: { time: number; value: number | null }[]) {
  return points.filter((p): p is { time: UTCTimestamp; value: number } => p.value !== null)
}

function renderAll() {
  if (!chart || !candleSeries || !volChart || !volumeSeries) return
  const key = `${chartStyle.value}:${props.interval}:${props.klines.length}:${props.klines[0]?.time ?? 0}:${MA_PERIODS.map((p) => Number(maEnabled[p])).join('')}`
  if (key === lastRenderKey && props.klines.length > 0) {
    // 增量：只更新最后一根，保持高频轮询下的性能
    if (chartStyle.value === 'candles') {
      const lastCandle = toCandleData()[props.klines.length - 1]
      if (lastCandle) candleSeries.update(lastCandle)
    } else if (lineSeries) {
      const lastPoint = toLineData()[props.klines.length - 1]
      if (lastPoint) lineSeries.update(lastPoint)
    }
    updateVolumeTail()
    for (const period of MA_PERIODS) {
      if (!maEnabled[period]) continue
      const series = maSeriesMap.get(period)
      const data = toSeriesData(
        maValues(period).map((value, i) => ({ time: props.klines[i]!.time, value })),
      )
      const lastPoint = data[data.length - 1]
      if (series && lastPoint) series.update(lastPoint)
    }
  } else {
    candleSeries.setData(chartStyle.value === 'candles' ? toCandleData() : [])
    lineSeries?.setData(chartStyle.value === 'line' ? toLineData() : [])
    volumeSeries.setData(volumeData())
    for (const period of MA_PERIODS) {
      const series = maSeriesMap.get(period)
      if (!series) continue
      series.setData(
        maEnabled[period]
          ? toSeriesData(maValues(period).map((value, i) => ({ time: props.klines[i]!.time, value })))
          : [],
      )
    }
    for (const period of VOL_MA_PERIODS) {
      const series = volMaSeriesMap.get(period)
      series?.setData(toVolMaData(period))
    }
    lastRenderKey = key
  }
}

function toVolMaData(period: number) {
  return toSeriesData(
    slidingMean(props.klines.map((k) => k.volume), period).map((value, i) => ({
      time: props.klines[i]!.time,
      value,
    })),
  )
}

function updateVolumeTail() {
  if (!volumeSeries) return
  const vData = volumeData()
  const lastVolume = vData[vData.length - 1]
  if (lastVolume) volumeSeries.update(lastVolume)
  for (const period of VOL_MA_PERIODS) {
    const series = volMaSeriesMap.get(period)
    const data = toVolMaData(period)
    const lastPoint = data[data.length - 1]
    if (series && lastPoint) series.update(lastPoint)
  }
}

/* ---------- 双窗格时间轴同步 ---------- */
let syncingRange = false

function bindTimeSync(a: IChartApi, b: IChartApi) {
  a.timeScale().subscribeVisibleLogicalRangeChange((range) => {
    if (!range || syncingRange) return
    syncingRange = true
    b.timeScale().setVisibleLogicalRange(range)
    syncingRange = false
  })
}

/**
 * 右价格轴等宽同步：主图价格标签比成交量标签宽，
 * 不锁定宽度会导致两窗格绘图区横向错位。
 * 以主图实际像素宽为准抬高副图的 minimumWidth（内容只会更窄，设置后立即生效）。
 */
let pendingScaleSync = 0

function syncVolumePaneWidth() {
  pendingScaleSync = 0
  if (!chart || !volChart) return
  const width = Math.round(chart.priceScale('right').width())
  if (!Number.isFinite(width) || width <= 0) return
  volChart.priceScale('right').applyOptions({ minimumWidth: Math.max(64, width) })
}

function scheduleVolumePaneSync() {
  if (pendingScaleSync) cancelAnimationFrame(pendingScaleSync)
  pendingScaleSync = requestAnimationFrame(syncVolumePaneWidth)
}

/* ---------- OHLCV legend 十字联动 ---------- */
interface LegendState {
  o: string
  h: string
  l: string
  c: string
  up: boolean
}

const legend = reactive<LegendState>({
  o: '--',
  h: '--',
  l: '--',
  c: '--',
  up: true,
})

/* 成交量副图 legend：Vol(base) + 两条 Vol MA */
const volLegend = reactive({
  vol: '--',
  ma7: '--',
  ma30: '--',
})

function digitsForKline(): number {
  const sample = props.klines[props.klines.length - 1]?.close ?? 0
  if (sample >= 1000) return 1
  if (sample >= 1) return 2
  return 6
}

function formatNum(n: number): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: digitsForKline() })
}

function compactNum(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(2)}K`
  return n.toFixed(2)
}

function fillLegend(k: Kline | undefined, index?: number) {
  if (!k) return
  legend.o = formatNum(k.open)
  legend.h = formatNum(k.high)
  legend.l = formatNum(k.low)
  legend.c = formatNum(k.close)
  legend.up = k.close >= k.open
  volLegend.vol = compactNum(k.volume)
  const closesIdx = index ?? props.klines.indexOf(k)
  for (const period of VOL_MA_PERIODS) {
    const values = slidingMean(props.klines.map((x) => x.volume), period)
    const v = values[closesIdx]
    volLegend[`ma${period}`] = v == null ? '--' : compactNum(v)
  }
}

function onCrosshairMove(param: MouseEventParams) {
  if (!param.time || !props.klines.length) {
    fillLegend(props.klines[props.klines.length - 1], props.klines.length - 1)
    // 主图无悬停时清除副图十字线
    volChart?.clearCrosshairPosition()
    return
  }
  const index = props.klines.findIndex((k) => k.time === param.time)
  if (index < 0) return
  fillLegend(props.klines[index], index)

  // 联动副图十字线指向同一根蜡烛的成交量位置
  const volumeValue = props.klines[index]!.volume
  if (volChart && volumeSeries) {
    volChart.setCrosshairPosition(volumeValue, param.time, volumeSeries)
  }
}

function initCharts() {
  if (!chartEl.value || !volChartEl.value) return

  const positive = token('--color-positive', '#21c78a')
  const negative = token('--color-negative', '#f0525f')
  const grid = token('--chart-grid', 'rgba(43,53,66,0.35)')
  const scaleBorder = token('--chart-scale-border', '#222b38')
  const crosshair = token('--chart-crosshair', '#5b6672')
  const labelBg = token('--color-surface-raised', '#171e28')
  const text = token('--chart-text', '#75829a')
  const font = token('--font-mono', "'JetBrains Mono', Consolas, Menlo, monospace")

  /** 双图右轴强制同宽，否则两窗格时间轴横向错位 */
  const sharedPriceScale = { borderColor: scaleBorder, minimumWidth: 64 }

  const baseOptions = {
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
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: crosshair, labelBackgroundColor: labelBg },
      horzLine: { color: crosshair, labelBackgroundColor: labelBg },
    },
    autoSize: true,
  } as const

  /** 双图共享的时间轴配置：右缘保留 2 根呼吸空间，新蜡烛出现时自动平移 */
  const sharedTimeScale = {
    borderColor: scaleBorder,
    rightOffset: 2,
    shiftVisibleRangeOnNewBar: true,
    barSpacing: 6,
  }

  chart = createChart(chartEl.value, {
    ...baseOptions,
    rightPriceScale: sharedPriceScale,
    // 时间轴只在底部成交量窗格显示一次，主图不重复画（省高度且天然对齐）
    timeScale: { ...sharedTimeScale, visible: false },
  })

  candleSeries = chart.addCandlestickSeries({
    upColor: positive,
    downColor: negative,
    borderUpColor: positive,
    borderDownColor: negative,
    wickUpColor: positive,
    wickDownColor: negative,
  })

  lineSeries = chart.addLineSeries({
    color: token('--color-brand', '#3ddc97'),
    lineWidth: 2,
    priceLineVisible: false,
    lastValueVisible: false,
  })

  for (const period of MA_PERIODS) {
    const series = chart.addLineSeries({
      color: MA_COLORS[period],
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    })
    maSeriesMap.set(period, series)
  }

  /* 副图：独立成交量窗格 */
  volChart = createChart(volChartEl.value, {
    ...baseOptions,
    rightPriceScale: sharedPriceScale,
    timeScale: {
      ...sharedTimeScale,
      visible: true,
      timeVisible: true,
      secondsVisible: false,
    },
  })

  volumeSeries = volChart.addHistogramSeries({
    priceFormat: { type: 'volume' },
    priceScaleId: 'right',
    priceLineVisible: false,
  })
  volChart.priceScale('right').applyOptions({
    scaleMargins: { top: 0.15, bottom: 0 },
  })

  for (const period of VOL_MA_PERIODS) {
    const series = volChart.addLineSeries({
      color: VOL_MA_COLORS[period],
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    })
    volMaSeriesMap.set(period, series)
  }

  bindTimeSync(chart, volChart)
  bindTimeSync(volChart, chart)
  chart.subscribeCrosshairMove(onCrosshairMove)

  renderAll()
  // 首帧布局与 autoSize 稳定后再校准一次副图轴宽
  scheduleVolumePaneSync()
}

function switchInterval(interval: KlineInterval) {
  if (interval === props.interval) return
  emit('interval-change', interval)
}

function setChartStyle(style: ChartStyle) {
  chartStyle.value = style
}

watch(
  () => props.klines,
  () => {
    renderAll()
    fillLegend(props.klines[props.klines.length - 1], props.klines.length - 1)
    scheduleVolumePaneSync()
  },
)

watch(chartStyle, () => renderAll())

watch(maEnabled, () => renderAll(), { deep: true })

onMounted(() => {
  initCharts()
  fillLegend(props.klines[props.klines.length - 1], props.klines.length - 1)
})

onBeforeUnmount(() => {
  chart?.remove()
  volChart?.remove()
  chart = null
  volChart = null
  candleSeries = null
  lineSeries = null
  volumeSeries = null
  maSeriesMap.clear()
  volMaSeriesMap.clear()
})

/* ---------- 全屏（面板级 Fullscreen API，Esc 可退出） ---------- */
const panelEl = ref<HTMLElement | null>(null)
const isFullscreen = ref(false)

async function toggleFullscreen() {
  if (!panelEl.value) return
  try {
    if (!document.fullscreenElement) {
      await panelEl.value.requestFullscreen()
    } else {
      await document.exitFullscreen()
    }
  } catch {
    // 用户拒绝或不支持时静默忽略
  }
}

function onFullscreenChange() {
  isFullscreen.value = document.fullscreenElement === panelEl.value
}

function onWindowResize() {
  scheduleVolumePaneSync()
}

onMounted(() => {
  document.addEventListener('fullscreenchange', onFullscreenChange)
  window.addEventListener('resize', onWindowResize)
})

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  window.removeEventListener('resize', onWindowResize)
  if (pendingScaleSync) cancelAnimationFrame(pendingScaleSync)
})
</script>

<template>
  <section ref="panelEl" class="kline-panel" :class="{ fullscreen: isFullscreen }">
    <div class="panel-head">
      <div class="head-left">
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

        <span class="head-divider" aria-hidden="true"></span>

        <div class="style-tabs">
          <button
            type="button"
            class="icon-tab"
            :class="{ active: chartStyle === 'candles' }"
            :title="t('trading.chart.candles')"
            @click="setChartStyle('candles')"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <g stroke="currentColor" stroke-width="1.2" fill="none">
                <path d="M3.5 1v12M10.5 1v12" />
              </g>
              <rect x="2" y="4" width="3" height="6" rx="0.5" fill="currentColor" />
              <rect x="9" y="2.5" width="3" height="7" rx="0.5" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            class="icon-tab"
            :class="{ active: chartStyle === 'line' }"
            :title="t('trading.chart.line')"
            @click="setChartStyle('line')"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <polyline
                points="1,11 4.5,7 8,9 13,3"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>

        <span class="head-divider" aria-hidden="true"></span>

        <!-- MA 开关：标签即按钮，亮/灭表示当前 series 是否叠加 -->
        <div class="ma-tabs">
          <button
            v-for="period in MA_PERIODS"
            :key="period"
            type="button"
            class="ma-tab font-num"
            :class="{ active: maEnabled[period] }"
            :style="{ '--ma-color': MA_COLORS[period] }"
            @click="maEnabled[period] = !maEnabled[period]"
          >
            MA{{ period }}
          </button>
        </div>
      </div>

      <button
        type="button"
        class="icon-tab fullscreen-btn"
        :title="isFullscreen ? t('trading.chart.exitFullscreen') : t('trading.chart.fullscreen')"
        @click="toggleFullscreen"
      >
        <Minimize2 v-if="isFullscreen" :size="14" aria-hidden="true" />
        <Maximize2 v-else :size="14" aria-hidden="true" />
      </button>
    </div>

    <!-- 主图：价格 + MA。legend 十字联动，默认跟随最后一根 -->
    <div class="main-pane">
      <div class="legend mono-num" aria-hidden="true">
        <span class="legend-item">O<em :class="legend.up ? 'up' : 'down'">{{ legend.o }}</em></span>
        <span class="legend-item">H<em :class="legend.up ? 'up' : 'down'">{{ legend.h }}</em></span>
        <span class="legend-item">L<em :class="legend.up ? 'up' : 'down'">{{ legend.l }}</em></span>
        <span class="legend-item">C<em :class="legend.up ? 'up' : 'down'">{{ legend.c }}</em></span>
        <template v-for="period in MA_PERIODS" :key="period">
          <span v-if="maEnabled[period]" class="legend-item" :style="{ color: MA_COLORS[period] }">
            MA{{ period }}
          </span>
        </template>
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
    </div>

    <!-- 副图：独立成交量窗格（币安式双图结构） -->
    <div class="vol-pane">
      <div class="vol-legend mono-num" aria-hidden="true">
        <span class="legend-item">{{ t('trading.chart.legendVolume') }}
          <em>{{ volLegend.vol }}</em>
        </span>
        <span class="legend-item" :style="{ color: VOL_MA_COLORS[7] }">MA7<em>{{ volLegend.ma7 }}</em></span>
        <span class="legend-item" :style="{ color: VOL_MA_COLORS[30] }">MA30<em>{{ volLegend.ma30 }}</em></span>
      </div>
      <div ref="volChartEl" class="vol-canvas"></div>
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

.kline-panel.fullscreen {
  border-radius: 0;
  border: none;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.head-left {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  flex-wrap: wrap;
}

.head-divider {
  width: 1px;
  height: 14px;
  background: var(--color-border);
  flex-shrink: 0;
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

/* ---------- 图标按钮组（线型/全屏共用规格） ---------- */
.style-tabs {
  display: flex;
  gap: 2px;
}

.icon-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 24px;
  border: none;
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.icon-tab:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.icon-tab.active {
  color: var(--color-brand);
  background: var(--color-surface-hover);
}

.fullscreen-btn {
  flex-shrink: 0;
}

/* ---------- MA 开关：点亮时用对应均线色描边，直接可视化映射 ---------- */
.ma-tabs {
  display: flex;
  gap: var(--space-1);
}

.ma-tab {
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  font-size: var(--text-label);
  padding: 2px var(--space-2);
  border-radius: var(--radius-chip);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);
}

.ma-tab:hover {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.ma-tab.active {
  color: var(--ma-color);
  background: var(--color-surface-hover);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ma-color) 45%, transparent);
}

/* ---------- 双窗格结构 ---------- */
.main-pane {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.legend,
.vol-legend {
  position: absolute;
  z-index: 4;
  left: var(--space-3);
  display: flex;
  gap: var(--space-3);
  font-family: var(--font-mono);
  font-size: var(--text-label);
  pointer-events: none;
  user-select: none;
  white-space: nowrap;
}

.legend {
  top: var(--space-2);
}

.vol-pane {
  position: relative;
  flex: 0 0 clamp(88px, 12vh, 128px);
  min-height: 0;
  border-top: 1px solid var(--color-border);
}

.vol-legend {
  top: var(--space-1);
}

.legend-item {
  color: var(--color-text-muted);
  white-space: nowrap;
}

.legend-item em {
  font-style: normal;
  margin-left: 3px;
  color: var(--color-text-primary);
}

.legend-item em.up {
  color: var(--color-positive);
}

.legend-item em.down {
  color: var(--color-negative);
}

.chart-wrap {
  flex: 1 1 auto;
  min-height: 0;
  position: relative;
}

.chart-canvas {
  position: absolute;
  inset: 0;
}

.vol-canvas {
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
