<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { AlertTriangle } from '@lucide/vue'
import AppButton from '@/components/ui/AppButton.vue'

/**
 * 通用确认对话框（受控组件）：替代原生 window.confirm，
 * 视觉语言与全站 modal 一致（backdrop + raised panel + Esc/点遮罩关闭）。
 * loading 期间禁用双按钮并阻断关闭，防止重复提交。
 */
const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    confirmText?: string
    cancelText?: string
    danger?: boolean
    loading?: boolean
  }>(),
  {
    description: undefined,
    confirmText: undefined,
    cancelText: undefined,
    danger: true,
    loading: false,
  },
)

const emit = defineEmits<{
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

const { t } = useI18n()

function requestClose() {
  // loading 中不允许关闭，防重复提交（与按钮 disabled 行为一致）
  if (props.loading) return
  emit('cancel')
}

function onKeydown(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') requestClose()
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="confirm-fade">
      <div v-if="open" class="confirm-backdrop" @click.self="requestClose">
        <div class="confirm-panel" role="alertdialog" :aria-label="title">
          <div class="confirm-icon" :class="{ danger }" aria-hidden="true">
            <AlertTriangle :size="22" />
          </div>
          <h3 class="confirm-title">{{ title }}</h3>
          <p v-if="description" class="confirm-desc">{{ description }}</p>
          <div class="confirm-actions">
            <AppButton variant="ghost" :disabled="loading" @click="requestClose">
              {{ cancelText ?? t('common.cancel') }}
            </AppButton>
            <AppButton :variant="danger ? 'danger' : 'primary'" :loading="loading" @click="emit('confirm')">
              {{ confirmText ?? t('common.confirm') }}
            </AppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4);
  background: rgba(4, 6, 10, 0.66);
  backdrop-filter: blur(2px);
}

.confirm-panel {
  width: min(380px, 100%);
  background: var(--color-surface-modal);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-modal);
  box-shadow: var(--shadow-3);
  padding: var(--space-6);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: var(--space-3);
}

.confirm-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--color-brand-soft);
  color: var(--color-brand);
}

.confirm-icon.danger {
  background: var(--color-negative-soft);
  color: var(--color-negative);
}

.confirm-title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.confirm-desc {
  margin: 0;
  font-size: var(--text-sm);
  line-height: var(--leading-normal);
  color: var(--color-text-secondary);
}

.confirm-actions {
  display: flex;
  gap: var(--space-3);
  margin-top: var(--space-2);
  width: 100%;
}

.confirm-actions > * {
  flex: 1 1 0;
}

.confirm-fade-enter-active,
.confirm-fade-leave-active {
  transition: opacity var(--motion-fast) var(--ease-standard);
}

.confirm-fade-enter-active .confirm-panel,
.confirm-fade-leave-active .confirm-panel {
  transition: transform var(--motion-fast) var(--ease-standard);
}

.confirm-fade-enter-from,
.confirm-fade-leave-to {
  opacity: 0;
}

.confirm-fade-enter-from .confirm-panel,
.confirm-fade-leave-to .confirm-panel {
  transform: translateY(6px) scale(0.98);
}
</style>
