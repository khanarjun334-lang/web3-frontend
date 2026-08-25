<script setup lang="ts">
import AppPanel from '@/components/ui/AppPanel.vue'

defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <AppPanel flush class="auth-panel">
    <div class="auth-panel-body">
      <h1 class="auth-title">{{ title }}</h1>
      <p v-if="description" class="auth-desc">{{ description }}</p>
      <slot />
    </div>
  </AppPanel>
</template>

<style scoped>
.auth-panel {
  width: min(100%, 420px);
}

.auth-panel-body {
  padding: var(--space-8);
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.auth-title {
  margin: 0;
  font-size: var(--text-h1);
  font-weight: 700;
  color: var(--color-text-primary);
}

.auth-desc {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-normal);
}
</style>
