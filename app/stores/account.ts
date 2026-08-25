import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { AccountBalance } from '@/types/account'
import type { AccountTransaction, Beneficiary, Deposit, Paginated, Withdraw } from '@/types/wallet'
import { apiErrorI18nKey } from '@/api/http'
import { getAccountBalances } from '@/api/account'
import { useToastStore } from './toast'
import {
  activateBeneficiary,
  createBeneficiary,
  createWithdraw,
  deleteBeneficiary,
  getBeneficiaries,
  getDepositAddress,
  getDeposits,
  getTransactions,
  getWithdraws,
  resendBeneficiaryPin,
  type CreateBeneficiaryPayload,
  type CreateWithdrawPayload,
} from '@/api/wallet'

/**
 * 账户 store（单例）：资产余额、充提记录、收款地址与资金流水。
 * 认证信息（用户、token）归属 stores/auth，不在此处重复维护。
 */
export const useAccountStore = defineStore('account', () => {
  const { t } = useNuxtApp().$i18n
  const toast = useToastStore()

  function toastApiError(error: unknown) {
    const key = apiErrorI18nKey(error)
    toast.push(String(t(key)), 'error')
  }

  const balances = ref<AccountBalance[]>([])
  const loading = ref(false)

  /* ---------- 余额 ---------- */
  async function fetchBalances() {
    loading.value = true
    try {
      balances.value = await getAccountBalances()
    } catch (error) {
      // 余额加载失败由 marketStream 处理，这里不重复 toast
      throw error
    } finally {
      loading.value = false
    }
  }

  /* ---------- 充币地址 ---------- */
  const depositAddress = ref<{ currency: string; data: Awaited<ReturnType<typeof getDepositAddress>> } | null>(null)
  const loadingDepositAddress = ref(false)

  async function fetchDepositAddress(currency: string) {
    loadingDepositAddress.value = true
    try {
      depositAddress.value = { currency: currency.toUpperCase(), data: await getDepositAddress(currency) }
    } finally {
      loadingDepositAddress.value = false
    }
  }

  /* ---------- 充提记录 ---------- */
  const deposits = ref<Paginated<Deposit>>({ list: [], page: 1, total: 0, totalPages: 0 })
  const withdraws = ref<Paginated<Withdraw>>({ list: [], page: 1, total: 0, totalPages: 0 })
  const transactions = ref<Paginated<AccountTransaction>>({ list: [], page: 1, total: 0, totalPages: 0 })
  const loadingRecords = ref(false)

  async function fetchDeposits(currency?: string, page = 1, limit = 20) {
    deposits.value = await getDeposits({ currency, page, limit })
  }

  async function fetchWithdraws(currency?: string, page = 1, limit = 20) {
    withdraws.value = await getWithdraws({ currency, page, limit })
  }

  async function fetchTransactions(currency?: string, page = 1, limit = 20) {
    transactions.value = await getTransactions({ currency, page, limit })
  }

  async function submitWithdraw(payload: CreateWithdrawPayload): Promise<Withdraw | null> {
    try {
      const created = await createWithdraw(payload)
      withdraws.value.list.unshift(created)
      toast.push(t('assets.withdrawSubmitted'), 'success')
      return created
    } catch (error) {
      toastApiError(error)
      return null
    }
  }

  /* ---------- 收款人 ---------- */
  const beneficiaries = ref<Beneficiary[]>([])
  const loadingBeneficiaries = ref(false)

  async function fetchBeneficiaries(currency?: string) {
    loadingBeneficiaries.value = true
    try {
      beneficiaries.value = await getBeneficiaries(currency)
    } finally {
      loadingBeneficiaries.value = false
    }
  }

  async function addBeneficiary(payload: CreateBeneficiaryPayload): Promise<Beneficiary | null> {
    try {
      const created = await createBeneficiary(payload)
      beneficiaries.value.push(created)
      toast.push(t('assets.beneficiaryAdded'), 'success')
      return created
    } catch (error) {
      toastApiError(error)
      return null
    }
  }

  async function removeBeneficiary(id: string): Promise<boolean> {
    try {
      await deleteBeneficiary(id)
      beneficiaries.value = beneficiaries.value.filter((b) => b.id !== id)
      toast.push(t('assets.beneficiaryDeleted'), 'info')
      return true
    } catch (error) {
      toastApiError(error)
      return false
    }
  }

  async function confirmBeneficiary(id: string, pin: string): Promise<Beneficiary | null> {
    try {
      const updated = await activateBeneficiary(id, pin)
      const idx = beneficiaries.value.findIndex((b) => b.id === id)
      if (idx >= 0) beneficiaries.value[idx] = updated
      toast.push(t('assets.beneficiaryActivated'), 'success')
      return updated
    } catch (error) {
      toastApiError(error)
      return null
    }
  }

  async function resendBeneficiaryConfirmation(id: string): Promise<boolean> {
    try {
      await resendBeneficiaryPin(id)
      return true
    } catch (error) {
      toastApiError(error)
      return false
    }
  }

  /* ---------- 汇总加载 ---------- */
  async function fetchWalletRecords(currency?: string) {
    loadingRecords.value = true
    try {
      const results = await Promise.allSettled([
        fetchDeposits(currency),
        fetchWithdraws(currency),
        fetchTransactions(currency),
        fetchBeneficiaries(currency),
      ])
      const hasError = results.some((r) => r.status === 'rejected')
      if (hasError) throw new Error('records load failed')
    } finally {
      loadingRecords.value = false
    }
  }

  return {
    balances,
    loading,
    fetchBalances,
    depositAddress,
    loadingDepositAddress,
    fetchDepositAddress,
    deposits,
    withdraws,
    transactions,
    loadingRecords,
    fetchDeposits,
    fetchWithdraws,
    fetchTransactions,
    submitWithdraw,
    beneficiaries,
    loadingBeneficiaries,
    fetchBeneficiaries,
    addBeneficiary,
    removeBeneficiary,
    confirmBeneficiary,
    resendBeneficiaryConfirmation,
    toastApiError,
    fetchWalletRecords,
  }
})