<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Check } from '@lucide/vue'
import SideSwitch from '@/components/trading/SideSwitch.vue'
import { useFuturesStore } from '@/stores/futures'
import { formatAmount, formatPrice } from '@/utils/format'
import { usePrecision } from '@/composables/usePrecision'
import { splitSymbol } from '@/utils/constants'
import type { OrderSide } from '@/types/order'
import type { MarginMode, PositionSide } from '@/types/position'

const store = useFuturesStore()
const { lastPrice, leverage, marginMode, submitting, symbol } = storeToRefs(store)
const { t } = useI18n()

const baseAsset = computed(() => splitSymbol(symbol.value).base)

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

/* 提交成功反馈：TradeForm 层业务状态，AppButton 保持通用 API */
const successTick = ref(false)
let successTimer: ReturnType<typeof setTimeout> | null = null

function markSuccess() {
  successTick.value = true
  if (successTimer) clearTimeout(successTimer)
  successTimer = setTimeout(() => {
    successTick.value = false
  }, 900)
}

onScopeDispose(() => {
  if (successTimer) clearTimeout(successTimer)
})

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
      error.value = t('futures.closeableNotEnough', { amount: formatAmount(closeableAmount.value, 4), asset: baseAsset.value })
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
    markSuccess()
  }
}

async function pickLeverage(lev: number) {
  await store.setLeverage(lev)
}

async function pickMarginMode(mode_: MarginMode) {
  await store.setMarginMode(mode_)
}

/* ---------- 基础组件适配 ---------- */
const modeOptions = computed(() => [
  { key: 'open', label: t('futures.open') },
  { key: 'close', label: t('futures.close') },
])

function setMode(v: string) {
  mode.value = v as FormMode
}

const typeOptions = computed(() => [
  { key: 'limit', label: t('trading.limit') },
  { key: 'market', label: t('trading.market') },
])

function setType(v: string) {
  orderType.value = v as 'limit' | 'market'
}

const leverageOptions = LEVERAGE_PRESETS.map((lev) => ({ value: String(lev), label: `${lev}x` }))

const leverageValue = computed({
  get: () => String(leverage.value),
  set: (v: string) => void pickLeverage(Number(v)),
})

const marginModeOptions = computed(() => [
  { value: 'isolated', label: t('futures.isolated') },
  { value: 'cross', label: t('futures.cross') },
])

const marginModeValue = computed({
  get: () => marginMode.value,
  set: (v: string) => void pickMarginMode(v as MarginMode),
})

function setSide(v: string) {
  side.value = v as PositionSide
}

/** 开多/开空、平多/平空随模式切换 */
const positiveLabel = computed(() =>
  mode.value === 'open' ? t('futures.openLong') : t('futures.closeLong'),
)
const negativeLabel = computed(() =>
  mode.value === 'open' ? t('futures.openShort') : t('futures.closeShort'),
)

/** 提交按钮语义色：平仓时方向反转（平多=卖出） */
const submitVariant = computed<'positive' | 'negative'>(() => {
  if (mode.value === 'close') return side.value === 'long' ? 'negative' : 'positive'
  return side.value === 'long' ? 'positive' : 'negative'
})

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
  <UiAppPanel class="order-form-panel" flush>
    <div class="mode-row">
      <UiAppTabs
        class="mode-tabs"
        size="sm"
        :tabs="modeOptions"
        :model-value="mode"
        @update:model-value="setMode"
      />
    </div>

    <SideSwitch
      class="side-row"
      :model-value="side"
      positive-value="long"
      :positive-label="positiveLabel"
      negative-value="short"
      :negative-label="negativeLabel"
      @update:model-value="setSide"
    />

    <div class="form-body">
      <div v-if="mode === 'open'" class="setting-row">
        <span class="setting-label">{{ t('futures.leverage') }}</span>
        <UiAppToggle
          v-model="leverageValue"
          size="xs"
          :options="leverageOptions"
          :aria-label="t('futures.leverage')"
        />
      </div>

      <div v-if="mode === 'open'" class="setting-row">
        <span class="setting-label">{{ t('futures.marginMode') }}</span>
        <UiAppToggle
          v-model="marginModeValue"
          size="xs"
          :options="marginModeOptions"
          :aria-label="t('futures.marginMode')"
        />
      </div>

      <UiAppTabs
        class="type-tabs"
        size="sm"
        :tabs="typeOptions"
        :model-value="orderType"
        @update:model-value="setType"
      />

      <div class="kv-row">
        <span class="kv-label">{{ mode === 'open' ? t('futures.availableUsdt') : t('futures.closeable') }}</span>
        <span class="kv-value font-num">
          {{ mode === 'open' ? formatAmount(available) : formatAmount(closeableAmount, 4) }}
        </span>
      </div>

      <UiAppInput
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
        <template #suffix>USDT</template>
      </UiAppInput>

      <div v-else class="market-hint">
        <span>{{ t('trading.marketHint') }}</span>
        <span class="market-ref">{{ t('trading.refPrice') }}
          <TradingPriceFlash
            :value="lastPrice"
            :text="formatPrice(lastPrice, priceDigits)"
          />
        </span>
      </div>

      <UiAppInput
        v-model="amount"
        type="number"
        numeric
        size="sm"
        step="0.001"
        min="0"
        inputmode="decimal"
        :label="`${t('trading.amountLabel')}(BTC)`"
        :placeholder="t('trading.amountPlaceholder')"
      >
        <template #suffix>BTC</template>
      </UiAppInput>

      <UiAppInput
        v-if="mode === 'open'"
        v-model="margin"
        type="number"
        numeric
        size="sm"
        step="1"
        min="0"
        inputmode="decimal"
        :label="t('futures.marginLabel')"
        :placeholder="t('futures.marginPlaceholder')"
      >
        <template #suffix>USDT</template>
      </UiAppInput>

      <div class="pct-row">
        <UiAppButton
          v-for="pct in PERCENTAGES"
          :key="pct"
          variant="ghost"
          size="sm"
          class="pct-btn"
          @click="applyPercentage(pct)"
        >
          {{ pct }}%
        </UiAppButton>
      </div>

      <div class="kv-row">
        <span class="kv-label">{{ t('futures.positionValue') }}</span>
        <span class="kv-value font-num">
          <TradingPriceFlash :value="total" :text="total !== null ? formatAmount(total, 2) : '--'" />
        </span>
      </div>

      <div v-if="mode === 'open'" class="kv-row">
        <span class="kv-label">{{ t('futures.leverage') }}</span>
        <span class="kv-value font-num lev-current">{{ leverage }}x</span>
      </div>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <UiAppButton
        class="submit-btn"
        block
        size="lg"
        :variant="submitVariant"
        :loading="submitting"
        type="button"
        @click="submit"
      >
        <template v-if="successTick">
          <Check :size="16" aria-hidden="true" />
          {{ t('trading.orderSubmitted') }}
        </template>
        <template v-else>
          {{
            mode === 'open'
              ? `${side === 'long' ? t('futures.openLong') : t('futures.openShort')} BTC`
              : `${side === 'long' ? t('futures.closeLong') : t('futures.closeShort')} BTC`
          }}
        </template>
      </UiAppButton>
    </div>
  </UiAppPanel>
</template>

<style scoped>
.order-form-panel {
  height: 100%;
  min-height: 0;
}

.mode-row {
  display: flex;
  padding: var(--space-2) var(--space-3) 0;
}

.mode-row .mode-tabs {
  align-self: flex-start;
}

.side-row {
  flex: 0 0 auto;
  border-bottom: 1px solid var(--color-border);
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

.setting-row {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.setting-label {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  flex: 0 0 auto;
  white-space: nowrap;
}

.type-tabs {
  align-self: flex-start;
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

.lev-current {
  color: var(--color-brand);
  font-weight: 600;
}

.market-hint {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  padding: var(--space-1) 0;
}

.market-ref {
  color: var(--color-text-secondary);
}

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

.form-error {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-negative);
}
</style>
