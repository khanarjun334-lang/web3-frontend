<script setup lang="ts">
import type { Component } from 'vue'
import { useToastStore, type ToastType } from '@/stores/toast'
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from '@lucide/vue'

const toast = useToastStore()

const ICON_MAP: Record<ToastType, Component> = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
}

const ROLE_MAP: Record<ToastType, 'status' | 'alert'> = {
  success: 'status',
  error: 'alert',
  warning: 'alert',
  info: 'status',
}

const COLOR_VAR_MAP: Record<ToastType, string> = {
  success: 'var(--color-positive)',
  error: 'var(--color-negative)',
  warning: 'var(--color-warning)',
  info: 'var(--color-brand)',
}
</script>

<template>
  <Teleport to="body">
    <div class="toast-host" aria-live="polite" aria-atomic="true">
      <TransitionGroup name="toast">
        <div
          v-for="item in toast.items"
          :key="item.id"
          class="toast-item"
          :class="item.type"
          :role="ROLE_MAP[item.type]"
        >
          <component
            :is="ICON_MAP[item.type]"
            class="toast-icon"
            :style="{ color: COLOR_VAR_MAP[item.type] }"
            aria-hidden="true"
          />
          <span class="toast-message" data-testid="toast-message">{{ item.message }}</span>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-host {
  position: fixed;
  top: calc(var(--header-height) + var(--space-2));
  right: var(--space-5);
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  pointer-events: none;
}

.toast-item {
  min-width: 220px;
  max-width: 420px;
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-control);
  font-size: var(--text-sm);
  color: var(--color-text-primary);
  background: var(--color-surface-raised);
  border: 1px solid var(--color-border-strong);
  border-left: 3px solid transparent;
  box-shadow: var(--shadow-2);
  display: inline-flex;
  align-items: flex-start;
  gap: var(--space-2);
  pointer-events: auto;
}

.toast-item.success { border-left-color: var(--color-positive); }
.toast-item.error { border-left-color: var(--color-negative); }
.toast-item.warning { border-left-color: var(--color-warning); }
.toast-item.info { border-left-color: var(--color-brand); }

.toast-icon {
  flex: 0 0 auto;
  margin-top: 1px;
}

.toast-message {
  line-height: var(--leading-snug);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--motion-fast) var(--ease-standard),
    transform var(--motion-fast) var(--ease-standard);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(16px);
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition-duration: 0.01ms;
  }
}
</style>
