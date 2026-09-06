<script setup lang="ts">
import { ref } from 'vue'
import { Coins } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import { useToastStore } from '@/stores/toast'
definePageMeta({ title: 'Dual Investment' })
const { t } = useI18n()
const toast=useToastStore()
const amount=ref('0.5')
const target=ref('75000')
function onSubscribe(){ toast.push(t('earn.subscribed'),'success') }
</script>
<template>
  <div class="page">
    <div class="hero">
    <img class="hero-art" src="/images/finance-dual.webp" alt="" loading="lazy"><Coins :size="28" class="hero-icon"/><h1>{{ t('finance.dualTitle') }}</h1><p>{{ t('finance.dualDesc') }}</p></div>
    <AppPanel class="form-panel">
      <AppInput v-model="amount" :label="t('finance.dualAmountLabel')" type="number" numeric placeholder="0.5" />
      <AppInput v-model="target" :label="t('finance.dualStrikeLabel')" type="number" numeric placeholder="75000" />
      <div class="preview">
        <div class="row"><span>{{ t('finance.apr') }}</span><span class="font-num up">28.5% ~ 45%</span></div>
        <div class="row"><span>{{ t('finance.settleDate') }}</span><span>{{ t('finance.in7Days') }}</span></div>
        <div class="row"><span>{{ t('finance.exercise') }}</span><span>{{ t('finance.exerciseRule') }}</span></div>
      </div>
      <AppButton variant="primary" block @click="onSubscribe">{{ t('finance.subscribeDual') }}</AppButton>
    </AppPanel>
  </div>
</template>
<style scoped>
.page{ max-width:640px; margin:0 auto; padding: var(--space-10) var(--space-6); }
.hero{ text-align:center; margin-bottom:var(--space-6); position:relative; padding-top: 100px; }
.hero-icon{ color: var(--color-brand); margin-bottom:var(--space-2); }
h1{ font-size:var(--text-h1); margin:0 0 var(--space-2); }
p{ color:var(--color-text-secondary); }
.form-panel{ padding: var(--space-6); display:flex; flex-direction:column; gap:var(--space-4); }
.preview{ padding: var(--space-3); background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-field); display:flex; flex-direction:column; gap: var(--space-2); }
.row{ display:flex; justify-content:space-between; font-size: var(--text-sm); }
.up{ color: var(--color-positive); font-weight:700; }

.hero-art{
  position:absolute; right:12px; top:12px; width:230px; height:auto;
  border-radius:18px; border:1px solid rgba(255,255,255,0.12);
  box-shadow: 0 14px 36px rgba(0,0,0,0.4);
}
@media(max-width:700px){ .hero-art{ position:static; width:180px; margin-bottom:12px; } }
</style>
