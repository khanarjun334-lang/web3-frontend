<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'

/**
 * 杠杆调节弹窗（参考币安 U 本位）：滑块 1~125x + 预设档 + 确认。
 * 确认后本地生效并联动下单面板计算域；后端接入后需同步调仓接口。
 */
const props = defineProps<{
  open: boolean
  modelValue: number
  symbol: string
  max?: number
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void
  (e: 'confirm', value: number): void
  (e: 'cancel'): void
}>()

const { t } = useI18n()

const maxLev = computed(() => props.max ?? 125)

const draft = ref(props.modelValue)

watch(
  () => props.open,
  (open) => {
    if (open) draft.value = props.modelValue
  },
)

const PRESETS = [1, 5, 10, 20, 50, 75, 100, 125]

function clamp(v: number): number {
  return Math.min(maxLev.value, Math.max(1, Math.round(v)))
}

function onSlider(event: Event) {
  draft.value = clamp(Number((event.target as HTMLInputElement).value))
}

function onManualInput(event: Event) {
  const raw = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(raw)) draft.value = clamp(raw)
}

function confirm() {
  // v-model 同步 + confirm 双发：缺 update:modelValue 会导致父级杠杆值永不生效
  emit('update:modelValue', draft.value)
  emit('confirm', draft.value)
}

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
    <Transition name="lev-fade">
      <div v-if="open" class="lev-backdrop" @click.self="emit('cancel')">
        <div class="lev-panel" role="dialog" aria-modal="true" :aria-label="t('futures.leverage')">
          <h3 class="lev-title">{{ t('futures.adjustLeverage') }}</h3>
          <p class="lev-symbol font-num">{{ symbol }}</p>

          <!-- 滑块 + 手动输入 -->
          <div class="lev-slider-row">
            <input
              class="lev-slider"
              type="range"
              :min="1"
              :max="maxLev"
              step="1"
              :value="draft"
              @input="onSlider"
            >
            <div class="lev-input-wrap">
              <input
                class="lev-input font-num"
                type="number"
                :min="1"
                :max="maxLev"
                :value="draft"
                inputmode="numeric"
                @change="onManualInput"
              >
              <span class="lev-x">x</span>
            </div>
          </div>

          <!-- 预设档 -->
          <div class="lev-presets">
            <button
              v-for="p in PRESETS.filter((x) => x <= maxLev)"
              :key="p"
              type="button"
              class="lev-preset font-num"
              :class="{ active: draft === p }"
              @click="draft = p"
            >
              {{ p }}x
            </button>
          </div>

          <p class="lev-hint">{{ t('futures.leverageHint') }}</p>

          <div class="lev-actions">
            <AppButton variant="ghost" block @click="emit('cancel')">{{ t('common.cancel') }}</AppButton>
            <AppButton variant="primary" block @click="confirm">{{ t('common.confirm') }}</AppButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.lev-backdrop {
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

.lev-panel {
  width: min(100%, 420px);
  background: var(--color-surface-modal);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-modal);
  box-shadow: var(--shadow-3);
  padding: var(--space-6);
}

.lev-title {
  margin: 0 0 var(--space-1);
  font-size: var(--text-h3);
  font-weight: 700;
  color: var(--color-text-primary);
}

.lev-symbol {
  margin: 0 0 var(--space-5);
  font-size: var(--text-caption);
  color: var(--color-text-muted);
}

.lev-slider-row {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.lev-slider {
  flex: 1 1 auto;
  appearance: none;
  height: 4px;
  border-radius: 2px;
  background: var(--color-surface-input);
  cursor: pointer;
}

.lev-slider::-webkit-slider-thumb {
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--color-warning);
  border: none;
  cursor: pointer;
}

.lev-slider::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--color-warning);
  border: none;
  cursor: pointer;
}

.lev-input-wrap {
  position: relative;
  width: 92px;
  flex-shrink: 0;
}

.lev-input {
  width: 100%;
  height: var(--control-height-sm);
  padding: 0 var(--space-5) 0 var(--space-3);
  background: var(--color-surface-input);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  color: var(--color-text-primary);
  font-size: var(--text-sm);
  text-align: right;
}

.lev-input:focus-visible {
  outline: none;
  border-color: var(--color-brand);
}

.lev-x {
  position: absolute;
  right: var(--space-2);
  top: 50%;
  transform: translateY(-50%);
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  pointer-events: none;
}

.lev-presets {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-2);
  margin-bottom: var(--space-4);
}

.lev-preset {
  appearance: none;
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: var(--text-caption);
  padding: var(--space-2) 0;
  border-radius: var(--radius-control);
  cursor: pointer;
  transition:
    color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);
}

.lev-preset:hover { color: var(--color-text-primary); }

.lev-preset.active {
  color: var(--color-warning);
  border-color: var(--color-warning);
  background: rgba(245, 159, 0, 0.08);
}

.lev-hint {
  margin: 0 0 var(--space-5);
  font-size: var(--text-caption);
  color: var(--color-text-muted);
  line-height: var(--leading-normal);
}

.lev-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
}

.lev-fade-enter-active,
.lev-fade-leave-active {
  transition: opacity var(--motion-fast) var(--ease-standard);
}

.lev-fade-enter-from,
.lev-fade-leave-to {
  opacity: 0;
}
</style>
