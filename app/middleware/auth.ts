import { TOKEN_STORAGE_KEY } from '~/utils/constants'

/**
 * 路由守卫：认证检查。
 * 在需要登录的页面 definePageMeta({ middleware: 'auth' }) 后生效，
 * 未登录跳转登录页并携带 redirect 参数，登录成功后回跳来源页。
 */
export default defineNuxtRouteMiddleware((to) => {
  const requiresAuth = to.meta.requiresAuth === true
  // localStorage 仅客户端可用；未来开启 SSR 时守卫也不会崩
  const token = import.meta.client ? localStorage.getItem(TOKEN_STORAGE_KEY) : null
  if (requiresAuth && !token) {
    return navigateTo({ path: '/auth/login', query: { redirect: to.fullPath } })
  }
})
