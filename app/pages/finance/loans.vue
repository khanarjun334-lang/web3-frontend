<script setup lang="ts">
import { ref } from 'vue'
import { ChevronDown, Landmark } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppDropdownItem from '@/components/ui/AppDropdownItem.vue'
import { useToastStore } from '@/stores/toast'
definePageMeta({ title: 'Loans' })
const { t } = useI18n()
const toast = useToastStore()
const amount = ref('1000')
const collateral = ref('BTC')
function onBorrow(){ toast.push(t('finance.loanSubmitted'),'success') }
</script>
<template>
  <div class="page">
    <div class="hero">
    <img class="hero-art" src="/images/finance-loans.webp" alt="" loading="lazy"><Landmark :size="28" class="hero-icon"/><h1>{{ t('finance.loansTitle') }}</h1><p>{{ t('finance.loansDesc') }}</p></div>
    <AppPanel class="form-panel">
      <AppInput v-model="amount" :label="t('finance.loanAmountLabel')" type="number" numeric placeholder="1000" />
      <div class="row">
        <label class="label">{{ t('finance.collateral') }}</label>
        <AppDropdown align="start">
          <template #trigger>
            {{ collateral }} <ChevronDown :size="12" />
          </template>
          <AppDropdownItem :class="{ 'is-active': collateral === 'BTC' }" @click="collateral = 'BTC'">BTC</AppDropdownItem>
          <AppDropdownItem :class="{ 'is-active': collateral === 'ETH' }" @click="collateral = 'ETH'">ETH</AppDropdownItem>
          <AppDropdownItem :class="{ 'is-active': collateral === 'SOL' }" @click="collateral = 'SOL'">SOL</AppDropdownItem>
        </AppDropdown>
      </div>
      <div class="metrics">
        <div class="m"><span>{{ t('finance.ltv') }}</span><span class="font-num">65%</span></div>
        <div class="m"><span>{{ t('finance.apr') }}</span><span class="font-num">6.2%</span></div>
        <div class="m"><span>{{ t('finance.liquidationPrice') }}</span><span class="font-num">$62,400</span></div>
      </div>
      <AppButton variant="primary" block size="lg" @click="onBorrow">{{ t('finance.applyLoan') }}</AppButton>
    </AppPanel>
  </div>
</template>
<style scoped>
.page{ max-width:640px; margin:0 auto; padding: var(--space-10) var(--space-6); }
.hero{ text-align:center; margin-bottom: var(--space-6); position:relative; padding-top: 120px; }
.hero-icon{ color: var(--color-brand); margin-bottom: var(--space-2); }
h1{ font-size: var(--text-h1); margin:0 0 var(--space-2); }
p{ color: var(--color-text-secondary); }
.form-panel{ padding: var(--space-6); display:flex; flex-direction:column; gap: var(--space-4); }
.row{ display:flex; align-items:center; justify-content:space-between; gap: var(--space-3); }
.label{ font-size: var(--text-sm); color: var(--color-text-muted); }
.select{ padding:6px var(--space-3); border:1px solid var(--color-border-strong); border-radius: var(--radius-control); background: var(--color-surface); }
.metrics{ display:grid; grid-template-columns: repeat(3,1fr); gap: var(--space-3); padding: var(--space-3); background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-field); }
.m{ display:flex; flex-direction:column; gap:4px; font-size: var(--text-sm); }
.m span:first-child{ color: var(--color-text-muted); font-size: var(--text-caption); }

.hero-art{
  position:absolute; right:12px; top:12px; width:230px; height:auto;
  border-radius:18px; border:1px solid rgba(255,255,255,0.12);
  box-shadow: 0 14px 36px rgba(0,0,0,0.4);
}
@media(max-width:700px){ .hero-art{ position:static; width:180px; margin-bottom:12px; } }
</style>
