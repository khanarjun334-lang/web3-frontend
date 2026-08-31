/**
 * 路由 chunk 加载失败自动恢复（client）。
 *
 * 触发场景：
 * - dev：server 重启/HMR 失效后，浏览器旧会话仍持旧模块图，导航时动态导入失败
 * - 生产：发版后旧页面引用的 chunk 已被替换，懒加载路由失败
 *
 * 处理：对目标路由做整页加载（location.assign），从服务器拿到最新入口与模块图，
 * 避免用户卡死在当前页。只针对「模块加载失败」类错误，不吞业务异常。
 */
export default defineNuxtPlugin(() => {
  const router = useRouter()

  const RELOAD_KEY = 'demo-exchange:chunk-reload'

  router.onError((error, to) => {
    const message = error instanceof Error ? error.message : String(error)
    if (
      !/Failed to fetch dynamically imported module/i.test(message) &&
      !/Importing a module script failed/i.test(message) &&
      !/Loading chunk \d+ failed/i.test(message)
    ) return
    if (!import.meta.client || !to?.fullPath) return

    // 循环保护：60s 内同一路由最多自动恢复 2 次，超出则放弃（让错误可见而非死循环）
    let entry: { path: string; count: number; ts: number }
    try {
      entry = JSON.parse(sessionStorage.getItem(RELOAD_KEY) ?? '') as typeof entry
    } catch {
      entry = { path: '', count: 0, ts: 0 }
    }
    const now = Date.now()
    const sameWindow = now - entry.ts < 60_000 && entry.path === to.fullPath
    const count = sameWindow ? entry.count + 1 : 1
    if (count > 2) return
    sessionStorage.setItem(RELOAD_KEY, JSON.stringify({ path: to.fullPath, count, ts: now }))

    window.location.assign(to.fullPath)
  })
})
