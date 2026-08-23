<script setup lang="ts">
import { useToastStore } from '@/stores/toast'

const toast = useToastStore()
</script>

<template>
  <Teleport to="body">
    <div class="toast-host">
      <TransitionGroup name="toast">
        <div v-for="item in toast.items" :key="item.id" class="toast-item" :class="item.type">
          {{ item.message }}
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-host {
  position: fixed;
  top: 68px;
  right: 20px;
  z-index: 999;
  display: flex;
  flex-direction: column;
  gap: 8px;
  pointer-events: none;
}

.toast-item {
  min-width: 200px;
  padding: 10px 16px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--color-text);
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border-strong);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
}

.toast-item.success {
  border-left: 3px solid var(--color-up);
}

.toast-item.error {
  border-left: 3px solid var(--color-down);
}

.toast-item.info {
  border-left: 3px solid var(--color-accent);
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
</style>
