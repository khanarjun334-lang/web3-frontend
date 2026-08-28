<script setup lang="ts">
import { CreditCard, ArrowLeftRight, Coins } from '@lucide/vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppPanel from '@/components/ui/AppPanel.vue'

definePageMeta({ title: 'Buy Crypto' })

const { t } = useI18n()
const localePath = useLocalePath()

const UPCOMING = [
  { icon: CreditCard, titleKey: 'buy.quickBuyTitle', descKey: 'buy.quickBuyDesc' },
  { icon: ArrowLeftRight, titleKey: 'buy.swapTitle', descKey: 'buy.swapDesc' },
  { icon: Coins, titleKey: 'buy.stakeTitle', descKey: 'buy.stakeDesc' },
]
</script>

<template>
  <div class="buy-page">
    <section class="buy-hero">
      <p class="eyebrow mono-num">{{ t('buy.eyebrow') }}</p>
      <h1 class="buy-title">{{ t('buy.title') }}</h1>
      <p class="buy-desc">{{ t('buy.desc') }}</p>
      <AppButton variant="primary" size="md" @click="navigateTo(localePath('/markets'))">
        {{ t('buy.viewMarkets') }}
      </AppButton>
    </section>

    <section class="buy-features">
      <AppPanel v-for="item in UPCOMING" :key="item.titleKey" class="buy-card" flush>
        <div class="card-icon"><component :is="item.icon" :size="20" aria-hidden="true" /></div>
        <h3 class="card-title">{{ t(item.titleKey) }}</h3>
        <p class="card-desc">{{ t(item.descKey) }}</p>
        <span class="card-badge">{{ t('common.soon') }}</span>
      </AppPanel>
    </section>
  </div>
</template>

<style scoped>
.buy-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--space-10) var(--space-6) var(--space-12);
}

.buy-hero {
  margin-bottom: var(--space-8);
}

.eyebrow {
  font-size: var(--text-label);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  margin: 0 0 var(--space-3);
}

.buy-title {
  font-size: var(--text-display);
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 var(--space-3);
}

.buy-desc {
  font-size: var(--text-body);
  color: var(--color-text-secondary);
  margin: 0 0 var(--space-5);
  max-width: 520px;
}

.buy-features {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
}

.buy-card {
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  position: relative;
}

.card-icon {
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

.card-title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.card-desc {
  margin: 0 0 var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}

.card-badge {
  align-self: flex-start;
  padding: 1px var(--space-2);
  border-radius: var(--radius-chip);
  font-size: var(--text-label);
  color: var(--color-warning);
  background: rgba(245, 159, 0, 0.08);
  border: 1px solid rgba(245, 159, 0, 0.25);
}

@media (max-width: 900px) {
  .buy-page { padding: var(--space-8) var(--space-4); }
  .buy-title { font-size: var(--text-h1); }
  .buy-features { grid-template-columns: 1fr; }
}
</style>
