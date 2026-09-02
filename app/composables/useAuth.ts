import { computed, onScopeDispose, ref } from 'vue'
import type { AuthPayload, User } from '@/types/account'
import type { ChangePasswordPayload, UpdateProfilePayload } from '@/types/profile'
import {
  getCurrentUser,
  logout as apiLogout,
  login as apiLogin,
  register as apiRegister,
} from '@/api/auth'
import { changePassword, updateCurrentUser } from '@/api/profile'
import { API_ERROR_CODES, ApiError, apiErrorI18nKey, toApiError } from '@/api/http'
import { TOKEN_STORAGE_KEY } from '@/utils/constants'
import { BYPASS_KEY } from '@/composables/useBypassAuth'
import { useToastStore } from '@/stores/toast'

const MOCK_USER: User = {
  id: 'mock-user-001',
  username: 'mock_trader',
  nickname: 'Mock Trader',
  email: 'mock@demo.exchange',
  state: 'active',
  level: 3,
  createdAt: Math.floor(Date.now() / 1000) - 86400 * 30,
}

/**
 * 认证 hook：登录 / 注册 / 当前用户 / 登出。
 * 会话凭据由后端 Cookie 维护；localStorage 的 token 仅作为「已登录」标记。
 * 文档约定：401 + jwt.decode_and_verify 表示账号未激活而非登录失效，
 * 此场景不触发登出，交由页面引导用户完成邮箱验证。
 */
export function useAuth() {
  const bypass = typeof localStorage !== 'undefined' && localStorage.getItem(BYPASS_KEY) === 'true'
  const user = ref<User | null>(bypass ? MOCK_USER : null)
  const token = ref<string | null>(bypass ? 'mock-bypass-token' : localStorage.getItem(TOKEN_STORAGE_KEY))
  const loading = ref(false)

  const isAuthenticated = computed(() => {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(BYPASS_KEY) === 'true') return true
    return token.value !== null && token.value !== ''
  })

  function persistToken(next: string | null) {
    token.value = next
    if (next) {
      localStorage.setItem(TOKEN_STORAGE_KEY, next)
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  }

  /* ---------- 多标签页同步：任一标签页登出/登录，其余立即跟随 ---------- */
  function onStorage(event: StorageEvent) {
    if (event.key !== TOKEN_STORAGE_KEY) return
    const next = event.newValue
    if (next === token.value) return
    token.value = next
    if (!next) user.value = null
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage)
    onScopeDispose(() => window.removeEventListener('storage', onStorage))
  }

  async function login(payload: AuthPayload, otpCode?: string) {
    loading.value = true
    try {
      const res = await apiLogin(payload, otpCode ? { otpCode } : {})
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
      if (res.token) persistToken(res.token)
      user.value = res.user
      return res
    } finally {
      loading.value = false
    }
  }

  async function fetchCurrentUser() {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(BYPASS_KEY) === 'true') {
      user.value = MOCK_USER
      return
    }
    if (!isAuthenticated.value) return
    try {
      user.value = await getCurrentUser()
    } catch (error) {
      // 账号未激活（jwt.decode_and_verify）不是登录失效，保留登录态等待激活
      if (error instanceof ApiError) {
        if (error.has(API_ERROR_CODES.accountInactive)) return
        if (error.has(API_ERROR_CODES.invalidPermission) || error.has(API_ERROR_CODES.adminNotPermitted)) return
      }
      const apiErr = toApiError(error)
      // 空 errors 的 401 可能是路径拼错，不视为会话失效
      if (apiErr.status === 401 && apiErr.codes.length === 0) return
      if (apiErr.status === 401) logout()
    }
  }

  async function updateProfile(payload: UpdateProfilePayload): Promise<User | null> {
    const { t } = useNuxtApp().$i18n
    const toast = useToastStore()
    try {
      const updated = await updateCurrentUser(payload)
      user.value = updated
      toast.push(t('profile.profileUpdated'), 'success')
      return updated
    } catch (error) {
      const key = apiErrorI18nKey(error)
      toast.push(String(t(key)), 'error')
      return null
    }
  }

  async function updatePassword(payload: ChangePasswordPayload): Promise<boolean> {
    const { t } = useNuxtApp().$i18n
    const toast = useToastStore()
    try {
      await changePassword(payload)
      toast.push(t('profile.passwordChanged'), 'success')
      return true
    } catch (error) {
      const key = apiErrorI18nKey(error)
      toast.push(String(t(key)), 'error')
      return false
    }
  }

  function logout() {
    void apiLogout().catch(() => undefined)
    persistToken(null)
    user.value = null
  }

  return {
    user,
    token,
    loading,
    isAuthenticated,
    login,
    register,
    fetchCurrentUser,
    updateProfile,
    updatePassword,
    logout,
  }
}
