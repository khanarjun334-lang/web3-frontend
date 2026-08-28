<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { formatAmount, formatPrice } from '@/utils/format'
import { usePrecision } from '@/composables/usePrecision'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import type { MarginMode, PositionMode } from '@/types/futures'

/**
 * 合约下单面板（参考币安 U 本位合约）。
 * 后端未实现：提交走 store 占位 toast「即将上线」；
 * 组件交互/计算（价值、保证金、强平估算）已按产品级契约完成。
 */
const props = defineProps<{
  symbol: string
  baseAsset: string
  quoteAsset: string
  lastPrice: number | null
  /** 可用保证金余额（后端接入前为 0） */
  availableMargin: number
  submitting: boolean
}>()

const emit = defineEmits<{
  (e: 'submit', payload: {
    side: 'buy' | 'sell'
    positionMode: PositionMode
    marginMode: MarginMode
    orderType: 'limit' | 'market'
    price: number | null
    amount: number
    leverage: number
  }): void
}>()

const { t } = useI18n()

/* ---------- 面板状态 ---------- */
const positionMode = ref<PositionMode>('open')
const marginMode = ref<MarginMode>('cross')
const leverage = ref(20)
const LEVERAGE_PRESETS = [5, 10, 20, 50, 100]

const orderType = ref<'limit' | 'market'>('limit')
const side = ref<'buy' | 'sell'>('buy')

const price = ref('')
const amount = ref('')
const error = ref('')

const isLong = computed(() => side.value === 'buy')

const { digits: priceDigits } = usePrecision(() => props.lastPrice)

const PERCENTAGES = [25, 50, 75, 100]
const activePct = ref<number | null>(null)

const refPrice = computed(() => {
  if (orderType.value === 'limit') {
    const p = parseFloat(price.value)
    return Number.isFinite(p) && p > 0 ? p : null
  }
  return props.lastPrice
})

/* ---------- 计算域（真实公式，随输入联动） ---------- */
const notional = computed(() => {
  const p = refPrice.value
  const a = parseFloat(amount.value)
  if (!p || !Number.isFinite(a) || a <= 0) return null
  return p * a
})

/** 初始保证金 = 价值 / 杠杆 */
const marginEst = computed(() => {
  if (notional.value === null) return null
  return notional.value / leverage.value
})

/** 预估强平价（全仓简化估算，随方向不同）：
 * 多头 liq ≈ entry × (1 - 1/leverage + mmr)，维持保证金率取 0.5% */
const MMR = 0.005
const liqPriceEst = computed(() => {
  const p = refPrice.value
  if (!p || p <= 0) return null
  const ratio = isLong.value
    ? 1 - 1 / leverage.value + MMR
    : 1 + 1 / leverage.value - MMR
  const liq = p * ratio
  return liq > 0 ? liq : null
})

/* ---------- 动作 ---------- */
function applyPercentage(pct: number) {
  if (props.availableMargin <= 0) return
  const p = refPrice.value
  if (!p || p <= 0) return
  // 可用保证金按杠杆放大为可开名义价值
  const amt = ((props.availableMargin * leverage.value * pct) / 100) / p
  amount.value = amt.toFixed(4)
  activePct.value = pct
  error.value = ''
}

function onManualAmountInput() {
  activePct.value = null
}

function setType(v: string) {
  orderType.value = v as 'limit' | 'market'
}

function pickLeverage(v: number) {
  leverage.value = v
  leverageOpen.value = false
}

const leverageOpen = ref(false)

function validate(): boolean {
  const amt = parseFloat(amount.value)
  if (!Number.isFinite(amt) || amt <= 0) {
    error.value = t('trading.enterAmount')
    return false
  }
  if (orderType.value === 'limit') {
    const p = parseFloat(price.value)
    if (!Number.isFinite(p) || p <= 0) {
      error.value = t('trading.enterPrice')
      return false
    }
  }
  if (props.availableMargin <= 0) {
    error.value = t('futures.noMargin')
    return false
  }
  return true
}

function submit(target: 'buy' | 'sell') {
  if (props.submitting) return
  error.value = ''
  side.value = target
  if (!validate()) return
  const p = orderType.value === 'limit' ? parseFloat(price.value) : null
  emit('submit', {
    side: target,
    positionMode: positionMode.value,
    marginMode: marginMode.value,
    orderType: orderType.value,
    price: p,
    amount: parseFloat(amount.value),
    leverage: leverage.value,
  })
}

defineExpose({
  /** 点击盘口价格行填充限价（与现货终端一致） */
  fillPrice(priceValue: number, precision = 2) {
    orderType.value = 'limit'
    price.value = priceValue.toFixed(precision)
    error.value = ''
  },
})
</script>

<template>
  <div class="futures-form">
    <!-- 顶部：开平仓 + 保证金模式 + 杠杆 -->
    <div class="panel-top">
      <div class="mode-seg" role="radiogroup" :aria-label="t('futures.positionMode')">
        <button
          type="button"
          class="mode-btn"
          :class="{ active: positionMode === 'open' }"
          @click="positionMode = 'open'"
        >
          {{ t('futures.open') }}
        </button>
        <button
          type="button"
          class="mode-btn"
          :class="{ active: positionMode === 'close' }"
          @click="positionMode = 'close'"
        >
          {{ t('futures.close') }}
        </button>
      </div>

      <button type="button" class="margin-mode" :title="t('futures.marginMode')">
        {{ marginMode === 'cross' ? t('futures.cross') : t('futures.isolated') }}
        <ChevronDown :size="12" aria-hidden="true" />
      </button>

      <button type="button" class="leverage-pill font-num" :title="t('futures.leverage')">
        {{ leverage }}x
        <ChevronDown :size="12" aria-hidden="true" />
      </button>
    </div>

    <!-- 杠杆快选行（点击 pill 展开/收起） -->
    <div v-if="leverageOpen" class="leverage-row">
      <button
        v-for="v in LEVERAGE_PRESETS"
        :key="v"
        type="button"
        class="lev-opt font-num"
        :class="{ active: leverage === v }"
        @click="pickLeverage(v)"
      >
        {{ v }}x
      </button>
    </div>

    <div class="form-body">
      <div class="type-row">
        <UiAppTabs
          size="sm"
          :tabs="[
            { key: 'limit', label: t('trading.limit') },
            { key: 'market', label: t('trading.market') },
          ]"
          :model-value="orderType"
          @update:model-value="setType"
        />
      </div>

      <div class="kv-row">
        <span class="kv-label">{{ t('futures.availableMargin') }}({{ quoteAsset }})</span>
        <span class="kv-value font-num">{{ formatAmount(availableMargin) }}</span>
      </div>

      <AppInput
        v-if="orderType === 'limit'"
        v-model="price"
        type="number"
        numeric
        size="sm"
        step="0.1"
        min="0"
        inputmode="decimal"
        :label="t('trading.priceLabel')"
        :placeholder="t('trading.limitPlaceholder')"
      >
        <template #suffix>{{ quoteAsset }}</template>
      </AppInput>

      <div v-else class="market-hint">
        <span>{{ t('trading.marketHint') }}</span>
        <span class="market-ref">{{ t('trading.refPrice') }}
          <span class="font-num">{{ formatPrice(lastPrice, priceDigits) }}</span>
        </span>
      </div>

      <AppInput
        v-model="amount"
        type="number"
        numeric
        size="sm"
        step="0.001"
        min="0"
        inputmode="decimal"
        :label="`${t('trading.amountLabel')}(${baseAsset})`"
        :placeholder="t('trading.amountPlaceholder')"
        @update:model-value="onManualAmountInput"
      >
        <template #suffix>{{ baseAsset }}</template>
      </AppInput>

      <div class="pct-row">
        <AppButton
          v-for="pct in PERCENTAGES"
          :key="pct"
          variant="ghost"
          size="sm"
          class="pct-btn"
          :class="{ active: activePct === pct }"
          @click="applyPercentage(pct)"
        >
          {{ pct }}%
        </AppButton>
      </div>

      <div class="calc-stack">
        <div class="kv-row">
          <span class="kv-label">{{ t('futures.notional') }}({{ quoteAsset }})</span>
          <span class="kv-value font-num">{{ notional !== null ? formatAmount(notional, 2) : '--' }}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">{{ t('futures.marginEst') }}({{ quoteAsset }})</span>
          <span class="kv-value font-num">{{ marginEst !== null ? formatAmount(marginEst, 2) : '--' }}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">{{ t('futures.liqEst') }}</span>
          <span class="kv-value font-num liq">
            {{ liqPriceEst !== null ? formatPrice(liqPriceEst, priceDigits) : '--' }}
          </span>
        </div>
      </div>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <!-- 币安式左右双按钮：做多/做空 -->
      <div class="dual-submit">
        <AppButton
          class="dual-btn"
          variant="positive"
          size="md"
          :loading="submitting && isLong"
          @click="submit('buy')"
        >
          {{ positionMode === 'open' ? t('futures.openLong') : t('futures.closeShort') }}
        </AppButton>
        <AppButton
          class="dual-btn"
          variant="negative"
          size="md"
          :loading="submitting && !isLong"
          @click="submit('sell')"
        >
          {{ positionMode === 'open' ? t('futures.openShort') : t('futures.closeLong') }}
        </AppButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.futures-form {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.panel-top {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.mode-seg {
  display: inline-flex;
  background: var(--color-surface-input);
  border-radius: var(--radius-control);
  padding: 2px;
}

.mode-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  font-weight: 600;
  padding: 4px var(--space-3);
  border-radius: var(--radius-control);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.mode-btn.active {
  color: var(--color-text-primary);
  background: var(--color-surface-hover);
}

.margin-mode,
.leverage-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  border: none;
  background: var(--color-surface-input);
  color: var(--color-text-primary);
  font-size: var(--text-caption);
  font-weight: 600;
  padding: 4px var(--space-2);
  border-radius: var(--radius-control);
  cursor: pointer;
}

.leverage-pill {
  margin-left: 0;
  color: var(--color-warning);
}

.leverage-row {
  display: flex;
  gap: var(--space-1);
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.lev-opt {
  flex: 1 1 auto;
  appearance: none;
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  padding: 4px 0;
  border-radius: var(--radius-control);
  cursor: pointer;
}

.lev-opt:hover { background: var(--color-surface-hover); }

.lev-opt.active {
  color: var(--color-warning);
  background: var(--color-surface-hover);
  font-weight: 700;
}

.form-body {
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.type-row {
  display: flex;
}

.kv-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-2);
}

.kv-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  white-space: nowrap;
}

.kv-value {
  font-size: var(--text-sm);
  color: var(--color-text-primary);
}

.market-hint {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  padding: var(--space-1) 0;
}

.market-ref { color: var(--color-text-secondary); }

.pct-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-1);
}

.pct-row :deep(.app-btn) {
  height: var(--control-height-sm);
  font-weight: 500;
  color: var(--color-text-secondary);
}

.pct-row :deep(.app-btn.active) {
  background: var(--color-brand-soft);
  color: var(--color-brand);
  font-weight: 600;
}

.calc-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--color-surface-input);
  border-radius: var(--radius-field);
}

.liq {
  color: var(--color-warning);
}

.form-error {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-negative);
}

/* 币安式左右双按钮 */
.dual-submit {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

.dual-btn {
  width: 100%;
}
</style>
