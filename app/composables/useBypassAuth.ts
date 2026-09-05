/*** 前端开发环境开关 — .env 的 NUXT_PUBLIC_DEV_MODE 控制
 * true=开发预览（Mock 数据/免登录/无拦截），false=生产（真后端/需登录）
 * 兼容：localStorage `mock:bypassAuth` 与 ?mockBypass=1/0 仍可临时覆盖，无需重启
 *
 * 环境门禁：URL/localStorage 覆盖只在 dev 生效（import.meta.dev）。
 * 生产构建中 devMode 恒为 false 且覆盖通道被剔除，任何访客都无法切到 Mock 数据源。
 */
export const BYPASS_KEY = 'mock:bypassAuth'

export function isBypassEnabled(): boolean {
  // 0. 生产构建（import.meta.dev=false）：Mock 通道整体关闭
  if (import.meta.dev === false) return false
  // 1. URL 临时覆盖最高优
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search)
    if (params.get('mockBypass') === '1') {
      localStorage.setItem(BYPASS_KEY, 'true')
      return true
    }
    if (params.get('mockBypass') === '0') {
      localStorage.setItem(BYPASS_KEY, 'false')
      return false
    }
  }
  // 2. localStorage 显式覆盖 .env
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem(BYPASS_KEY)
    if (stored === 'true') return true
    if (stored === 'false') return false
  }
  // 3. 回落到 .env 主开关
  try {
    const config = useRuntimeConfig()
    if (config.public.devMode === true || (config.public as unknown as { devMode: unknown }).devMode === 'true') return true
  } catch {}
  return false
}

export function setBypassEnabled(next: boolean) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(BYPASS_KEY, next ? 'true' : 'false')
}

export function useBypassAuth() {
  const enabled = ref(isBypassEnabled())

  function toggle() {
    const next = !enabled.value
    setBypassEnabled(next)
    enabled.value = next
    if (typeof window !== 'undefined') window.location.reload()
  }

  if (typeof window !== 'undefined') {
    const onStorage = (e: StorageEvent) => {
      if (e.key === BYPASS_KEY) enabled.value = e.newValue === 'true'
    }
    window.addEventListener('storage', onStorage)
    onScopeDispose(() => window.removeEventListener('storage', onStorage))
  }

  return { enabled, toggle, setEnabled: setBypassEnabled }
}
