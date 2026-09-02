/*** 前端开发绕过登录开关 — 不受后端影响直接预览私有页
 * 开启后：
 * - `middleware/auth` 不拦截
 * - `useAuth.isAuthenticated` 恒为 true
 * - `fetchCurrentUser` 返回本地 Mock 用户
 * 存储：localStorage `mock:bypassAuth` = 'true' | null
 * URL 快捷：?mockBypass=1 开启，?mockBypass=0 关闭
 */
export const BYPASS_KEY = 'mock:bypassAuth'

export function isBypassEnabled(): boolean {
  if (typeof localStorage === 'undefined') return false
  // URL 优先
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mockBypass') === '1') {
      localStorage.setItem(BYPASS_KEY, 'true')
      return true
    }
    if (params.get('mockBypass') === '0') {
      localStorage.removeItem(BYPASS_KEY)
      return false
    }
  }
  return localStorage.getItem(BYPASS_KEY) === 'true'
}

export function setBypassEnabled(next: boolean) {
  if (typeof localStorage === 'undefined') return
  if (next) localStorage.setItem(BYPASS_KEY, 'true')
  else localStorage.removeItem(BYPASS_KEY)
}

export function useBypassAuth() {
  const enabled = ref(isBypassEnabled())

  function toggle() {
    const next = !enabled.value
    setBypassEnabled(next)
    enabled.value = next
    // 切换后刷新以重置所有 store 的 requiresAuth 判断
    if (typeof window !== 'undefined') window.location.reload()
  }

  // 监听其他标签页切换
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === BYPASS_KEY) enabled.value = e.newValue === 'true'
    })
  }

  return { enabled, toggle, setEnabled: setBypassEnabled }
}
