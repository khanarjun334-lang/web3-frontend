<script setup lang="ts">
import type { Component } from 'vue'

withDefaults(
  defineProps<{
    text?: string
    /** lucide 图标组件，如 Inbox */
    icon?: Component
    /** 场景插画（frosted 玻璃小卡呈现），提供时替代 icon */
    image?: string
  }>(),
  {
    text: undefined,
    icon: undefined,
    image: undefined,
  },
)

const { t } = useI18n()
</script>

<template>
  <div class="app-empty">
    <img v-if="image" :src="image" class="empty-art" alt="" loading="lazy" />
    <component :is="icon" v-else-if="icon" class="empty-icon" aria-hidden="true" />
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

/* 场景插画：frosted 玻璃小卡装裱（图源自带浅色底，圆角+细环使其成为设计元素） */
.empty-art {
  width: 132px;
  height: auto;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
  margin-bottom: var(--space-2);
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
