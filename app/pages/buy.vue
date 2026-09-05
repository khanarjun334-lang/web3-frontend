<script setup lang="ts">
import { computed, ref } from 'vue'
import { CreditCard, ArrowLeftRight, Coins } from '@lucide/vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppPanel from '@/components/ui/AppPanel.vue'
import { useToastStore } from '@/stores/toast'

definePageMeta({ title: 'Buy Crypto' })

const { t } = useI18n()
const localePath = useLocalePath()
const toast = useToastStore()

const UPCOMING = [
  { icon: CreditCard, titleKey: 'buy.quickBuyTitle', descKey: 'buy.quickBuyDesc' },
  { icon: ArrowLeftRight, titleKey: 'buy.swapTitle', descKey: 'buy.swapDesc' },
  { icon: Coins, titleKey: 'buy.stakeTitle', descKey: 'buy.stakeDesc' },
]

const fiatAmount = ref('100')
const crypto = ref('BTC')
const cryptos = ['BTC', 'ETH', 'SOL']
const mockPrice: Record<string, number> = { BTC: 67240, ETH: 3420, SOL: 168 }
const receive = computed(() => {
  const v = parseFloat(fiatAmount.value)
  if (!Number.isFinite(v) || v <= 0) return '--'
  return (v / (mockPrice[crypto.value] ?? 1)).toFixed(6)
})
function onBuy() {
  toast.push(t('buy.orderSubmittedMock'), 'success')
}
</script>

<template>
  <div class="buy-page">
    <section class="buy-hero">
      <p class="eyebrow mono-num">{{ t('buy.eyebrow') }}</p>
      <h1 class="buy-title">{{ t('buy.title') }}</h1>
      <p class="buy-desc">{{ t('buy.desc') }}</p>
    </section>

    <div class="buy-grid">
      <AppPanel :title="t('buy.quickBuyTitle')" flush class="buy-form-panel">
        <div class="buy-form">
          <AppInput v-model="fiatAmount" type="number" numeric :label="t('buy.payAmount')" placeholder="100" />
          <div class="crypto-seg">
            <button v-for="c in cryptos" :key="c" type="button" class="seg-btn" :class="{ active: crypto === c }" @click="crypto = c">{{ c }}</button>
          </div>
          <div class="receive-box">
            <span class="receive-label">{{ t('buy.estimatedReceive') }}</span>
            <span class="receive-value font-num">{{ receive }} {{ crypto }}</span>
          </div>
          <AppButton variant="primary" block size="lg" @click="onBuy"><CreditCard :size="16" />{{ t('buy.quickBuyTitle') }}</AppButton>
          <div class="pay-methods"><span class="pay-tag">Visa</span><span class="pay-tag">Mastercard</span><span class="pay-tag">Apple Pay</span><span class="pay-tag">C2C</span></div>
          <AppButton variant="ghost" block @click="navigateTo(localePath('/swap'))"><ArrowLeftRight :size="16" />{{ t('buy.swapTitle') }} →</AppButton>
        </div>
      </AppPanel>

      <div class="feature-col">
        <AppPanel v-for="item in UPCOMING" :key="item.titleKey" class="buy-card" flush>
          <div class="card-icon"><component :is="item.icon" :size="20" aria-hidden="true" /></div>
          <h3 class="card-title">{{ t(item.titleKey) }}</h3>
          <p class="card-desc">{{ t(item.descKey) }}</p>
          <span v-if="item.titleKey !== 'buy.quickBuyTitle'" class="card-badge">{{ t('common.soon') }}</span>
          <span v-else class="card-badge live">● LIVE · Mock</span>
        </AppPanel>
      </div>
    </div>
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

.buy-grid { display:grid; grid-template-columns: 380px 1fr; gap: var(--space-6); align-items:start; }
.buy-form-panel { padding: var(--space-5); }
.buy-form { display:flex; flex-direction:column; gap: var(--space-3); }
.crypto-seg { display:flex; gap: var(--space-2); }
.seg-btn { flex:1; height:32px; border:1px solid var(--color-border-strong); background:transparent; border-radius: var(--radius-control); font-weight:600; cursor:pointer; color: var(--color-text-secondary); }
.seg-btn.active { border-color: var(--color-brand); color: var(--color-brand); background: var(--color-brand-soft); }
.receive-box { display:flex; justify-content:space-between; padding: var(--space-3); background: var(--color-surface); border:1px solid var(--color-border); border-radius: var(--radius-field); }
.receive-label { font-size: var(--text-caption); color: var(--color-text-muted); }
.receive-value { font-weight:700; color: var(--color-text-primary); }
.pay-methods { display:flex; gap:6px; flex-wrap:wrap; }
.pay-tag { padding:2px var(--space-2); border:1px solid var(--color-border); border-radius: var(--radius-chip); font-size: var(--text-label); color: var(--color-text-muted); }

.buy-features {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
}
.feature-col { display:flex; flex-direction:column; gap: var(--space-4); }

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
  .buy-grid { grid-template-columns: 1fr; }
}
.card-badge.live { color: var(--color-positive); background: var(--color-positive-soft); border-color: var(--color-positive); }
</style>
