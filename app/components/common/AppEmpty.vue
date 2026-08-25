<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(
  defineProps<{
    text?: string
    /** lucide 图标组件，如 Inbox */
    icon?: Component
  }>(),
  {
    text: undefined,
    icon: undefined,
  },
)

const { t } = useI18n()
</script>

<template>
  <div class="app-empty">
    <component :is="icon" v-if="icon" class="empty-icon" aria-hidden="true" />
    <p class="empty-text">{{ text ?? t('common.empty') }}</p>
    <div v-if="$slots.actions" class="empty-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.app-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-8) var(--space-4);
  text-align: center;
}

.empty-icon {
  width: 28px;
  height: 28px;
  color: var(--color-text-muted);
  opacity: 0.7;
}

.empty-text {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
}

.empty-actions {
  display: inline-flex;
  gap: var(--space-2);
  margin-top: var(--space-1);
}
</style>
