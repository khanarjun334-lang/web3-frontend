<script setup lang="ts">
import AppButton from '@/components/ui/AppButton.vue'
import { AlertCircle } from '@lucide/vue'

withDefaults(
  defineProps<{
    text?: string
  }>(),
  {},
)

const emit = defineEmits<{
  (e: 'retry'): void
}>()

const { t } = useI18n()
</script>

<template>
  <div class="app-error" role="alert">
    <AlertCircle class="error-icon" :size="28" aria-hidden="true" />
    <span class="error-text">{{ text ?? t('common.loadFailed') }}</span>
    <AppButton variant="primary" size="sm" @click="emit('retry')">{{ t('common.retry') }}</AppButton>
  </div>
</template>

<style scoped>
.app-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-3);
  padding: var(--space-8) var(--space-4);
  color: var(--color-text-secondary);
}

.error-icon {
  color: var(--color-negative);
}

.error-text {
  font-size: var(--text-sm);
}
</style>
