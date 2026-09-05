<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useMockSecurityStore } from '@/stores/mockSecurity'
import AppPanel from '@/components/ui/AppPanel.vue'

definePageMeta({ title: 'KYC', middleware: 'auth', requiresAuth: true })

const mockSecurity = useMockSecurityStore()
const { kyc } = storeToRefs(mockSecurity)

const { t } = useI18n()

const steps = computed(() => [
  { key: 1, label: t('kyc.stepIdentity'), done: (kyc.value.step ?? 1) > 1 || kyc.value.status === 'verified' },
  { key: 2, label: t('kyc.stepDocument'), done: (kyc.value.step ?? 1) > 2 || kyc.value.status === 'verified' },
  { key: 3, label: t('kyc.stepFace'), done: kyc.value.status === 'verified' },
])

const statusText = computed(() => {
  if (kyc.value.status === 'verified') return t('kyc.statusVerified')
  if (kyc.value.status === 'pending') return t('kyc.statusPending')
  if (kyc.value.status === 'rejected') return t('kyc.statusRejected')
  return t('kyc.statusUnverified')
})
</script>

<template>
  <div class="kyc-page">
    <div class="page-head">
      <h1 class="title">{{ t('kyc.title') }}</h1>
      <p class="desc">{{ t('kyc.desc') }}</p>
    </div>

    <AppPanel>
      <div class="stepper">
        <div v-for="s in steps" :key="s.key" class="step" :class="{ done: s.done, active: kyc.step===s.key }">
          <span class="num">{{ s.key }}</span>
          <span class="label">{{ s.label }}</span>
        </div>
      </div>
      <div class="status">{{ t('kyc.currentStatus') }}<span class="badge" :class="kyc.status">{{ statusText }}</span></div>
      <p class="muted">{{ t('kyc.mockHint', { step: kyc.step }) }}</p>
    </AppPanel>
  </div>
</template>

<style scoped>
.kyc-page{ max-width: 800px; margin: 0 auto; padding: 32px 24px 48px; }
.page-head{ margin-bottom: 20px; }
.title{ margin:0; font-size:28px; font-weight:700; letter-spacing:-0.02em; }
.desc{ margin:6px 0 0; font-size:14px; color:var(--color-text-secondary); }
.stepper{ display:flex; gap:24px; padding:20px; border-bottom:1px solid var(--color-border); }
.step{ display:flex; align-items:center; gap:8px; font-size:13px; color:var(--color-text-muted); }
.step .num{ width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; border:1px solid var(--color-border); font-size:12px; }
.step.done .num{ background: var(--color-positive); color:#fff; border-color:var(--color-positive); }
.step.active .num{ border-color: var(--color-text-primary); color:var(--color-text-primary); }
.status{ padding:16px 20px; font-size:13px; }
.badge{ padding:2px 8px; border-radius:999px; font-size:12px; border:1px solid var(--color-border); }
.badge.verified{ background: var(--color-positive-soft); color:var(--color-positive); border-color:var(--color-positive); }
.badge.pending{ background: var(--color-warning-soft); color:var(--color-warning); }
.muted{ padding:0 20px 20px; font-size:12px; color:var(--color-text-muted); }
</style>
