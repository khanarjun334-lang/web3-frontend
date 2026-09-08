import type { FetchError } from 'ofetch'
import { TOKEN_STORAGE_KEY } from '@/utils/constants'

/**
 * ============================================================
 * HTTP 基础客户端
 * 统一使用页面相对路径（<page-origin>/api/...），开发环境经 devProxy 转发，
 * 生产环境由 nginx 反代到后端网关，禁止硬编码后端域名。
 * 会话凭据走 Cookie（credentials: include），不得放入查询参数。
 *
 * 后端错误约定：非 2xx 响应体形如 { "errors": ["error.code"] }。
 * ============================================================
 */

/** 文档中定义的关键业务错误码（doc/frontend-api.md） */
export const API_ERROR_CODES = {
  /** 登录凭据正确但账号开启了两步验证，需引导输入 6 位验证码后重新提交 */
  missingOtp: 'identity.session.missing_otp',
  /** 两步验证码错误或已过期 */
  invalidOtp: 'identity.session.invalid_otp',
  /** 账号未激活（并非令牌失效），不应触发重新登录 */
  accountInactive: 'jwt.decode_and_verify',
  /** 账户认证等级不足，无法交易，应渲染为引导完成认证的提示 */
  tradeNotPermitted: 'market.trade.not_permitted',
  /** 无此操作权限（权限配置拒绝或误调管理接口），不应登出 */
  invalidPermission: 'authz.invalid_permission',
  /** 管理侧能力校验拒绝（403 + admin.ability.not_permitted），不应登出 */
  adminNotPermitted: 'admin.ability.not_permitted',
  /** 资源记录不存在（如新用户查询单币种余额） */
  recordNotFound: 'record.not_found',
  /** 提现 OTP 缺失或错误（422），需分支重输 6 位验证码 */
  withdrawInvalidOtp: 'account.withdraw.invalid_otp',
  /** 提现金额非法 */
  withdrawInvalidAmount: 'account.withdraw.invalid_amount',
  /** 活动记录为空（password/otp 等 topic 无记录时 422） */
  noActivity: 'resource.user.no_activity',
} as const

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES]

/** 携带后端错误码数组的 API 异常 */
export class ApiError extends Error {
  readonly status: number
  readonly codes: readonly string[]

  constructor(status: number, codes: readonly string[], message?: string) {
    super(message ?? codes[0] ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.codes = codes
  }

  has(code: string): boolean {
    return this.codes.includes(code)
  }
}

function extractCodes(data: unknown): string[] {
  if (data && typeof data === 'object' && Array.isArray((data as { errors?: unknown }).errors)) {
    return ((data as { errors: unknown[] }).errors ?? [])
      .filter((c): c is string => typeof c === 'string')
  }
  return []
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const fetchError = error as Partial<FetchError> | undefined
  const status = fetchError?.statusCode ?? fetchError?.response?.status ?? 0
  const responseData: unknown = fetchError?.response?._data ?? fetchError?.data
  const codes = extractCodes(responseData)
  if (status === 0 && codes.length === 0) {
    return new ApiError(0, ['network.error'], error instanceof Error ? error.message : 'Network error')
  }
  return new ApiError(status, codes)
}

interface RequestOptions {
  query?: Record<string, string | number | undefined>
  body?: unknown
}

/** 开发环境后端可能不可达，避免用户长时间无反馈；生产由 nginx 反代，通常更快 */
const DEFAULT_API_TIMEOUT_MS = 15000
function getApiTimeoutMs(): number {
  try {
    const v = Number(useRuntimeConfig().public.apiTimeoutMs ?? DEFAULT_API_TIMEOUT_MS)
    if (!Number.isFinite(v)) return DEFAULT_API_TIMEOUT_MS
    return Math.min(60000, Math.max(5000, Math.floor(v)))
  } catch {
    return DEFAULT_API_TIMEOUT_MS
  }
}

function shouldMock(): boolean {
  // 生产构建（import.meta.dev=false）永远走真请求，localStorage 覆盖通道不生效
  if (import.meta.dev === false) return false
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem('mock:bypassAuth')
    if (stored === 'true') return true
    if (stored === 'false') return false
  }
  try { if (useRuntimeConfig().public.devMode === true) return true } catch {}
  // 默认走真请求（安全方向）：dev 预览必须由 .env 显式开启
  return false
}

async function request<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, options: RequestOptions = {}): Promise<T> {
  // dev 模式：直接返回 Mock，不发真请求，彻底隔离 403（动态导入，生产不打包 mock）
  if (shouldMock()) {
    const { getMockResponse } = await import('./mock')
    const mock = getMockResponse(path, options.query as Record<string, unknown>, method)
    if (mock !== null) {
      await new Promise(r => setTimeout(r, 80))
      return mock as T
    }
    if (path.startsWith('/api/')) {
      await new Promise(r => setTimeout(r, 80))
      if (method === 'GET') return [] as unknown as T
      return {} as T
    }
  }
  try {
    return await $fetch<T>(path, {
      method,
      query: options.query,
      body: options.body as Record<string, unknown> | undefined,
      credentials: 'include',
      retry: 0,
      timeout: getApiTimeoutMs(),
      // FormData（multipart）必须交给浏览器自动生成含 boundary 的 Content-Type
      headers:
        options.body !== undefined && !(options.body instanceof FormData)
          ? { 'Content-Type': 'application/json' }
          : undefined,
    })
  } catch (error) {
    const apiError = toApiError(error)
    handleSessionExpired(apiError, path)
    throw apiError
  }
}

export function apiGet<T>(path: string, query?: RequestOptions['query']): Promise<T> {
  return request<T>('GET', path, { query })
}

export function apiPost<T>(path: string, body?: unknown, query?: RequestOptions['query']): Promise<T> {
  return request<T>('POST', path, { body, query })
}

export function apiPut<T>(path: string, body?: unknown, query?: RequestOptions['query']): Promise<T> {
  return request<T>('PUT', path, { body, query })
}

export function apiPatch<T>(path: string, body?: unknown, query?: RequestOptions['query']): Promise<T> {
  return request<T>('PATCH', path, { body, query })
}

export function apiDelete<T>(path: string, query?: RequestOptions['query']): Promise<T> {
  return request<T>('DELETE', path, { query })
}

/* ---------- 会话失效全局守卫 ---------- */

/**
 * 这些前缀的接口 401 属于业务语义（密码错误、邮箱已注册、忘记密码流程），
 * 不代表会话失效，绝不能触发登出跳转。
 */
const AUTH_ACTION_PATH_PREFIXES = ['/api/auth/identity/', '/api/auth/public/']

/** 模块级去重：并发请求同时 401 时只跳转一次；整页跳转后自动重置 */
let sessionExpiredHandled = false

/**
 * 会话过期集中处理：清掉本地登录标记并整页跳转到登录页（带 redirect 回跳参数）。
 * 仅客户端生效；「账号未激活」（401 + jwt.decode_and_verify）按文档约定不视为登录失效。
 * 采用整页跳转而非路由跳转：可一并重置所有 store/WS 状态，避免僵尸登录态残留。
 */
function handleSessionExpired(error: ApiError, path: string): void {
  if (!import.meta.client || sessionExpiredHandled) return
  // 开发环境（.env NUXT_PUBLIC_DEV_MODE=true 或开关）不触发会话失效跳转；生产构建始终启用守卫
  if (import.meta.dev !== false) {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem('mock:bypassAuth')
      if (stored === 'true') return
      if (stored !== 'false') {
        try { if (useRuntimeConfig().public.devMode === true) return } catch {}
      }
    } else {
      try { if (useRuntimeConfig().public.devMode === true) return } catch {}
    }
  }
  if (error.status !== 401) return
  if (error.has(API_ERROR_CODES.accountInactive)) return
  if (error.has(API_ERROR_CODES.invalidPermission) || error.has(API_ERROR_CODES.adminNotPermitted)) return
  // 空 errors 的 401 可能是路径拼错（doc 355-359），仅对需认证前缀才视为会话失效
  if (error.codes.length === 0 && !path.startsWith('/api/exchange/') && !path.startsWith('/api/auth/resource/')) return
  if (AUTH_ACTION_PATH_PREFIXES.some((prefix) => path.startsWith(prefix))) return

  sessionExpiredHandled = true
  localStorage.removeItem(TOKEN_STORAGE_KEY)

  // i18n strategy=prefix_except_default，默认 zh 无前缀，仅 en 带 /en 前缀
  const { pathname, search } = window.location
  const localePrefix = /^\/en(?=\/|$)/.test(pathname) ? '/en' : ''
  const redirect = encodeURIComponent(pathname + search)
  window.location.assign(`${localePrefix}/auth/login?redirect=${redirect}`)
  // 若跳转未发生（被拦截/测试环境），3s 后自动复位，允许后续真实过期再次触发
  setTimeout(() => {
    sessionExpiredHandled = false
  }, 3000)
}

/**
 * 把 ApiError 错误码映射为面向用户的 i18n key（errors.* 命名空间），
 * 未识别的错误码返回通用失败文案；调用方用 t(key) 渲染，不暴露内部服务名。
 */
export function apiErrorI18nKey(error: unknown): string {
  const apiError = toApiError(error)
  switch (true) {
    case apiError.has(API_ERROR_CODES.missingOtp):
      return 'errors.otpRequired'
    case apiError.has(API_ERROR_CODES.accountInactive):
      return 'errors.accountInactive'
    case apiError.has(API_ERROR_CODES.tradeNotPermitted):
      return 'errors.tradeNotPermitted'
    case apiError.has(API_ERROR_CODES.invalidOtp):
    case apiError.has(API_ERROR_CODES.withdrawInvalidOtp):
      return 'errors.otpInvalid'
    case apiError.has(API_ERROR_CODES.invalidPermission):
    case apiError.has(API_ERROR_CODES.adminNotPermitted):
      return 'errors.invalidPermission'
    case apiError.has(API_ERROR_CODES.recordNotFound):
      return 'errors.recordNotFound'
    case apiError.status === 401:
      return 'errors.unauthorized'
    case apiError.status === 403:
      return 'errors.forbidden'
    case apiError.status === 422 || apiError.status === 400:
      return 'errors.validation'
    case apiError.status === 429:
      return 'errors.rateLimited'
    case apiError.status >= 500:
      return 'errors.serverError'
    case apiError.status === 0:
      return 'errors.network'
    default:
      return 'errors.generic'
  }
}
