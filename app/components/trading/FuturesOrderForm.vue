<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { formatAmount, formatPrice } from '@/utils/format'
import { usePrecision } from '@/composables/usePrecision'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import LeverageModal from '@/components/futures/LeverageModal.vue'
import MarginModeModal from '@/components/futures/MarginModeModal.vue'
import AppConfirmDialog from '@/components/ui/AppConfirmDialog.vue'
import type { FuturesAccountSummary } from '@/types/futures'

/**
 * 合约下单面板（参考币安 U 本位）。
 * 杠杆/保证金模式弹窗本地生效（联动计算域）；TP/SL 随契约入参；
 * 市价单提交前弹确认。后端未实现：提交走 store 占位 toast。
 */
const props = defineProps<{
  symbol: string
  baseAsset: string
  quoteAsset: string
  lastPrice: number | null
  /** 合约账户资产摘要（后端接入前为占位 0） */
  account: FuturesAccountSummary
  submitting: boolean
}>()

const emit = defineEmits<{
  (e: 'submit', payload: {
    side: 'buy' | 'sell'
    positionMode: 'open' | 'close'
    marginMode: 'cross' | 'isolated'
    orderType: 'limit' | 'market'
    price: number | null
    amount: number
    leverage: number
    takeProfit: number | null
    stopLoss: number | null
  }): void
}>()

const { t } = useI18n()

/* ---------- 面板状态 ---------- */
const positionMode = ref<'open' | 'close'>('open')
const marginMode = ref<'cross' | 'isolated'>('cross')
const leverage = ref(20)
const orderType = ref<'limit' | 'market'>('limit')
const side = ref<'buy' | 'sell'>('buy')

const price = ref('')
const amount = ref('')
const error = ref('')

/* TP/SL */
const enableTpsl = ref(false)
const takeProfit = ref('')
const stopLoss = ref('')

const { digits: priceDigits } = usePrecision(() => props.lastPrice)

const PERCENTAGES = [25, 50, 75, 100]
const activePct = ref<number | null>(null)

/* ---------- 弹窗状态 ---------- */
const leverageOpen = ref(false)
const marginOpen = ref(false)
const confirmOpen = ref(false)
let pendingSide: 'buy' | 'sell' = 'buy'

const refPrice = computed(() => {
  if (orderType.value === 'limit') {
    const p = parseFloat(price.value)
    return Number.isFinite(p) && p > 0 ? p : null
  }
  return props.lastPrice
})

const isLong = computed(() => side.value === 'buy')

/* ---------- 计算域（真实公式） ---------- */
const notional = computed(() => {
  const p = refPrice.value
  const a = parseFloat(amount.value)
  if (!p || !Number.isFinite(a) || a <= 0) return null
  return p * a
})

const marginEst = computed(() => {
  if (notional.value === null) return null
  return notional.value / leverage.value
})

const MMR = 0.005
const liqPriceEst = computed(() => {
  const p = refPrice.value
  if (!p || p <= 0) return null
  const ratio = isLong.value
    ? 1 - 1 / leverage.value + MMR
    : 1 + 1 / leverage.value - MMR
  return ratio > 0 ? p * ratio : null
})

/* ---------- 动作 ---------- */
function applyPercentage(pct: number) {
  if (props.account.available <= 0) return
  const p = refPrice.value
  if (!p || p <= 0) return
  const amt = ((props.account.available * leverage.value * pct) / 100) / p
  // 向下取整到 4 位：toFixed 四舍五入可能向上进位，100% 后保证金估算反超可用
  amount.value = String(Math.floor(amt * 1e4) / 1e4)
  activePct.value = pct
  error.value = ''
}

function onManualAmountInput() {
  activePct.value = null
}

// 切换交易对时清空上一币种的价格/数量与错误提示，防止旧价格误提交
watch(() => props.symbol, () => {
  price.value = ''
  amount.value = ''
  error.value = ''
  activePct.value = null
})

function setType(v: string) {
  orderType.value = v as 'limit' | 'market'
}

function parseStrict(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const v = value.trim()
  if (!/^-?\d+(\.\d+)?$/.test(v)) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function validate(): boolean {
  const amt = parseStrict(amount.value)
  if (amt === null || amt <= 0) {
    error.value = t('trading.enterAmount')
    return false
  }
  if (orderType.value === 'limit') {
    const p = parseStrict(price.value)
    if (p === null || p <= 0) {
      error.value = t('trading.enterPrice')
      return false
    }
  }
  if (enableTpsl.value) {
    const tp = takeProfit.value ? parseStrict(takeProfit.value) : null
    const sl = stopLoss.value ? parseStrict(stopLoss.value) : null
    if (takeProfit.value && (tp === null || tp <= 0)) {
      error.value = t('futures.tpslInvalid')
      return false
    }
    if (stopLoss.value && (sl === null || sl <= 0)) {
      error.value = t('futures.tpslInvalid')
      return false
    }
  }
  // 占位期：后端未实现，account.available 恒为 0，不做保证金拦截，
  // 放行到 store.submitOrder 的 futuresNotImplemented toast，避免 noMargin 误导。
  // 后端就绪后恢复：available<=0 → noMargin；marginEst 超额 → noMargin。
  return true
}

function submit(target: 'buy' | 'sell') {
  if (props.submitting) return
  error.value = ''
  side.value = target
  if (!validate()) return
  // 市价单（以及开启 TP/SL 时）弹确认：不可撤销动作需要明确意图
  if (orderType.value === 'market' || enableTpsl.value) {
    pendingSide = target
    confirmOpen.value = true
    return
  }
  doSubmit(target)
}

function doSubmit(target: 'buy' | 'sell') {
  const p = orderType.value === 'limit' ? parseFloat(price.value) : null
  emit('submit', {
    side: target,
    positionMode: positionMode.value,
    marginMode: marginMode.value,
    orderType: orderType.value,
    price: p,
    amount: parseFloat(amount.value),
    leverage: leverage.value,
    takeProfit: enableTpsl.value && takeProfit.value ? parseFloat(takeProfit.value) : null,
    stopLoss: enableTpsl.value && stopLoss.value ? parseFloat(stopLoss.value) : null,
  })
}

function onConfirmSubmit() {
  confirmOpen.value = false
  doSubmit(pendingSide)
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
    <!-- 账户摘要条 -->
    <div class="account-bar">
      <div class="acct-item">
        <span class="kv-label">{{ t('futures.equity') }}</span>
        <span class="kv-value font-num">{{ formatAmount(account.equity, 2) }}</span>
      </div>
      <div class="acct-item">
        <span class="kv-label">{{ t('futures.availableMargin') }}</span>
        <span class="kv-value font-num">{{ formatAmount(account.available, 2) }}</span>
      </div>
      <div class="acct-item">
        <span class="kv-label">{{ t('futures.unrealizedPnl') }}</span>
        <span class="kv-value font-num" :class="account.unrealizedPnl > 0 ? 'positive' : account.unrealizedPnl < 0 ? 'negative' : ''">
          {{ formatAmount(account.unrealizedPnl, 2) }}
        </span>
      </div>
    </div>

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

      <button type="button" class="pill-btn" @click="marginOpen = true">
        {{ marginMode === 'cross' ? t('futures.cross') : t('futures.isolated') }}
        <ChevronDown :size="12" aria-hidden="true" />
      </button>

      <button type="button" class="pill-btn leverage font-num" @click="leverageOpen = true">
        {{ leverage }}x
        <ChevronDown :size="12" aria-hidden="true" />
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

      <!-- 止盈/止损 -->
      <label class="tpsl-toggle">
        <input v-model="enableTpsl" type="checkbox" class="tpsl-check">
        <span>{{ t('futures.tpsl') }}</span>
      </label>

      <div v-if="enableTpsl" class="tpsl-grid">
        <AppInput
          v-model="takeProfit"
          type="number"
          numeric
          size="sm"
          min="0"
          inputmode="decimal"
          :label="t('futures.takeProfit')"
          :placeholder="t('trading.limitPlaceholder')"
        >
          <template #suffix>{{ quoteAsset }}</template>
        </AppInput>
        <AppInput
          v-model="stopLoss"
          type="number"
          numeric
          size="sm"
          min="0"
          inputmode="decimal"
          :label="t('futures.stopLoss')"
          :placeholder="t('trading.limitPlaceholder')"
        >
          <template #suffix>{{ quoteAsset }}</template>
        </AppInput>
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

      <!-- 币安式左右双按钮 -->
      <div class="dual-submit">
        <AppButton
          class="dual-btn"
          variant="positive"
          size="md"
          :disabled="submitting"
          @click="submit('buy')"
        >
          {{ positionMode === 'open' ? t('futures.openLong') : t('futures.closeShort') }}
        </AppButton>
        <AppButton
          class="dual-btn"
          variant="negative"
          size="md"
          :disabled="submitting"
          @click="submit('sell')"
        >
          {{ positionMode === 'open' ? t('futures.openShort') : t('futures.closeLong') }}
        </AppButton>
      </div>
    </div>

    <!-- 杠杆调节 -->
    <LeverageModal
      :open="leverageOpen"
      v-model="leverage"
      :symbol="symbol"
      @confirm="leverageOpen = false"
      @cancel="leverageOpen = false"
    />

    <!-- 保证金模式 -->
    <MarginModeModal
      :open="marginOpen"
      v-model="marginMode"
      @confirm="marginOpen = false"
      @cancel="marginOpen = false"
    />

    <!-- 市价/带TPSL 提交确认 -->
    <AppConfirmDialog
      :open="confirmOpen"
      :title="t('futures.confirmOrderTitle')"
      :description="t('futures.confirmOrderDesc')"
      :confirm-text="t('common.confirm')"
      :danger="false"
      @confirm="onConfirmSubmit"
      @cancel="confirmOpen = false"
    />
  </div>
</template>

<style scoped>
.futures-form {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

/* 账户摘要条 */
.account-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-3);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-input);
}

.acct-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.acct-item .kv-value {
  font-size: var(--text-caption);
}

.positive { color: var(--color-positive); }
.negative { color: var(--color-negative); }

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

.pill-btn {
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

.pill-btn.leverage {
  margin-left: 0;
  color: var(--color-warning);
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

/* TP/SL */
.tpsl-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
  cursor: pointer;
  user-select: none;
}

.tpsl-check {
  appearance: none;
  width: 14px;
  height: 14px;
  border: 1px solid var(--color-border-strong);
  border-radius: 3px;
  background: var(--color-surface-input);
  cursor: pointer;
  position: relative;
}

.tpsl-check:checked {
  background: var(--color-brand);
  border-color: var(--color-brand);
}

.tpsl-check:checked::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 1px;
  width: 4px;
  height: 8px;
  border: solid var(--color-bg);
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

.tpsl-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-2);
}

.calc-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--color-surface-input);
  border-radius: var(--radius-field);
}

.liq { color: var(--color-warning); }

.form-error {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-negative);
}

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
