import type { AuthPayload, AuthResult, User } from '@/types/account'
import { ApiError, apiDelete, apiPost, apiGet } from './http'
import { toUser, type BackendUser } from './adapters'
/**
 * ============================================================
 * 认证 API 门面层
 * 端点契约见 doc/frontend-api.md：
 *   POST   /api/auth/identity/sessions   登录（含两步验证 OTP 分支）
 *   DELETE /api/auth/identity/sessions   退出登录
 *   POST   /api/auth/identity/users      注册
 *   GET    /api/auth/resource/users/me   当前用户
 *
 * 会话凭据由后端以 Cookie 下发，浏览器端自动携带。
 * 注意文档中的两道门槛：401 + jwt.decode_and_verify 表示账号未激活，
 * 不是登录失效；403 + market.trade.not_permitted 表示认证等级不足。
 * ============================================================
 */

export interface LoginOptions {
  /** 两步验证的 6 位验证码（首登返回 missing_otp 后由用户输入） */
  otpCode?: string
}

/** POST /api/auth/identity/sessions —— 凭据正确但需要 OTP 时抛 ApiError(missingOtp) */
export async function login(payload: AuthPayload, options: LoginOptions = {}): Promise<AuthResult> {
  const user = await apiPost<BackendUser>('/api/auth/identity/sessions', {
    email: payload.email,
    password: payload.password,
    ...(options.otpCode ? { otp_code: options.otpCode } : {}),
  })
  return { token: 'cookie-session', user: toUser(user) }
}

/** POST /api/auth/identity/users —— 注册成功不等于可交易，需邮箱激活 */
export async function register(payload: AuthPayload): Promise<AuthResult> {
  const created = await apiPost<BackendUser>('/api/auth/identity/users', {
    email: payload.email,
    password: payload.password,
  })
  const user = toUser(created)
  // 注册接口本身不建立会话；尝试静默登录一次，失败不影响注册结果返回
  try {
    await login(payload)
    return { token: 'cookie-session', user }
  } catch {
    return { token: '', user }
  }
}

/** GET /api/auth/resource/users/me */
export function getCurrentUser(): Promise<User> {
  return apiGet<BackendUser>('/api/auth/resource/users/me').then(toUser)
}

/** DELETE /api/auth/identity/sessions —— 204 即成功 */
export async function logout(): Promise<void> {
  try {
    await apiDelete('/api/auth/identity/sessions')
  } catch (error) {
    if (error instanceof ApiError && error.status !== 401) throw error
  }
}

export interface IdentityConfig {
  /** 服务端对密码的正则要求 */
  password_regexp?: string
  /** 服务端要求的最小长度（兜底 8） */
  password_min_length?: number
}

/** GET /api/auth/identity/configs —— 读取注册/认证规则（如密码正则） */
export async function getIdentityConfig(): Promise<IdentityConfig> {
  return apiGet<IdentityConfig>('/api/auth/identity/configs')
}

export type PasswordLevel = 'weak' | 'medium' | 'strong'

export interface PasswordStrength {
  /** 密码熵值（bit），后端可能返回数字或 { score/entropy } 对象 */
  score: number
  level: PasswordLevel
}

/**
 * POST /api/auth/public/password/validate —— 注册/改密表单的强度提示。
 * 文档未给字段名，做容错解析：数字直用，对象取 entropy/score/bit 字段。
 */
export async function validatePassword(password: string): Promise<PasswordStrength> {
  const raw = await apiPost<unknown>('/api/auth/public/password/validate', { password })
  let score = 0
  if (typeof raw === 'number') {
    score = raw
  } else if (raw != null && typeof raw === 'object') {
    const record = raw as Record<string, unknown>
    for (const key of ['entropy', 'score', 'bit', 'bits', 'strength']) {
      const value = record[key]
      if (typeof value === 'number') {
        score = value
        break
      }
    }
  }
  return { score, level: strengthLevel(score) }
}

/** 熵值分档：<40 弱、40~70 中、>=70 强 */
function strengthLevel(score: number): PasswordLevel {
  if (score >= 70) return 'strong'
  if (score >= 40) return 'medium'
  return 'weak'
}

/**
 * POST /api/auth/identity/users/password/generate_code
 * 文档约定：无论邮箱是否已注册都返回 201（防账号枚举），
 * 前端提示统一为「如果该邮箱已注册，验证码已发送」。
 */
export async function sendPasswordResetCode(email: string): Promise<void> {
  await apiPost('/api/auth/identity/users/password/generate_code', { email })
}

/**
 * POST /api/auth/identity/users/password/confirm_code —— 凭验证码重置密码。
 * 文档未给请求体字段名，这里同时携带 code / verification_code 与
 * password / new_password 两组别名，待对照 baseapp 实际抓包后收敛。
 */
export async function confirmPasswordReset(params: {
  email: string
  code: string
  newPassword: string
}): Promise<void> {
  await apiPost('/api/auth/identity/users/password/confirm_code', {
    email: params.email,
    code: params.code,
    verification_code: params.code,
    password: params.newPassword,
    new_password: params.newPassword,
  })
}
