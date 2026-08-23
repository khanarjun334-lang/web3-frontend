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
  <div class="app-empty">
    <span class="empty-icon" aria-hidden="true">∅</span>
    <span class="empty-text">{{ text ?? t('common.empty') }}</span>
  </div>
</template>

<style scoped>
.app-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 32px 16px;
  color: var(--color-text-tertiary);
}

.empty-icon {
  font-size: 28px;
  line-height: 1;
  opacity: 0.6;
}

.empty-text {
  font-size: 13px;
}
</style>