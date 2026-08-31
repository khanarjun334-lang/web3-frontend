<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatAmount, formatPrice } from '@/utils/format'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'

const props = defineProps<{
  baseAsset: string
  quoteAsset: string
  lastPrice: number | null
  submitting: boolean
}>()

const emit = defineEmits<{
  (e: 'submit', payload: { side: 'buy' | 'sell'; price: number | null; amount: number; leverage: number; type: 'limit' | 'market' }): void
}>()

const { t } = useI18n()

const side = ref<'buy' | 'sell'>('buy')
const orderType = ref<'limit' | 'market'>('limit')
const price = ref('')
const amount = ref('')
const leverage = ref(3)
const error = ref('')

const LEVELS = [2, 3, 5, 10]

const refPrice = computed(() => {
  const p = parseFloat(price.value)
  if (orderType.value === 'limit') return Number.isFinite(p) && p > 0 ? p : null
  return props.lastPrice
})

const notional = computed(() => {
  const p = refPrice.value
  const a = parseFloat(amount.value)
  if (!p || !Number.isFinite(a) || a <= 0) return null
  return p * a
})

const marginNeed = computed(() => notional.value !== null ? notional.value / leverage.value : null)

const riskNote = computed(() => {
  if (leverage.value >= 10) return t('margin.riskHigh')
  if (leverage.value >= 5) return t('margin.riskMedium')
  return t('margin.riskLow')
})

function validate(): boolean {
  const a = parseFloat(amount.value)
  if (!Number.isFinite(a) || a <= 0) { error.value = t('trading.enterAmount'); return false }
  if (orderType.value === 'limit') {
    const p = parseFloat(price.value)
    if (!Number.isFinite(p) || p <= 0) { error.value = t('trading.enterPrice'); return false }
  }
  return true
}

function submit() {
  error.value = ''
  if (!validate()) return
  const p = orderType.value === 'limit' ? parseFloat(price.value) : null
  emit('submit', { side: side.value, price: p, amount: parseFloat(amount.value), leverage: leverage.value, type: orderType.value })
}
</script>

<template>
  <div class="margin-form">
    <div class="side-seg">
      <button type="button" class="seg-btn" :class="{ active: side === 'buy' }" @click="side = 'buy'">{{ t('trading.buy') }}</button>
      <button type="button" class="seg-btn sell" :class="{ active: side === 'sell' }" @click="side = 'sell'">{{ t('trading.sell') }}</button>
    </div>

    <div class="form-body">
      <UiAppTabs
        size="sm"
        :tabs="[{ key: 'limit', label: t('trading.limit') }, { key: 'market', label: t('trading.market') }]"
        :model-value="orderType"
        @update:model-value="orderType = $event as any"
      />

      <AppInput
        v-if="orderType === 'limit'"
        v-model="price"
        type="number"
        numeric
        size="sm"
        :label="t('trading.priceLabel')"
        :placeholder="t('trading.limitPlaceholder')"
      >
        <template #suffix>{{ quoteAsset }}</template>
      </AppInput>
      <div v-else class="market-hint">
        <span>{{ t('trading.marketHint') }}</span>
        <span class="market-ref">{{ t('trading.refPrice') }} <span class="font-num">{{ formatPrice(lastPrice, 2) }}</span></span>
      </div>

      <AppInput
        v-model="amount"
        type="number"
        numeric
        size="sm"
        :label="`${t('trading.amountLabel')}(${baseAsset})`"
        :placeholder="t('trading.amountPlaceholder')"
      >
        <template #suffix>{{ baseAsset }}</template>
      </AppInput>

      <div class="lev-row">
        <span class="kv-label">{{ t('margin.leverage') }}</span>
        <div class="lev-seg">
          <button v-for="lv in LEVELS" :key="lv" type="button" class="lev-btn" :class="{ active: leverage === lv }" @click="leverage = lv">{{ lv }}x</button>
        </div>
      </div>
      <div class="risk-line">
        <span class="risk-dot" :class="leverage >= 10 ? 'high' : leverage >= 5 ? 'mid' : 'low'"></span>
        <span class="risk-text">{{ riskNote }}</span>
      </div>

      <div class="calc-box">
        <div class="kv-row"><span class="kv-label">{{ t('margin.notional') }}({{ quoteAsset }})</span><span class="kv-value font-num">{{ notional !== null ? formatAmount(notional, 2) : '--' }}</span></div>
        <div class="kv-row"><span class="kv-label">{{ t('margin.marginNeed') }}({{ quoteAsset }})</span><span class="kv-value font-num">{{ marginNeed !== null ? formatAmount(marginNeed, 2) : '--' }}</span></div>
      </div>

      <p v-if="error" class="form-error" role="alert">{{ error }}</p>

      <AppButton block :variant="side === 'buy' ? 'positive' : 'negative'" :loading="submitting" @click="submit">
        {{ side === 'buy' ? t('margin.buyLong') : t('margin.sellShort') }} {{ baseAsset }}
      </AppButton>
    </div>
  </div>
</template>

<style scoped>
.margin-form { display:flex; flex-direction:column; height:100%; min-height:0; }
.side-seg { display:flex; gap:1px; padding: var(--space-2); border-bottom:1px solid var(--color-border); }
.seg-btn { flex:1; height:36px; border:none; border-radius:var(--radius-control); background:var(--color-surface-input); color:var(--color-text-secondary); font-weight:700; cursor:pointer; }
.seg-btn.active { background: var(--color-positive); color: #fff; }
.seg-btn.sell.active { background: var(--color-negative); }
.form-body { padding: var(--space-3); display:flex; flex-direction:column; gap: var(--space-3); flex:1; overflow-y:auto; }
.market-hint { display:flex; flex-direction:column; gap: var(--space-1); font-size: var(--text-caption); color: var(--color-text-muted); }
.market-ref { color: var(--color-text-secondary); }
.lev-row { display:flex; align-items:center; justify-content:space-between; gap: var(--space-2); }
.kv-label { font-size: var(--text-caption); color: var(--color-text-muted); }
.lev-seg { display:flex; gap:4px; }
.lev-btn { min-width:36px; height:26px; padding:0 var(--space-2); border:1px solid var(--color-border-strong); background:transparent; border-radius: var(--radius-control); color:var(--color-text-secondary); font-size:var(--text-caption); font-weight:600; cursor:pointer; }
.lev-btn.active { border-color: var(--color-brand); color: var(--color-brand); background: var(--color-brand-soft); }
.risk-line { display:flex; align-items:center; gap:6px; font-size: var(--text-caption); color: var(--color-text-muted); }
.risk-dot { width:8px; height:8px; border-radius:50%; }
.risk-dot.low { background: var(--color-positive); }
.risk-dot.mid { background: var(--color-warning); }
.risk-dot.high { background: var(--color-negative); }
.calc-box { display:flex; flex-direction:column; gap: var(--space-2); padding: var(--space-3); background: var(--color-surface-input); border-radius: var(--radius-field); }
.kv-row { display:flex; justify-content:space-between; gap: var(--space-2); }
.kv-value { font-size: var(--text-sm); color: var(--color-text-primary); }
.form-error { margin:0; font-size:var(--text-caption); color:var(--color-negative); }
</style>
