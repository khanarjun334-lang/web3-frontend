import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { AccountBalance } from '@/types/account'
import { getAccountBalances } from '@/api/account'

/**
 * 账户 store（单例）：资产余额与明细。
 * 认证信息（用户、token）归属 stores/auth，不在此处重复维护。
 */
export const useAccountStore = defineStore('account', () => {
  const balances = ref<AccountBalance[]>([])
  const loading = ref(false)

  async function fetchBalances() {
    loading.value = true
    try {
      balances.value = await getAccountBalances()
    } finally {
      loading.value = false
    }
  }

  return { balances, loading, fetchBalances }
})