<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useAccountStore } from '@/stores/account'
import { useToastStore } from '@/stores/toast'
import AppLoading from '@/components/common/AppLoading.vue'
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

const isOpen = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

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
    <Transition name="fade">
      <div v-if="isOpen" class="modal-backdrop" @click.self="close">
        <div class="modal-panel">
          <div class="modal-header">
            <h3 class="modal-title">{{ title }}</h3>
            <button type="button" class="close-btn" @click="close">&times;</button>
          </div>

          <div class="modal-body">
            <!-- 充值模式 -->
            <template v-if="mode === 'deposit'">
              <AppLoading v-if="loadingDepositAddress" :text="t('common.loading')" />
              <div v-else-if="currentAddress?.address" class="deposit-section">
                <label class="field-label">{{ t('assets.depositAddress') }}</label>
                <div class="address-box">
                  <span class="address-text">{{ currentAddress.address }}</span>
                  <button type="button" class="copy-btn" @click="copyAddress">
                    {{ copied ? t('assets.addressCopied') : t('assets.copyAddress') }}
                  </button>
                </div>
                <p class="hint">{{ t('assets.valuationHint') }}</p>
              </div>
              <div v-else class="deposit-section">
                <AppLoading :text="t('assets.depositAddressPending')" />
              </div>
            </template>

            <!-- 提现模式 -->
            <template v-else>
              <AppLoading v-if="loadingBeneficiaries" :text="t('common.loading')" />
              <div v-else class="withdraw-section">
                <div v-if="beneficiaries.length > 0" class="field">
                  <label class="field-label">{{ t('assets.withdrawAddress') }}</label>
                  <select v-model="selectedBeneficiary" class="select">
                    <option :value="null">{{ t('assets.noBeneficiary') }}</option>
                    <option v-for="b in beneficiaries" :key="b.id" :value="b">
                      {{ b.name }} ({{ b.maskedAddress }}) {{ b.state === 'pending' ? '[待激活]' : '' }}
                    </option>
                  </select>
                </div>

                <div class="add-beneficiary">
                  <label class="field-label">{{ t('assets.addBeneficiary') }}</label>
                  <input
                    v-model="newAddressName"
                    type="text"
                    class="input"
                    :placeholder="t('assets.beneficiaryName')"
                  />
                  <input
                    v-model="newAddressValue"
                    type="text"
                    class="input"
                    :placeholder="t('assets.withdrawAddress')"
                  />
                  <button
                    type="button"
                    class="btn-secondary"
                    :disabled="!newAddressName.trim() || !newAddressValue.trim()"
                    @click="addAndSelectBeneficiary"
                  >
                    {{ t('assets.addBeneficiary') }}
                  </button>
                </div>

                <div class="field">
                  <label class="field-label">{{ t('assets.withdrawAmount') }}</label>
                  <input v-model="withdrawAmount" type="number" class="input" placeholder="0.00" />
                </div>

                <button
                  type="button"
                  class="btn-primary"
                  :disabled="!selectedBeneficiary || !withdrawAmount || submitting"
                  @click="submitWithdraw"
                >
                  {{ submitting ? t('trading.submitting') : t('assets.submitWithdraw') }}
                </button>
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
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 16px;
}

.modal-panel {
  background: var(--color-bg-panel);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
}

.modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: var(--color-text);
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}

.modal-body {
  padding: 20px;
}

.deposit-section,
.withdraw-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field-label {
  display: block;
  font-size: 13px;
  color: var(--color-text-secondary);
  margin-bottom: 8px;
}

.address-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  word-break: break-all;
}

.address-text {
  flex: 1;
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--color-text);
}

.copy-btn {
  flex-shrink: 0;
  padding: 6px 12px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-accent);
  font-size: 12px;
  cursor: pointer;
}

.hint {
  margin: 0;
  font-size: 12px;
  color: var(--color-text-tertiary);
}

.field {
  display: flex;
  flex-direction: column;
}

.select,
.input {
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 14px;
  outline: none;
}

.select:focus,
.input:focus {
  border-color: var(--color-accent);
}

.add-beneficiary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: var(--color-bg);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
}

.btn-secondary,
.btn-primary {
  height: 40px;
  border-radius: var(--radius-md);
  font-size: 14px;
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: opacity 0.15s;
}

.btn-secondary {
  background: var(--color-bg-hover);
  color: var(--color-text);
  border: 1px solid var(--color-border);
}

.btn-primary {
  background: var(--color-accent);
  color: #000;
}

.btn-primary:disabled,
.btn-secondary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
