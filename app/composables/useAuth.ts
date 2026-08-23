import { computed, ref } from 'vue'
import type { AuthPayload, User } from '@/types/account'
import { getCurrentUser, login as apiLogin, register as apiRegister } from '@/api/auth'
import { TOKEN_STORAGE_KEY } from '@/utils/constants'

/**
 * 认证 hook：登录 / 注册 / 当前用户 / 登出。
 * token 持久化到 localStorage；store/auth 与认证页共用本逻辑。
 */
export function useAuth() {
  const user = ref<User | null>(null)
  const token = ref<string | null>(localStorage.getItem(TOKEN_STORAGE_KEY))
  const loading = ref(false)

  const isAuthenticated = computed(() => token.value !== null && token.value !== '')

  function persistToken(next: string | null) {
    token.value = next
    if (next) {
      localStorage.setItem(TOKEN_STORAGE_KEY, next)
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  }

  async function login(payload: AuthPayload) {
    loading.value = true
    try {
      const res = await apiLogin(payload)
      persistToken(res.token)
      user.value = res.user
      return res
    } finally {
      loading.value = false
    }
  }

  async function register(payload: AuthPayload) {
    loading.value = true
    try {
      const res = await apiRegister(payload)
      persistToken(res.token)
      user.value = res.user
      return res
    } finally {
      loading.value = false
    }
  }

  async function fetchCurrentUser() {
    if (!isAuthenticated.value) return
    try {
      user.value = await getCurrentUser()
    } catch {
      logout()
    }
  }

  function logout() {
    persistToken(null)
    user.value = null
  }

  return { user, token, loading, isAuthenticated, login, register, fetchCurrentUser, logout }
}