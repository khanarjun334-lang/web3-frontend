<script setup lang="ts">
import { PiggyBank, Landmark, Coins } from '@lucide/vue'
import AppPanel from '@/components/ui/AppPanel.vue'

definePageMeta({ title: 'Finance' })

const { t } = useI18n()

const PRODUCTS = [
  { icon: PiggyBank, titleKey: 'finance.flexibleTitle', descKey: 'finance.flexibleDesc' },
  { icon: Landmark, titleKey: 'finance.fixedTitle', descKey: 'finance.fixedDesc' },
  { icon: Coins, titleKey: 'finance.dualTitle', descKey: 'finance.dualDesc' },
]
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
        <div v-for="item in PRODUCTS" :key="item.titleKey" class="product-card">
          <div class="product-icon"><component :is="item.icon" :size="20" aria-hidden="true" /></div>
          <h3 class="product-title">{{ t(item.titleKey) }}</h3>
          <p class="product-desc">{{ t(item.descKey) }}</p>
          <span class="product-badge">{{ t('common.soon') }}</span>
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
}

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
</style>
