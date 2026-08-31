<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeftRight, Coins, RefreshCw, ChevronDown } from '@lucide/vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppDropdownItem from '@/components/ui/AppDropdownItem.vue'
import CoinIcon from '@/components/common/CoinIcon.vue'
import { useToastStore } from '@/stores/toast'

definePageMeta({ title: 'Swap' })
const { t } = useI18n()
const toast = useToastStore()

const fromAsset = ref('BTC')
const toAsset = ref('USDT')
const fromAmount = ref('')
const assets = ['BTC', 'ETH', 'SOL', 'BNB', 'USDT', 'USDC']

const rate = computed(() => {
  const mockRates: Record<string, number> = { BTC: 67240, ETH: 3420, SOL: 168, BNB: 605, USDT: 1, USDC: 1 }
  const from = mockRates[fromAsset.value] ?? 1
  const to = mockRates[toAsset.value] ?? 1
  return from / to
})

const toAmount = computed(() => {
  const v = parseFloat(fromAmount.value)
  if (!Number.isFinite(v) || v <= 0) return ''
  return (v * rate.value).toFixed(6).replace(/\.?0+$/, '')
})

function switchAssets() {
  const a = fromAsset.value
  fromAsset.value = toAsset.value
  toAsset.value = a
  fromAmount.value = toAmount.value
}

function onSwap() {
  const v = parseFloat(fromAmount.value)
  if (!Number.isFinite(v) || v <= 0) return
  toast.push(t('swap.success'), 'success')
  fromAmount.value = ''
}
</script>

<template>
  <div class="swap-page">
    <div class="swap-hero">
      <h1 class="title">{{ t('swap.title') }}</h1>
      <p class="desc">{{ t('swap.desc') }}</p>
    </div>

    <AppPanel class="swap-panel" flush>
      <div class="swap-form">
        <div class="field">
          <span class="field-label">{{ t('swap.from') }}</span>
          <div class="asset-row">
            <AppDropdown class="asset-dropdown" align="start">
              <template #trigger>
                <CoinIcon :asset="fromAsset" :size="18" />
                <span class="asset-code font-num">{{ fromAsset }}</span>
                <ChevronDown :size="12" class="dd-caret" />
              </template>
              <AppDropdownItem v-for="a in assets" :key="a" :class="{ 'is-active': fromAsset === a }" @click="fromAsset = a">
                <CoinIcon :asset="a" :size="16" /> {{ a }}
              </AppDropdownItem>
            </AppDropdown>
            <AppInput v-model="fromAmount" type="number" numeric placeholder="0.00" class="amount-input" />
          </div>
        </div>

        <button type="button" class="switch-btn" @click="switchAssets" :aria-label="t('swap.swapBtn')">
          <ArrowLeftRight :size="16" />
        </button>

        <div class="field">
          <span class="field-label">{{ t('swap.to') }}</span>
          <div class="asset-row">
            <AppDropdown class="asset-dropdown" align="start">
              <template #trigger>
                <CoinIcon :asset="toAsset" :size="18" />
                <span class="asset-code font-num">{{ toAsset }}</span>
                <ChevronDown :size="12" class="dd-caret" />
              </template>
              <AppDropdownItem v-for="a in assets" :key="a" :class="{ 'is-active': toAsset === a }" @click="toAsset = a">
                <CoinIcon :asset="a" :size="16" /> {{ a }}
              </AppDropdownItem>
            </AppDropdown>
            <div class="amount-preview font-num">{{ toAmount || '0.00' }} <span class="muted">{{ toAsset }}</span></div>
          </div>
        </div>

        <div class="rate-box">
          <span class="rate-label">{{ t('swap.rate') }}</span>
          <span class="rate-value font-num">1 {{ fromAsset }} ≈ {{ rate.toFixed(6) }} {{ toAsset }}</span>
          <RefreshCw :size="12" class="rate-icon" />
        </div>

        <AppButton variant="primary" block size="lg" :disabled="!fromAmount || parseFloat(fromAmount) <= 0" @click="onSwap">
          <Coins :size="16" />{{ t('swap.swapBtn') }} {{ fromAsset }} → {{ toAsset }}
        </AppButton>
        <p class="hint"><Coins :size="12" />{{ t('swap.preview') }} · 0.1% {{ t('common.soon') }}</p>
      </div>
    </AppPanel>
  </div>
</template>

<style scoped>
.swap-page{ max-width: 560px; margin:0 auto; padding: var(--space-10) var(--space-6) var(--space-12); }
.swap-hero{ margin-bottom: var(--space-6); text-align:center; }
.title{ font-size: var(--text-display); font-weight:700; margin:0 0 var(--space-2); }
.desc{ font-size: var(--text-body); color: var(--color-text-secondary); margin:0 auto; max-width:480px; }
.swap-panel{ padding: var(--space-6); }
.swap-form{ display:flex; flex-direction:column; gap: var(--space-4); }
.field{ display:flex; flex-direction:column; gap: var(--space-2); }
.field-label{ font-size: var(--text-caption); color: var(--color-text-muted); font-weight:600; letter-spacing:.04em; text-transform:uppercase; }
.asset-row{ display:flex; align-items:center; gap: var(--space-3); padding: var(--space-2) var(--space-3); background: var(--color-surface-input); border:1px solid var(--color-border); border-radius: var(--radius-field); min-height:56px; }
.asset-dropdown :deep(.dd-trigger){ background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-control); padding: 6px 10px; min-width: 96px; justify-content: space-between; }
.asset-code{ font-weight:700; font-size:13px; }
.dd-caret{ opacity:0.6; }
.amount-input{ flex:1; min-width:0; }
.amount-input :deep(.input-shell){ border:none; background: transparent; padding:0; height:auto; }
.amount-input :deep(input){ text-align:right; font-size:18px; font-weight:600; }
.amount-preview{ flex:1; text-align:right; font-weight:600; color: var(--color-text-primary); }
.muted{ color: var(--color-text-muted); }
.switch-btn{ align-self:center; width:36px; height:36px; border-radius:50%; border:1px solid var(--color-border-strong); background: var(--color-surface); color: var(--color-text-secondary); display:flex; align-items:center; justify-content:center; cursor:pointer; transition: all var(--motion-fast) var(--ease-standard); }
.switch-btn:hover{ color: var(--color-brand); border-color: var(--color-brand); transform: rotate(180deg); }
.rate-box{ display:flex; align-items:center; gap: var(--space-2); padding: var(--space-2) var(--space-3); background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-control); font-size: var(--text-caption); }
.rate-label{ color: var(--color-text-muted); }
.rate-value{ color: var(--color-text-primary); font-weight:600; flex:1; text-align:right; }
.rate-icon{ color: var(--color-text-muted); }
.hint{ margin:0; font-size: var(--text-caption); color: var(--color-text-muted); display:flex; align-items:center; gap:6px; justify-content:center; }
</style>
