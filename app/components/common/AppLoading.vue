<script setup lang="ts">
withDefaults(
  defineProps<{
    text?: string
  }>(),
  {},
)

const { t } = useI18n()
</script>

<template>
  <div class="app-loading" role="status" aria-live="polite">
    <span class="spinner" aria-hidden="true"></span>
    <span class="loading-text">{{ text ?? t('common.loading') }}</span>
  </div>
</template>

<style scoped>
.app-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 32px 16px;
  color: var(--color-text-secondary);
}

.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid var(--color-border-strong);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-text {
  font-size: 13px;
}
</style>