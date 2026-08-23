<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useTradingStore } from '@/stores/trading'
import { formatAmount, formatPrice } from '@/utils/format'
import { usePrecision } from '@/composables/usePrecision'
import type { OrderSide, OrderType } from '@/types/order'

const store = useTradingStore()
const { lastPrice, submitting } = storeToRefs(store)
const { t } = useI18n()

const PERCENTAGES = [25, 50, 75, 100]

const side = ref<OrderSide>('buy')
const orderType = ref<OrderType>('limit')
const price = ref<string>('')
const amount = ref<string>('')
const error = ref<string>('')

const refPrice = computed(() => {
  const p = parseFloat(price.value)
  return Number.isFinite(p) && p > 0 ? p : (lastPrice.value ?? 0)
})

/** 当前可用余额（买入用 USDT，卖出用 BTC） */
const availableBalance = computed(() => {
  const asset = side.value === 'buy' ? 'USDT' : 'BTC'
  return store.balanceOf(asset)?.available ?? 0
})

const total = computed(() => {
  const amt = parseFloat(amount.value)
  if (!Number.isFinite(amt) || amt <= 0) return null
  return amt * refPrice.value
})

const { digits: priceDigits } = usePrecision(lastPrice)

function parseInput(value: string): number | null {
  const n = parseFloat(value)
  return Number.isFinite(n) ? n : null
}

function applyPercentage(pct: number) {
  const priceForCalc = orderType.value === 'limit' ? refPrice.value : (lastPrice.value ?? 0)
  if (priceForCalc <= 0) return
  const amt = (availableBalance.value * pct) / 100 / priceForCalc
  amount.value = amt.toFixed(4)
  error.value = ''
}

function fillPrice(priceValue: number, fillSide: OrderSide, precision = 2) {
  side.value = fillSide
  orderType.value = 'limit'
  price.value = priceValue.toFixed(precision)
  error.value = ''
}

function validate(): boolean {
  const amt = parseInput(amount.value)
    if (amt === null || amt <= 0) {
      error.value = t('trading.enterAmount')
      return false
    }
    if (orderType.value === 'limit') {
      const p = parseInput(price.value)
      if (p === null || p <= 0) {
        error.value = t('trading.enterPrice')
        return false
      }
    }
    if (side.value === 'buy') {
      const priceForCalc = orderType.value === 'limit' ? refPrice.value : (lastPrice.value ?? 0)
      const cost = amt * priceForCalc
      if (priceForCalc > 0 && cost > availableBalance.value + 1e-8) {
        error.value = t('trading.insufficientBalance', { amount: formatAmount(availableBalance.value, 2) })
        return false
      }
    } else if (amt > availableBalance.value + 1e-8) {
      error.value = t('trading.exceedsBalance', { amount: formatAmount(availableBalance.value) })
      return false
    }
  return true
}

async function submit() {
  error.value = ''
  if (!validate()) return
  const p = parseInput(price.value)
  const amt = parseInput(amount.value) ?? 0
  const ok = await store.submitOrder({
    symbol: store.symbol,
    side: side.value,
    type: orderType.value,
    price: orderType.value === 'limit' ? (p ?? 0) : (lastPrice.value ?? 0),
    amount: amt,
  })
  if (ok) {
    amount.value = ''
  }
}

defineExpose({ fillPrice })
</script>

<template>
  <section class="order-form-panel">
    <div class="panel-head">
      <div class="side-tabs">
        <button
          type="button"
          class="side-tab buy"
          :class="{ active: side === 'buy' }"
          @click="side = 'buy'"
        >
          {{ t('trading.buy') }}
        </button>
        <button
          type="button"
          class="side-tab sell"
          :class="{ active: side === 'sell' }"
          @click="side = 'sell'"
        >
          {{ t('trading.sell') }}
        </button>
      </div>
    </div>

    <div class="form-body">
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
        <span class="balance-label">{{ t('trading.available') }}({{ side === 'buy' ? 'USDT' : 'BTC' }})</span>
        <span class="balance-value">{{ formatAmount(availableBalance) }}</span>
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
        <span class="total-label">{{ orderType === 'limit' ? t('trading.totalLabel') : t('trading.estTotal') }}(USDT)</span>
        <span class="total-value">
          {{ total !== null ? formatAmount(total, 2) : '--' }}
        </span>
      </div>

      <p v-if="error" class="form-error">{{ error }}</p>

      <button type="button" class="submit-btn" :class="side" :disabled="submitting" @click="submit">
        {{ submitting ? t('trading.submitting') : `${side === 'buy' ? t('trading.buy') : t('trading.sell')} BTC` }}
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

.side-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
}

.side-tab {
  border: none;
  border-bottom: 2px solid transparent;
  padding: 12px 0;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  color: var(--color-text-secondary);
  transition: color 0.15s;
}

.side-tab.buy.active {
  color: var(--color-up);
  border-bottom-color: var(--color-up);
}

.side-tab.sell.active {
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

.submit-btn.buy {
  background: var(--color-up);
}

.submit-btn.sell {
  background: var(--color-down);
}

.submit-btn:hover:not(:disabled) {
  opacity: 0.88;
}
</style>
