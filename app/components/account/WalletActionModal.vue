<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useAccountStore } from '@/stores/account'
import { useToastStore } from '@/stores/toast'
import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppSkeleton from '@/components/ui/AppSkeleton.vue'
import AppDropdown from '@/components/ui/AppDropdown.vue'
import AppDropdownItem from '@/components/ui/AppDropdownItem.vue'
import { useFocusTrap } from '@/composables/useFocusTrap'
import { ChevronDown, X } from '@lucide/vue'
import type { Beneficiary } from '@/types/wallet'

const props = defineProps<{
  modelValue: boolean
  mode: 'deposit' | 'withdraw'
  asset: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const { t } = useI18n()
const account = useAccountStore()
const toast = useToastStore()
const { depositAddress, loadingDepositAddress, beneficiaries, loadingBeneficiaries } =
  storeToRefs(account)

const selectedAsset = ref(props.asset)
const withdrawAmount = ref('')
const selectedBeneficiary = ref<Beneficiary | null>(null)
const newAddressName = ref('')
const newAddressValue = ref('')
const submitting = ref(false)
const copied = ref(false)
const panelRef = ref<HTMLElement | null>(null)
const closeBtnRef = ref<{ $el: HTMLElement } | null>(null)
const _selectId = useId()
let previousFocus: Element | null = null

const isOpen = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

useFocusTrap(panelRef, isOpen, { onEscape: () => (isOpen.value = false) })

const title = computed(() =>
  props.mode === 'deposit'
    ? t('assets.depositTitle', { asset: selectedAsset.value })
    : t('assets.withdrawTitle', { asset: selectedAsset.value }),
)

const currentAddress = computed(() =>
  depositAddress.value?.currency === selectedAsset.value.toUpperCase()
    ? depositAddress.value.data
    : null,
)

watch(
  () => [props.modelValue, props.mode, props.asset] as const,
  ([open, , asset]) => {
    if (!open) return
    selectedAsset.value = asset
    if (props.mode === 'deposit') {
      void account.fetchDepositAddress(asset)
    } else {
      withdrawAmount.value = ''
      selectedBeneficiary.value = null
      newAddressName.value = ''
      newAddressValue.value = ''
      void account.fetchBeneficiaries(asset)
    }
  },
  { immediate: true },
)

watch(isOpen, async (open) => {
  if (open) {
    previousFocus = document.activeElement
    if (process.client) document.body.style.overflow = 'hidden'
    await nextTick()
    closeBtnRef.value?.$el?.focus()
  } else {
    if (process.client) document.body.style.overflow = ''
    await nextTick()
    if (previousFocus instanceof HTMLElement) previousFocus.focus()
  }
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close()
  }
}

function onBackdropClick() {
  close()
}

onBeforeUnmount(() => {
  if (previousFocus instanceof HTMLElement) previousFocus.focus()
})

async function copyAddress() {
  const address = currentAddress.value?.address
  if (!address) return
  try {
    await navigator.clipboard.writeText(address)
    copied.value = true
    toast.push(t('assets.depositCopied'), 'success')
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    // ignore
  }
}

async function addAndSelectBeneficiary() {
  if (!newAddressName.value.trim() || !newAddressValue.value.trim()) return
  const created = await account.addBeneficiary({
    currency: selectedAsset.value,
    name: newAddressName.value.trim(),
    address: newAddressValue.value.trim(),
  })
  if (created) {
    selectedBeneficiary.value = created
    newAddressName.value = ''
    newAddressValue.value = ''
  }
}

async function submitWithdraw() {
  if (!selectedBeneficiary.value) return
  const amount = Number.parseFloat(withdrawAmount.value)
  if (!Number.isFinite(amount) || amount <= 0) return
  submitting.value = true
  try {
    await account.submitWithdraw({
      beneficiaryId: selectedBeneficiary.value.id,
      currency: selectedAsset.value,
      amount,
    })
    isOpen.value = false
  } finally {
    submitting.value = false
  }
}

function close() {
  isOpen.value = false
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="modal-backdrop"
        role="presentation"
        @click.self="onBackdropClick"
        @keydown="onKeydown"
      >
        <div
          ref="panelRef"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="'modal-title'"
          class="modal-panel"
          tabindex="-1"
        >
          <div class="modal-header">
            <h3 :id="'modal-title'" class="modal-title">{{ title }}</h3>
            <AppButton ref="closeBtnRef" variant="ghost" size="sm" class="close-btn" :aria-label="t('header.close')" @click="close">
              <X :size="20" aria-hidden="true" />
            </AppButton>
          </div>

          <div class="modal-body">
            <template v-if="mode === 'deposit'">
              <AppSkeleton v-if="loadingDepositAddress" variant="text" width="100%" height="80px" />
              <div v-else-if="currentAddress?.address" class="deposit-section">
                <label class="field-label">{{ t('assets.depositAddress') }}</label>
                <div class="address-box">
                  <span class="address-text mono">{{ currentAddress.address }}</span>
                  <AppButton variant="secondary" size="sm" @click="copyAddress">
                    {{ copied ? t('assets.addressCopied') : t('assets.copyAddress') }}
                  </AppButton>
                </div>
                <p class="hint">{{ t('assets.valuationHint') }}</p>
              </div>
              <AppSkeleton v-else variant="text" width="100%" height="80px" />
            </template>

            <template v-else>
              <AppSkeleton v-if="loadingBeneficiaries" variant="text" width="100%" height="120px" />
              <div v-else class="withdraw-section">
                <div v-if="beneficiaries.length > 0" class="field">
                  <label class="field-label">{{ t('assets.withdrawAddress') }}</label>
                  <AppDropdown align="start" class="beneficiary-dropdown">
                    <template #trigger>
                      <span v-if="selectedBeneficiary">{{ selectedBeneficiary.name }} ({{ selectedBeneficiary.maskedAddress }})</span>
                      <span v-else class="placeholder">{{ t('assets.noBeneficiary') }}</span>
                      <ChevronDown :size="12" />
                    </template>
                    <AppDropdownItem :class="{ 'is-active': !selectedBeneficiary }" @click="selectedBeneficiary = null">{{ t('assets.noBeneficiary') }}</AppDropdownItem>
                    <AppDropdownItem v-for="b in beneficiaries" :key="b.id" :class="{ 'is-active': selectedBeneficiary?.id === b.id }" @click="selectedBeneficiary = b">
                      {{ b.name }} ({{ b.maskedAddress }}) {{ b.state === 'pending' ? ` [${t('assets.pending')}]` : '' }}
                    </AppDropdownItem>
                  </AppDropdown>
                </div>

                <div class="add-beneficiary">
                  <label class="field-label">{{ t('assets.addBeneficiary') }}</label>
                  <AppInput v-model="newAddressName" :placeholder="t('assets.beneficiaryName')" size="md" />
                  <AppInput v-model="newAddressValue" :placeholder="t('assets.withdrawAddress')" size="md" />
                  <AppButton
                    variant="secondary"
                    size="sm"
                    :disabled="!newAddressName.trim() || !newAddressValue.trim()"
                    @click="addAndSelectBeneficiary"
                  >
                    {{ t('assets.addBeneficiary') }}
                  </AppButton>
                </div>

                <AppInput
                  v-model="withdrawAmount"
                  type="number"
                  :label="t('assets.withdrawAmount')"
                  placeholder="0.00"
                  size="md"
                />

                <AppButton
                  variant="primary"
                  block
                  size="lg"
                  :disabled="!selectedBeneficiary || !withdrawAmount || submitting"
                  :loading="submitting"
                  @click="submitWithdraw"
                >
                  {{ submitting ? t('trading.submitting') : t('assets.submitWithdraw') }}
                </AppButton>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--overlay-backdrop);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: var(--z-modal);
  padding: var(--space-4);
}

.modal-panel {
  background: var(--color-surface-modal);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-modal);
  width: 100%;
  max-width: 480px;
  max-height: 90dvh;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: var(--shadow-3);
  outline: none;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--color-border);
}

.modal-title {
  margin: 0;
  font-size: var(--text-body);
  font-weight: 700;
  color: var(--color-text-primary);
}

.close-btn {
  width: 32px;
  padding: 0;
}

.close-btn:hover {
  color: var(--color-text-primary);
}

.modal-body {
  padding: var(--space-5);
}

.deposit-section,
.withdraw-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.field-label {
  display: block;
  font-size: var(--text-caption);
  color: var(--color-text-secondary);
  margin-bottom: var(--space-1);
}

.address-box {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  background: var(--color-surface-input);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-field);
  word-break: break-all;
}

.address-text {
  flex: 1;
  font-size: var(--text-sm);
  color: var(--color-text-primary);
}

.hint {
  margin: 0;
  font-size: var(--text-caption);
  color: var(--color-text-muted);
}

.field {
  display: flex;
  flex-direction: column;
}

.select {
  height: var(--control-height);
  padding: 0 var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-field);
  background: var(--color-surface-input);
  color: var(--color-text-primary);
  font-size: var(--text-body);
  outline: none;
}

.select:focus-visible {
  border-color: var(--color-brand);
  box-shadow: var(--focus-ring);
}

.add-beneficiary {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--color-surface-input);
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-field);
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity var(--motion-base) var(--ease-standard);
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
