<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { isBypassEnabled, setBypassEnabled } from '@/composables/useBypassAuth'

const enabled = ref(false)

onMounted(() => { enabled.value = isBypassEnabled() })

function toggle() {
  const next = !enabled.value
  setBypassEnabled(next)
  enabled.value = next
  window.location.reload()
}
</script>

<template>
  <div class="dev-mock-toggle" :class="{ on: enabled }" role="region" aria-label="Mock bypass toggle">
    <button type="button" class="toggle-btn" :title="enabled ? '已开启 Mock 绕过（点击关闭）' : '已关闭（点击开启 Mock 绕过）'" @click="toggle">
      <span class="dot" :class="{ on: enabled }"></span>
      <span class="label">{{ enabled ? 'Mock 已开启' : 'Mock 已关闭' }}</span>
      <span class="hint">{{ enabled ? '受保护页直接可见' : '需登录' }}</span>
    </button>
    <span class="key-hint">?mockBypass=1 / 0</span>
  </div>
</template>

<style scoped>
.dev-mock-toggle{
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-end;
  pointer-events: auto;
}
.toggle-btn{
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 999px;
  border: 1px solid var(--color-border-strong);
  background: var(--color-surface-raised);
  color: var(--color-text-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--shadow-2);
  transition: background var(--motion-fast) var(--ease-standard), border-color var(--motion-fast) var(--ease-standard);
}
.toggle-btn:hover{ border-color: var(--color-brand); }
.dot{
  width: 8px; height: 8px; border-radius: 50%;
  background: var(--color-text-muted);
  box-shadow: 0 0 0 0 transparent;
  transition: background var(--motion-fast) var(--ease-standard);
}
.dot.on{ background: var(--color-positive); box-shadow: 0 0 8px rgba(33,199,138,0.6); }
.label{ white-space: nowrap; }
.hint{
  font-size: 10px;
  color: var(--color-text-muted);
  font-weight: 400;
  margin-left: 2px;
}
.key-hint{
  font-size: 10px;
  color: var(--color-text-muted);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  padding: 2px 6px;
  border-radius: 4px;
}
.dev-mock-toggle.on .toggle-btn{ border-color: var(--color-positive); background: var(--color-surface); }
</style>
