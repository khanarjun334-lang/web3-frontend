<script setup lang="ts">
import { ref } from 'vue'
import { PiggyBank } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { createMockEarnProducts } from '@/mocks/marketMock'
import { useToastStore } from '@/stores/toast'
definePageMeta({ title: 'Earn' })
const { t } = useI18n()
const toast = useToastStore()
const products = ref(createMockEarnProducts().filter((p) => p.id !== 'e3'))
// 解析失败时清除脏数据回退空集，避免 <script setup> 顶层抛错整页白屏（与 finance/index.vue 同源逻辑）
function loadSubscribed(): Set<string> {
  if (typeof localStorage === 'undefined') return new Set()
  try {
    const raw = localStorage.getItem('mock:earnSubs')
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [])
  } catch {
    localStorage.removeItem('mock:earnSubs')
    return new Set()
  }
}
const subs = ref<Set<string>>(loadSubscribed())
function toggle(id:string){ if(subs.value.has(id)){subs.value.delete(id); toast.push(t('earn.redeemed'),'info')} else {subs.value.add(id); toast.push(t('earn.subscribed'),'success')} subs.value=new Set(subs.value); localStorage.setItem('mock:earnSubs', JSON.stringify([...subs.value])) }
</script>
<template>
  <div class="page">
    <div class="hero">
    <img class="hero-art" src="/images/finance-earn.webp" alt="" loading="lazy"><PiggyBank :size="28" class="hero-icon" /><h1>{{ t('finance.flexibleTitle') }} / {{ t('earn.title') }}</h1><p>{{ t('finance.earnDesc') }}</p></div>
    <div class="grid">
      <AppPanel v-for="p in products" :key="p.id" class="card"><template #default>
        <h3>{{ p.name }}</h3><p class="apr font-num">{{ p.apr }} APR</p><p class="meta">{{ p.duration }} · {{ p.minAmount }}</p>
        <AppButton :variant="subs.has(p.id)?'secondary':'primary'" block @click="toggle(p.id)">{{ subs.has(p.id)?t('earn.redeem'):t('earn.subscribe') }}</AppButton>
      </template></AppPanel>
    </div>
  </div>
</template>
<style scoped>
.page{ max-width:1000px; margin:0 auto; padding: var(--space-10) var(--space-6); }
.hero{ margin-bottom: var(--space-6); position:relative; padding-right: 220px; }
.hero-icon{ color: var(--color-brand); margin-bottom: var(--space-2); }
h1{ font-size: var(--text-h1); margin:0 0 var(--space-2); }
p{ color: var(--color-text-secondary); }
.grid{ display:grid; grid-template-columns: repeat(auto-fill,minmax(280px,1fr)); gap: var(--space-4); }
.card{ padding: var(--space-4); display:flex; flex-direction:column; gap: var(--space-2); }
.apr{ color: var(--color-positive); font-weight:700; font-size: var(--text-h2); margin:0; }
.meta{ font-size: var(--text-sm); color: var(--color-text-muted); margin:0 0 var(--space-2); }

.hero-art{
  position:absolute; right:12px; top:12px; width:230px; height:auto;
  border-radius:18px; border:1px solid rgba(255,255,255,0.12);
  box-shadow: 0 14px 36px rgba(0,0,0,0.4);
}
@media(max-width:700px){ .hero-art{ position:static; width:180px; margin-bottom:12px; } }
</style>
