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
    <div class="hero"><Coins :size="28" class="hero-icon"/><h1>双币投资</h1><p>看涨/看跌结构化，高年化，前端模拟挂钩价与结算。</p></div>
    <AppPanel class="form-panel">
      <AppInput v-model="amount" label="申购数量 (BTC)" type="number" numeric placeholder="0.5" />
      <AppInput v-model="target" label="挂钩价 (USDT)" type="number" numeric placeholder="75000" />
      <div class="preview">
        <div class="row"><span>年化收益率</span><span class="font-num up">28.5% ~ 45%</span></div>
        <div class="row"><span>结算日</span><span>7 天后</span></div>
        <div class="row"><span>行权</span><span>若 BTC ≥ 挂钩价 → 以 USDT 结算</span></div>
      </div>
      <AppButton variant="primary" block @click="onSubscribe">申购双币</AppButton>
    </AppPanel>
  </div>
</template>
<style scoped>
.page{ max-width:640px; margin:0 auto; padding: var(--space-10) var(--space-6); }
.hero{ text-align:center; margin-bottom:var(--space-6); position:relative; padding-top: 100px; background-image: url('/images/finance-dual.webp'); background-size: 180px auto; background-repeat: no-repeat; background-position: center top 0; }
.hero-icon{ color: var(--color-brand); margin-bottom:var(--space-2); }
h1{ font-size:var(--text-h1); margin:0 0 var(--space-2); }
p{ color:var(--color-text-secondary); }
.form-panel{ padding: var(--space-6); display:flex; flex-direction:column; gap:var(--space-4); }
.preview{ padding: var(--space-3); background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-field); display:flex; flex-direction:column; gap: var(--space-2); }
.row{ display:flex; justify-content:space-between; font-size: var(--text-sm); }
.up{ color: var(--color-positive); font-weight:700; }
</style>
