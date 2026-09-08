<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { Check } from '@lucide/vue'
import SideSwitch from '@/components/trading/SideSwitch.vue'
import { useTradingStore } from '@/stores/trading'
import { formatAmount, formatPrice } from '@/utils/format'
import { usePrecision } from '@/composables/usePrecision'
import { splitSymbol } from '@/utils/constants'
import type { OrderSide, OrderType } from '@/types/order'

const store = useTradingStore()
const { lastPrice, submitting, symbol } = storeToRefs(store)
const { t } = useI18n()

const baseAsset = computed(() => splitSymbol(symbol.value).base)
const quoteAsset = computed(() => splitSymbol(symbol.value).quote)

const PERCENTAGES = [25, 50, 75, 100]

const side = ref<OrderSide>('buy')
const orderType = ref<OrderType>('limit')
const price = ref<string>('')
const amount = ref<string>('')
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

/** 当前可用余额（买入用计价币，卖出用基准币） */
const availableBalance = computed(() => {
  const asset = side.value === 'buy' ? quoteAsset.value : baseAsset.value
  return store.balanceOf(asset)?.available ?? 0
})

const total = computed(() => {
  const amt = parseFloat(amount.value)
  if (!Number.isFinite(amt) || amt <= 0) return null
  return amt * refPrice.value
})

const { digits: priceDigits } = usePrecision(lastPrice)

/* ---------- 基础组件适配 ---------- */
const typeOptions = computed(() => [
  { key: 'limit', label: t('trading.limit') },
  { key: 'market', label: t('trading.market') },
])

function setType(v: string) {
  orderType.value = v as OrderType
}

function setSide(v: string) {
  side.value = v as OrderSide
}

function parseInput(value: unknown): number | null {
  // 表单值经跨组件 v-model 传进来可能是 number（如数字键盘输入），先收窄再校验
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  const v = value.trim()
  // 严格数字：拒绝 12abc / 1e5 / 空格内嵌等 parseFloat 宽松 case
  if (!/^-?\d+(\.\d+)?$/.test(v)) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function applyPercentage(pct: number) {
  const priceForCalc = orderType.value === 'limit' ? refPrice.value : (lastPrice.value ?? 0)
  if (priceForCalc <= 0) return
  const amt = (availableBalance.value * pct) / 100 / priceForCalc
  // 向下取整到 4 位（买少卖少）：toFixed 四舍五入可能向上进位，100% 后反而过不了余额校验
  amount.value = String(Math.floor(amt * 1e4) / 1e4)
  activePct.value = pct
  error.value = ''
}

/** 百分比快捷键选中态：用户手动改数量时清除（价格联动不清除） */
const activePct = ref<number | null>(null)

function onManualAmountInput() {
  activePct.value = null
}

// 切换交易对时清空上一币种的价格/数量与错误提示，防止旧价格误提交到新交易对
watch(symbol, () => {
  price.value = ''
  amount.value = ''
  error.value = ''
  activePct.value = null
})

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
      // 市价单行情未就绪时禁止提交，而不是跳过余额校验放行
      if (priceForCalc <= 0) {
        error.value = t('trading.priceNotReady')
        return false
      }
      const cost = amt * priceForCalc
      if (cost > availableBalance.value + 1e-8) {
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
    symbol: symbol.value,
    side: side.value,
    type: orderType.value,
    price: orderType.value === 'limit' ? (p ?? 0) : (lastPrice.value ?? 0),
    amount: amt,
  })
  if (ok) {
    amount.value = ''
    markSuccess()
  }
}

defineExpose({ fillPrice })
</script>

<template>
  <UiAppPanel class="order-form-panel" flush>
    <SideSwitch
      class="side-row"
      :model-value="side"
      positive-value="buy"
      :positive-label="t('trading.buy')"
      negative-value="sell"
      :negative-label="t('trading.sell')"
      @update:model-value="setSide"
    />

    <div class="form-body">
      <UiAppTabs
        class="type-tabs"
        size="sm"
        :tabs="typeOptions"
        :model-value="orderType"
        @update:model-value="setType"
      />

      <div class="kv-row">
        <span class="kv-label">{{ t('trading.available') }}({{ side === 'buy' ? quoteAsset : baseAsset }})</span>
        <span class="kv-value font-num">{{ formatAmount(availableBalance) }}</span>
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
        <template #suffix>{{ quoteAsset }}</template>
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
        :label="`${t('trading.amountLabel')}(${baseAsset})`"
        :placeholder="t('trading.amountPlaceholder')"
        @update:model-value="onManualAmountInput"
      >
        <template #suffix>{{ baseAsset }}</template>
      </UiAppInput>

      <div class="pct-row">
        <UiAppButton
          v-for="pct in PERCENTAGES"
          :key="pct"
          variant="ghost"
          size="sm"
          class="pct-btn"
          :class="{ active: activePct === pct }"
          @click="applyPercentage(pct)"
        >
          {{ pct }}%
        </UiAppButton>
      </div>

      <div class="kv-row">
        <span class="kv-label">{{ orderType === 'limit' ? t('trading.totalLabel') : t('trading.estTotal') }}({{ quoteAsset }})</span>
        <span class="kv-value font-num">
          <TradingPriceFlash :value="total" :text="total !== null ? formatAmount(total, 2) : '--'" />
        </span>
      </div>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <UiAppButton
        class="submit-btn"
        block
        size="lg"
        :variant="side === 'buy' ? 'positive' : 'negative'"
        :loading="submitting"
        type="button"
        @click="submit"
      >
        <template v-if="successTick">
          <Check :size="16" aria-hidden="true" />
          {{ t('trading.orderSubmitted') }}
        </template>
        <template v-else>
          {{ `${side === 'buy' ? t('trading.buy') : t('trading.sell')} ${baseAsset}` }}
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

/* 选中态：brand 染色明确「当前数量来自这档快捷键」，手动改数量即清除 */
.pct-row :deep(.app-btn.active) {
  background: var(--color-brand-soft);
  color: var(--color-brand);
  font-weight: 600;
}

.form-error {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-negative);
}
</style>
