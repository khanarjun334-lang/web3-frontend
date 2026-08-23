<script setup lang="ts">
import { onMounted } from 'vue'
import { useGeoLocale } from '~/composables/useGeoLocale'

const { applyInitialLocale } = useGeoLocale()

onMounted(() => {
  void applyInitialLocale()
})
</script>

<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <CommonToastHost />
  </div>
</template>