import { defineStore } from 'pinia'
import { useAuth } from '@/composables/useAuth'

/**
 * 认证 store（单例）：登录态、当前用户。
 * 逻辑在 composables/useAuth，此处仅做 Pinia 挂载，供全局组件共享。
 */
export const useAuthStore = defineStore('auth', () => {
  return useAuth()
})