<script setup lang="ts">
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
    <span class="error-icon" aria-hidden="true">!</span>
    <span class="error-text">{{ text ?? t('common.loadFailed') }}</span>
    <button class="retry-btn" type="button" @click="emit('retry')">{{ t('common.retry') }}</button>
  </div>
</template>

<style scoped>
.app-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 32px 16px;
  color: var(--color-text-secondary);
}

.error-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid var(--color-down);
  color: var(--color-down);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
}

.error-text {
  font-size: 13px;
}

.retry-btn {
  padding: 6px 18px;
  border: none;
  border-radius: var(--radius-md);
  background: var(--color-accent);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.retry-btn:hover {
  opacity: 0.88;
}
</style>