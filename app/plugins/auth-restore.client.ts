/**
 * 会话恢复（仅客户端）：
 * 整页刷新后 Pinia 内存态清零，localStorage 登录标记仍在——
 * 拉取 /users/me 恢复 user，header 与各页面立即呈现登录态。
 *
 * - 未登录（无标记）不发请求，零开销
 * - 标记存在但 Cookie 过期：users/me 返回 401，由 HTTP 层会话守卫
 *   清除标记并送回登录页（假登录态的自愈路径）
 * - 不 await：不阻塞首帧，header 短暂显示游客态后切换（与主流交易所一致）
 */
export default defineNuxtPlugin(() => {
  const auth = useAuthStore()
  void auth.fetchCurrentUser()
})
