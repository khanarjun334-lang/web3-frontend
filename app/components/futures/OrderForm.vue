<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useFuturesStore } from '@/stores/futures'
import { formatAmount, formatPrice } from '@/utils/format'
import { usePrecision } from '@/composables/usePrecision'
import type { OrderSide } from '@/types/order'
import type { MarginMode, PositionSide } from '@/types/position'

const store = useFuturesStore()
const { lastPrice, leverage, marginMode, submitting } = storeToRefs(store)
const { t } = useI18n()

/** 杠杆档位：1x/2x/5x/10x/20x/50x */
const LEVERAGE_PRESETS = [1, 2, 5, 10, 20, 50]
const PERCENTAGES = [25, 50, 75, 100]

type FormMode = 'open' | 'close'

const mode = ref<FormMode>('open')
const side = ref<PositionSide>('long')
const orderType = ref<'limit' | 'market'>('limit')
const price = ref<string>('')
const amount = ref<string>('')
const margin = ref<string>('')
const error = ref<string>('')

const refPrice = computed(() => {
  const p = parseFloat(price.value)
  return Number.isFinite(p) && p > 0 ? p : (lastPrice.value ?? 0)
})

/** 可用余额（U 本位合约，以 USDT 为保证金） */
const available = computed(() => store.balanceOf('USDT')?.available ?? 0)

/** 平仓模式下，当前选中方向的持仓（用于计算可平数量） */
const closingPosition = computed(() => store.positions.find((p) => p.side === side.value) ?? null)

/** 可平数量：平仓模式下取对应持仓数量，否则按可用余额计算 */
const closeableAmount = computed(() => closingPosition.value?.size ?? 0)

const total = computed(() => {
  const amt = parseFloat(amount.value)
  if (!Number.isFinite(amt) || amt <= 0) return null
  return amt * refPrice.value
})

const { digits: priceDigits } = usePrecision(lastPrice)

/**
 * 金额 ↔ 保证金 双向同步（保证金 = 仓位价值 / 杠杆）。
 * Vue watcher 为异步批量触发，布尔锁无法拦截链式触发；
 * 这里记录最后编辑的字段作为同步方向，程序回写值稳定后链条自然收敛。
 */
type SyncSource = 'amount' | 'margin'
let lastEdited: SyncSource = 'amount'

function syncMarginFromAmount() {
  const amt = parseFloat(amount.value)
  if (Number.isFinite(amt) && amt > 0 && refPrice.value > 0 && leverage.value > 0) {
    margin.value = ((amt * refPrice.value) / leverage.value).toFixed(2)
  }
}
function syncAmountFromMargin() {
  const m = parseFloat(margin.value)
  if (Number.isFinite(m) && m > 0 && refPrice.value > 0 && leverage.value > 0) {
    amount.value = ((m * leverage.value) / refPrice.value).toFixed(4)
  }
}

watch(amount, () => {
  lastEdited = 'amount'
  syncMarginFromAmount()
})

watch(margin, () => {
  lastEdited = 'margin'
  syncAmountFromMargin()
})

watch([refPrice, leverage], () => {
  if (lastEdited === 'margin') {
    syncAmountFromMargin()
  } else {
    syncMarginFromAmount()
  }
})

function applyPercentage(pct: number) {
  const priceForCalc = orderType.value === 'limit' ? refPrice.value : (lastPrice.value ?? 0)
  if (priceForCalc <= 0) return
  if (mode.value === 'open') {
    if (leverage.value <= 0) return
    const amt = (available.value * pct * leverage.value) / 100 / priceForCalc
    amount.value = amt.toFixed(4)
  } else {
    const amt = (closeableAmount.value * pct) / 100
    amount.value = amt.toFixed(4)
  }
  error.value = ''
}

function validate(): boolean {
  const amt = parseFloat(amount.value)
  if (!Number.isFinite(amt) || amt <= 0) {
    error.value = t('futures.enterAmount')
    return false
  }
  if (orderType.value === 'limit') {
    const p = parseFloat(price.value)
    if (!Number.isFinite(p) || p <= 0) {
      error.value = t('futures.enterPrice')
      return false
    }
  }
  if (mode.value === 'close') {
    if (closeableAmount.value <= 0) {
      error.value = t('futures.noPosition')
      return false
    }
    if (amt > closeableAmount.value + 1e-8) {
      error.value = t('futures.closeableNotEnough', { amount: formatAmount(closeableAmount.value, 4) })
      return false
    }
  } else {
    const marginNeeded = total.value !== null ? total.value / leverage.value : 0
    if (marginNeeded > available.value + 1e-8) {
      error.value = t('futures.marginNotEnough', { amount: formatAmount(available.value) })
      return false
    }
  }
  return true
}

async function submit() {
  error.value = ''
  if (!validate()) return
  const p = parseFloat(price.value)
  const amt = parseFloat(amount.value) ?? 0
  let ok: boolean
  if (mode.value === 'close') {
    // 平多 = 卖出，平空 = 买入
    ok = await store.submitCloseOrder({
      symbol: store.symbol,
      side: side.value === 'long' ? 'sell' : 'buy',
      type: orderType.value,
      price: orderType.value === 'limit' ? (p ?? 0) : (lastPrice.value ?? 0),
      amount: amt,
    })
  } else {
    ok = await store.submitOrder({
      symbol: store.symbol,
      side: side.value === 'long' ? 'buy' : 'sell',
      type: orderType.value,
      price: orderType.value === 'limit' ? (p ?? 0) : (lastPrice.value ?? 0),
      amount: amt,
      leverage: leverage.value,
      marginMode: marginMode.value,
    })
  }
  if (ok) {
    amount.value = ''
    margin.value = ''
  }
}

async function pickLeverage(lev: number) {
  await store.setLeverage(lev)
}

async function pickMarginMode(mode_: MarginMode) {
  await store.setMarginMode(mode_)
}

/** 盘口点击联动：填入价格并切换方向（开多/开空），价格精度跟随盘口设置 */
function fillPrice(priceValue: number, fillSide: OrderSide, precision = 2) {
  mode.value = 'open'
  side.value = fillSide === 'buy' ? 'long' : 'short'
  orderType.value = 'limit'
  price.value = priceValue.toFixed(precision)
  error.value = ''
}

defineExpose({ fillPrice })
</script>

<template>
  <section class="order-form-panel">
    <div class="panel-head">
      <div class="mode-tabs">
        <button
          type="button"
          class="mode-tab"
          :class="{ active: mode === 'open' }"
          @click="mode = 'open'"
        >
          {{ t('futures.open') }}
        </button>
        <button
          type="button"
          class="mode-tab"
          :class="{ active: mode === 'close' }"
          @click="mode = 'close'"
        >
          {{ t('futures.close') }}
        </button>
      </div>
      <div class="side-tabs">
        <button
          type="button"
          class="side-tab long"
          :class="{ active: side === 'long' }"
          @click="side = 'long'"
        >
          {{ mode === 'open' ? t('futures.openLong') : t('futures.closeLong') }}
        </button>
        <button
          type="button"
          class="side-tab short"
          :class="{ active: side === 'short' }"
          @click="side = 'short'"
        >
          {{ mode === 'open' ? t('futures.openShort') : t('futures.closeShort') }}
        </button>
      </div>
    </div>

    <div class="form-body">
      <div v-if="mode === 'open'" class="leverage-row">
        <span class="row-label">{{ t('futures.leverage') }}</span>
        <div class="leverage-btns">
          <button
            v-for="lev in LEVERAGE_PRESETS"
            :key="lev"
            type="button"
            class="lev-btn"
            :class="{ active: lev === leverage }"
            @click="pickLeverage(lev)"
          >
            {{ lev }}x
          </button>
        </div>
        <span class="lev-current">{{ leverage }}x</span>
      </div>

      <div v-if="mode === 'open'" class="margin-row">
        <span class="row-label">{{ t('futures.marginMode') }}</span>
        <div class="margin-toggle">
          <button
            type="button"
            :class="{ active: marginMode === 'isolated' }"
            @click="pickMarginMode('isolated')"
          >
            {{ t('futures.isolated') }}
          </button>
          <button
            type="button"
            :class="{ active: marginMode === 'cross' }"
            @click="pickMarginMode('cross')"
          >
            {{ t('futures.cross') }}
          </button>
        </div>
      </div>

      <div class="type-tabs">
        <button
          type="button"
          :class="{ active: orderType === 'limit' }"
          @click="orderType = 'limit'"
        >
          {{ t('trading.limit') }}
        </button>
        <button
          type="button"
          :class="{ active: orderType === 'market' }"
          @click="orderType = 'market'"
        >
          {{ t('trading.market') }}
        </button>
      </div>

      <div class="balance-row">
        <span class="balance-label">{{ mode === 'open' ? t('futures.availableUsdt') : t('futures.closeable') }}</span>
        <span class="balance-value">
          {{ mode === 'open' ? formatAmount(available) : formatAmount(closeableAmount, 4) }}
        </span>
      </div>

      <label v-if="orderType === 'limit'" class="field">
        <span class="field-label">{{ t('trading.priceLabel') }}</span>
        <span class="input-wrap">
          <input v-model="price" type="number" min="0" step="0.1" :placeholder="t('trading.limitPlaceholder')" />
          <span class="input-suffix">USDT</span>
        </span>
      </label>

      <div v-else class="market-hint">
        <span>{{ t('trading.marketHint') }}</span>
        <span class="market-ref"
          >{{ t('trading.refPrice') }} {{ lastPrice !== null ? formatPrice(lastPrice, priceDigits) : '--' }}</span
        >
      </div>

      <label class="field">
        <span class="field-label">{{ t('trading.amountLabel') }}(BTC)</span>
        <span class="input-wrap">
          <input v-model="amount" type="number" min="0" step="0.001" :placeholder="t('trading.amountPlaceholder')" />
          <span class="input-suffix">BTC</span>
        </span>
      </label>

      <label v-if="mode === 'open'" class="field">
        <span class="field-label">{{ t('futures.marginLabel') }}</span>
        <span class="input-wrap">
          <input
            v-model="margin"
            type="number"
            min="0"
            step="1"
            :placeholder="t('futures.marginPlaceholder')"
          />
          <span class="input-suffix">USDT</span>
        </span>
      </label>

      <div class="pct-row">
        <button
          v-for="pct in PERCENTAGES"
          :key="pct"
          type="button"
          class="pct-btn"
          @click="applyPercentage(pct)"
        >
          {{ pct }}%
        </button>
      </div>

      <div class="total-row">
        <span class="total-label">{{ t('futures.positionValue') }}</span>
        <span class="total-value">{{ total !== null ? formatAmount(total, 2) : '--' }}</span>
      </div>

      <div v-if="mode === 'open'" class="total-row">
        <span class="total-label">{{ t('futures.leverage') }}</span>
        <span class="total-value">{{ leverage }}x</span>
      </div>

      <p v-if="error" class="form-error">{{ error }}</p>

      <button
        type="button"
        class="submit-btn"
        :class="mode === 'close' ? (side === 'long' ? 'short' : 'long') : side"
        :disabled="submitting"
        @click="submit"
      >
        {{
          submitting
            ? t('trading.submitting')
            : mode === 'open'
              ? `${side === 'long' ? t('futures.openLong') : t('futures.openShort')} BTC`
              : `${side === 'long' ? t('futures.closeLong') : t('futures.closeShort')} BTC`
        }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.order-form-panel {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.panel-head {
  padding: 0;
}

.mode-tabs {
  display: flex;
  gap: 4px;
  padding: 6px 10px 0;
}

.mode-tab {
  border: none;
  background: transparent;
  color: var(--color-text-tertiary);
  font-size: 12px;
  padding: 2px 10px;
  cursor: pointer;
  border-radius: 4px;
}

.mode-tab.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
  font-weight: 600;
}

.side-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin-top: 6px;
}

.side-tab {
  border: none;
  border-bottom: 2px solid transparent;
  padding: 10px 0;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  color: var(--color-text-secondary);
  transition: color 0.15s;
}

.side-tab.long.active {
  color: var(--color-up);
  border-bottom-color: var(--color-up);
}

.side-tab.short.active {
  color: var(--color-down);
  border-bottom-color: var(--color-down);
}

.form-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}

.leverage-row,
.margin-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.row-label {
  font-size: 12px;
  color: var(--color-text-tertiary);
  flex: 0 0 auto;
}

.leverage-btns {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  flex: 1 1 auto;
}

.lev-btn {
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-family: var(--font-mono);
  transition: all 0.15s;
}

.lev-btn:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.lev-btn.active {
  border-color: var(--color-accent);
  color: var(--color-accent);
  background: rgba(79, 140, 255, 0.1);
  font-weight: 600;
}

.lev-current {
  font-size: 13px;
  font-family: var(--font-mono);
  color: var(--color-accent);
  font-weight: 600;
  flex: 0 0 auto;
}

.margin-toggle {
  display: flex;
  border: 1px solid var(--color-border-strong);
  border-radius: 4px;
  overflow: hidden;
}

.margin-toggle button {
  border: none;
  background: transparent;
  color: var(--color-text-tertiary);
  font-size: 12px;
  padding: 4px 14px;
  cursor: pointer;
}

.margin-toggle button.active {
  background: var(--color-bg-hover);
  color: var(--color-text);
  font-weight: 600;
}

.type-tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--color-border);
  padding-bottom: 8px;
}

.type-tabs button {
  border: none;
  background: transparent;
  color: var(--color-text-tertiary);
  font-size: 12px;
  padding: 2px 8px;
  cursor: pointer;
  border-radius: 4px;
}

.type-tabs button.active {
  color: var(--color-text);
  background: var(--color-bg-hover);
  font-weight: 600;
}

.balance-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.balance-label {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.balance-value {
  font-size: 13px;
  color: var(--color-text);
  font-family: var(--font-mono);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  color: var(--color-text-secondary);
}

.input-wrap {
  display: flex;
  align-items: center;
  background: var(--color-bg-input);
  border: 1px solid var(--color-border-strong);
  border-radius: 6px;
  padding: 0 10px;
  height: 38px;
}

.input-wrap:focus-within {
  border-color: var(--color-accent);
}

.input-wrap input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  color: var(--color-text);
  font-size: 14px;
  font-family: var(--font-mono);
  min-width: 0;
}

.input-wrap input::placeholder {
  color: var(--color-text-tertiary);
}

.input-suffix {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.market-hint {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--color-text-tertiary);
  padding: 6px 0;
}

.market-ref {
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
}

.pct-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.pct-btn {
  border: 1px solid var(--color-border-strong);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 12px;
  padding: 6px 0;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s;
}

.pct-btn:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.total-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.total-label {
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.total-value {
  font-size: 13px;
  color: var(--color-text);
  font-family: var(--font-mono);
}

.form-error {
  margin: 0;
  font-size: 12px;
  color: var(--color-down);
}

.submit-btn {
  border: none;
  border-radius: 6px;
  height: 40px;
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  cursor: pointer;
  transition: opacity 0.15s;
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.submit-btn.long {
  background: var(--color-up);
}

.submit-btn.short {
  background: var(--color-down);
}

.submit-btn:hover:not(:disabled) {
  opacity: 0.88;
}
</style>
