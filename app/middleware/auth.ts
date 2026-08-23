import { TOKEN_STORAGE_KEY } from '~/utils/constants'

/**
 * 路由守卫骨架：认证检查。
 * 机制：在需要登录的页面 definePageMeta({ middleware: 'auth' }) 后生效。
 * 当前各页面均未启用（meta.requiresAuth 默认关闭），仅保留机制供后续接入。
 */
export default defineNuxtRouteMiddleware((to) => {
  const requiresAuth = to.meta.requiresAuth === true
  // localStorage 仅客户端可用；未来开启 SSR 时守卫也不会崩
  const token = import.meta.client ? localStorage.getItem(TOKEN_STORAGE_KEY) : null
  if (requiresAuth && !token) {
    return navigateTo('/auth/login')
  }
})