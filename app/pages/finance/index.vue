<script setup lang="ts">
import { ref } from 'vue'
import { PiggyBank, Landmark, Coins } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import AppButton from '@/components/ui/AppButton.vue'
import { createMockEarnProducts } from '@/mocks/marketMock'
import { useToastStore } from '@/stores/toast'

definePageMeta({ title: 'Finance' })

const { t } = useI18n()
const toast = useToastStore()
const localePath = useLocalePath()

const PRODUCTS = [
  { icon: PiggyBank, titleKey: 'finance.flexibleTitle', descKey: 'finance.flexibleDesc', link: '/finance/earn', img: '/images/finance-earn.svg' },
  { icon: Landmark, titleKey: 'finance.fixedTitle', descKey: 'finance.fixedDesc', link: '/finance/loans', img: '/images/finance-loans.svg' },
  { icon: Coins, titleKey: 'finance.dualTitle', descKey: 'finance.dualDesc', link: '/finance/dual', img: '/images/finance-dual.svg' },
]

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
const earnProducts = ref(createMockEarnProducts())
const subscribed = ref<Set<string>>(loadSubscribed())

function toggleSubscribe(id: string) {
  if (subscribed.value.has(id)) {
    subscribed.value.delete(id)
    toast.push(t('earn.redeemedMock'), 'info')
  } else {
    subscribed.value.add(id)
    toast.push(t('earn.subscribed'), 'success')
  }
  subscribed.value = new Set(subscribed.value)
  localStorage.setItem('mock:earnSubs', JSON.stringify([...subscribed.value]))
}
</script>

<template>
  <div class="finance-page">
    <section class="finance-hero">
      <p class="eyebrow mono-num">{{ t('finance.eyebrow') }}</p>
      <h1 class="finance-title">{{ t('finance.title') }}</h1>
      <p class="finance-desc">{{ t('finance.desc') }}</p>
    </section>

    <AppPanel :title="t('finance.products')" flush>
      <div class="product-grid">
        <div v-for="item in PRODUCTS" :key="item.titleKey" class="product-card" :style="{ backgroundImage: `url(${item.img})` }" @click="navigateTo(localePath(item.link))">
          <div class="product-icon"><component :is="item.icon" :size="20" aria-hidden="true" /></div>
          <h3 class="product-title">{{ t(item.titleKey) }}</h3>
          <p class="product-desc">{{ t(item.descKey) }}</p>
          <span class="product-badge live">{{ t('finance.mockBadge') }}</span>
        </div>
      </div>
    </AppPanel>

    <AppPanel :title="t('earn.title')" flush class="earn-panel">
      <div class="earn-grid">
        <div v-for="p in earnProducts" :key="p.id" class="earn-card">
          <div class="earn-head">
            <span class="earn-name">{{ p.name }}</span>
            <span class="risk-badge" :class="p.risk">{{ p.risk }}</span>
          </div>
          <div class="earn-metrics">
            <div class="metric"><span class="m-label">{{ t('earn.apr') }}</span><span class="m-value up font-num">{{ p.apr }}</span></div>
            <div class="metric"><span class="m-label">{{ t('earn.duration') }}</span><span class="m-value">{{ p.duration }}</span></div>
          </div>
          <div class="earn-foot">
            <span class="min-amount">{{ p.minAmount }}</span>
            <AppButton :variant="subscribed.has(p.id) ? 'secondary' : 'primary'" size="sm" @click="toggleSubscribe(p.id)">{{ subscribed.has(p.id) ? t('earn.redeem') : t('earn.subscribe') }}</AppButton>
          </div>
        </div>
      </div>
    </AppPanel>
  </div>
</template>

<style scoped>
.finance-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-10) var(--space-6) var(--space-12);
}

.finance-hero {
  margin-bottom: var(--space-8);
}

.eyebrow {
  font-size: var(--text-label);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  margin: 0 0 var(--space-3);
}

.finance-title {
  font-size: var(--text-display);
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 var(--space-3);
}

.finance-desc {
  font-size: var(--text-body);
  color: var(--color-text-secondary);
  margin: 0;
  max-width: 520px;
}

.product-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.product-card {
  padding: var(--space-6) var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  border-right: 1px solid var(--color-border);
  cursor: pointer;
  transition: background-color var(--motion-fast) var(--ease-standard), transform var(--motion-fast) var(--ease-standard);
  background-size: 38% auto;
  background-repeat: no-repeat;
  background-position: right 14% top 20%;
  position: relative; overflow: hidden;
}
.product-card:hover{ background-color: var(--color-surface-hover); }

.product-card:last-child { border-right: none; }

.product-icon {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-field);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-brand);
  background: var(--color-brand-soft);
  margin-bottom: var(--space-1);
}

.product-title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.product-desc {
  margin: 0 0 var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}

.product-badge {
  align-self: flex-start;
  padding: 1px var(--space-2);
  border-radius: var(--radius-chip);
  font-size: var(--text-label);
  color: var(--color-warning);
  background: rgba(245, 159, 0, 0.08);
  border: 1px solid rgba(245, 159, 0, 0.25);
}

@media (max-width: 900px) {
  .finance-page { padding: var(--space-8) var(--space-4); }
  .finance-title { font-size: var(--text-h1); }
  .product-grid { grid-template-columns: 1fr; }
  .product-card { border-right: none; border-bottom: 1px solid var(--color-border); }
  .product-card:last-child { border-bottom: none; }
}
.earn-panel{ margin-top: var(--space-6); }
.earn-grid{ display:grid; grid-template-columns: repeat(auto-fill, minmax(280px,1fr)); gap: var(--space-3); padding: var(--space-3); }
.earn-card{ background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-panel); padding: var(--space-4); display:flex; flex-direction:column; gap: var(--space-3); }
.earn-head{ display:flex; align-items:center; justify-content:space-between; }
.earn-name{ font-weight:700; }
.risk-badge{ padding:2px var(--space-2); border-radius: var(--radius-chip); font-size: var(--text-label); text-transform:uppercase; }
.risk-badge.low{ background: var(--color-positive-soft); color: var(--color-positive); }
.risk-badge.medium{ background: var(--color-warning-soft); color: var(--color-warning); }
.risk-badge.high{ background: var(--color-negative-soft); color: var(--color-negative); }
.earn-metrics{ display:flex; gap: var(--space-6); }
.metric{ display:flex; flex-direction:column; gap:2px; }
.m-label{ font-size: var(--text-caption); color: var(--color-text-muted); }
.m-value{ font-weight:700; }
.m-value.up{ color: var(--color-positive); }
.earn-foot{ display:flex; align-items:center; justify-content:space-between; margin-top: auto; }
.min-amount{ font-size: var(--text-caption); color: var(--color-text-muted); }
.product-badge.live{ color: var(--color-positive); background: var(--color-positive-soft); border-color: var(--color-positive); }
</style>
