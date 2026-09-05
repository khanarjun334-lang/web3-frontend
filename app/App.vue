<script setup lang="ts">
import { onMounted } from 'vue'
import { useGeoLocale } from '~/composables/useGeoLocale'

const { applyInitialLocale } = useGeoLocale()

const showMockToggle = (() => {
  if (import.meta.dev === false) return false
  try { if (useRuntimeConfig().public.devMode === true) return true } catch {}
  if (typeof localStorage !== 'undefined' && localStorage.getItem('mock:bypassAuth') === 'true') return true
  return import.meta.dev
})()

onMounted(() => {
  // 延迟到下一帧再做 geo 探测，避免阻塞首帧 paint 导致黑屏
  requestAnimationFrame(() => {
    void applyInitialLocale()
  })
})
</script>

<template>
  <div>
    <NuxtLoadingIndicator :height="2" color="var(--color-brand)" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <CommonToastHost />
    <CommonDevMockToggle v-if="showMockToggle" />
  </div>
</template>