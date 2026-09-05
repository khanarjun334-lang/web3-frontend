<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import type { MarginMode } from '@/types/futures'

/**
 * 保证金模式弹窗：逐仓/全仓 单选卡片 + 说明。
 * 确认后本地生效；后端接入后需同步切换接口。
 */
const props = defineProps<{
  open: boolean
  modelValue: MarginMode
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: MarginMode): void
  (e: 'confirm', value: MarginMode): void
  (e: 'cancel'): void
}>()

const { t } = useI18n()

const draft = ref<MarginMode>(props.modelValue)

watch(
  () => props.open,
  (open) => {
    if (open) draft.value = props.modelValue
  },
)

const OPTIONS: { value: MarginMode; titleKey: string; descKey: string }[] = [
  { value: 'cross', titleKey: 'futures.cross', descKey: 'futures.crossDesc' },
  { value: 'isolated', titleKey: 'futures.isolated', descKey: 'futures.isolatedDesc' },
]

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) emit('cancel')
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
    <Transition name="mm-fade">
      <div v-if="open" class="mm-backdrop" @click.self="emit('cancel')">
        <div class="mm-panel" role="dialog" aria-modal="true" :aria-label="t('futures.marginMode')">
          <h3 class="mm-title">{{ t('futures.marginMode') }}</h3>

          <div class="mm-options">
            <button
              v-for="opt in OPTIONS"
              :key="opt.value"
              type="button"
              class="mm-option"
              :class="{ active: draft === opt.value }"
              role="radio"
              :aria-checked="draft === opt.value"
              @click="draft = opt.value"
            >
              <span class="mm-opt-title">{{ t(opt.titleKey) }}</span>
              <span class="mm-opt-desc">{{ t(opt.descKey) }}</span>
            </button>
          </div>

          <div class="mm-actions">
            <AppButton variant="ghost" block @click="emit('cancel')">{{ t('common.cancel') }}</AppButton>
            <AppButton variant="primary" block @click="emit('update:modelValue', draft); emit('confirm', draft)">{{ t('common.confirm') }}</AppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.mm-backdrop {
  position: fixed;
  inset: 0;
  z-index: calc(var(--z-modal) + 10);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4);
  background: rgba(4, 6, 10, 0.72);
  backdrop-filter: blur(4px);
}

.mm-panel {
  width: min(100%, 400px);
  background: var(--color-surface-modal);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-modal);
  box-shadow: var(--shadow-3);
  padding: var(--space-6);
}

.mm-title {
  margin: 0 0 var(--space-5);
  font-size: var(--text-h3);
  font-weight: 700;
  color: var(--color-text-primary);
}

.mm-options {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-bottom: var(--space-5);
}

.mm-option {
  appearance: none;
  text-align: left;
  background: var(--color-surface-input);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-field);
  padding: var(--space-3) var(--space-4);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  transition: border-color var(--motion-fast) var(--ease-standard);
}

.mm-option:hover { border-color: var(--color-border-strong); }

.mm-option.active {
  border-color: var(--color-brand);
  box-shadow: 0 0 0 1px var(--color-brand);
}

.mm-opt-title {
  font-size: var(--text-body);
  font-weight: 600;
  color: var(--color-text-primary);
}

.mm-opt-desc {
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  line-height: var(--leading-normal);
}

.mm-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
}

.mm-fade-enter-active,
.mm-fade-leave-active {
  transition: opacity var(--motion-fast) var(--ease-standard);
}

.mm-fade-enter-from,
.mm-fade-leave-to {
  opacity: 0;
}
</style>
