<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useMockSecurityStore } from '@/stores/mockSecurity'
import AppPanel from '@/components/ui/AppPanel.vue'

definePageMeta({ title: 'KYC', middleware: 'auth', requiresAuth: true })

const mockSecurity = useMockSecurityStore()
const { kyc } = storeToRefs(mockSecurity)

const steps = computed(() => [
  { key: 1, label: '个人信息', done: (kyc.value.step ?? 1) > 1 || kyc.value.status === 'verified' },
  { key: 2, label: '证件上传', done: (kyc.value.step ?? 1) > 2 || kyc.value.status === 'verified' },
  { key: 3, label: '人脸验证', done: kyc.value.status === 'verified' },
])

const statusText = computed(() => {
  if (kyc.value.status === 'verified') return '已认证'
  if (kyc.value.status === 'pending') return '审核中'
  if (kyc.value.status === 'rejected') return '未通过'
  return '未认证'
})
</script>

<template>
  <div class="kyc-page">
    <div class="page-head">
      <h1 class="title">身份认证</h1>
      <p class="desc">完成 KYC 以提升限额与解锁更多功能</p>
    </div>

    <AppPanel>
      <div class="stepper">
        <div v-for="s in steps" :key="s.key" class="step" :class="{ done: s.done, active: kyc.step===s.key }">
          <span class="num">{{ s.key }}</span>
          <span class="label">{{ s.label }}</span>
        </div>
      </div>
      <div class="status">当前状态：<span class="badge" :class="kyc.status">{{ statusText }}</span></div>
      <p class="muted">此为前端 Mock 壳，后续接入真实审核接口。当前第 {{ kyc.step }} 步。</p>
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
