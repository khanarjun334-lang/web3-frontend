import type {
  ApiKey,
  ChangePasswordPayload,
  CreatedApiKey,
  OtpSetup,
  Phone,
  UpdateProfilePayload,
  UserActivity,
} from '@/types/profile'
import type { User } from '@/types/account'
import { apiDelete, apiGet, apiPost, apiPut } from './http'
import { toUser, type BackendUser } from './adapters'

/**
 * ============================================================
 * 用户资源 API 门面层
 * 端点契约见 doc/frontend-api.md：
 *   GET, PUT    /api/auth/resource/users/me
 *   PUT         /api/auth/resource/users/password
 *   GET, POST   /api/auth/resource/api_keys
 *   PATCH, DEL  /api/auth/resource/api_keys/:id
 *   POST        /api/auth/resource/otp/enable
 *   POST        /api/auth/resource/otp/generate_qrcode
 *   POST        /api/auth/resource/phones
 *   POST        /api/auth/resource/phones/send_code
 *   POST        /api/auth/resource/phones/verify
 *   POST        /api/auth/resource/profiles
 *   GET         /api/auth/resource/users/activity/:topic
 *
 * 后端返回 Peatio 风格：snake_case、时间秒级。
 * ============================================================ */

/** GET /api/auth/resource/users/me */
export function getCurrentUser(): Promise<User> {
  return apiGet<BackendUser>('/api/auth/resource/users/me').then(toUser)
}

/** PUT /api/auth/resource/users/me */
export async function updateCurrentUser(payload: UpdateProfilePayload): Promise<User> {
  const raw = await apiPut<BackendUser>('/api/auth/resource/users/me', {
    ...(payload.nickname ? { nickname: payload.nickname } : {}),
    ...(payload.username ? { username: payload.username } : {}),
  })
  return toUser(raw)
}

/** PUT /api/auth/resource/users/password */
export async function changePassword(payload: ChangePasswordPayload): Promise<void> {
  await apiPut('/api/auth/resource/users/password', {
    old_password: payload.oldPassword,
    password: payload.newPassword,
    confirm_password: payload.confirmPassword,
  })
}

/* ---------- API Keys ---------- */

interface BackendApiKey {
  id?: unknown
  algorithm?: unknown
  kid?: unknown
  created_at?: unknown
  secret?: unknown
}

function toApiKey(raw: BackendApiKey): ApiKey {
  return {
    id: String(raw.id ?? raw.kid ?? ''),
    algorithm: String(raw.algorithm ?? 'HS256'),
    kid: String(raw.kid ?? raw.id ?? ''),
    createdAt: typeof raw.created_at === 'number' ? raw.created_at : Date.now(),
  }
}

/** GET /api/auth/resource/api_keys */
export async function getApiKeys(): Promise<ApiKey[]> {
  const raw = await apiGet<unknown[]>('/api/auth/resource/api_keys')
  const list = Array.isArray(raw) ? raw : []
  return list
    .filter((item): item is BackendApiKey => item != null && typeof item === 'object')
    .map(toApiKey)
}

/** POST /api/auth/resource/api_keys */
export async function createApiKey(algorithm = 'HS256'): Promise<CreatedApiKey> {
  const raw = await apiPost<BackendApiKey>('/api/auth/resource/api_keys', { algorithm })
  return { ...toApiKey(raw), secret: typeof raw.secret === 'string' ? raw.secret : undefined }
}

/** DELETE /api/auth/resource/api_keys/:id */
export async function deleteApiKey(id: string): Promise<void> {
  await apiDelete(`/api/auth/resource/api_keys/${encodeURIComponent(id)}`)
}

/* ---------- OTP ---------- */

/** POST /api/auth/resource/otp/generate_qrcode */
export async function generateOtpQrCode(): Promise<OtpSetup> {
  const raw = await apiPost<Record<string, unknown>>('/api/auth/resource/otp/generate_qrcode')
  return {
    uri: String(raw.uri ?? raw.url ?? ''),
    codes: Array.isArray(raw.codes)
      ? raw.codes.filter((c): c is string => typeof c === 'string')
      : undefined,
  }
}

/** POST /api/auth/resource/otp/enable */
export async function enableOtp(code: string): Promise<void> {
  await apiPost('/api/auth/resource/otp/enable', { code })
}

/* ---------- Phone ---------- */

/** POST /api/auth/resource/phones/send_code */
export async function sendPhoneVerificationCode(phone: Phone): Promise<void> {
  await apiPost('/api/auth/resource/phones/send_code', {
    country: phone.country ?? '',
    number: phone.number,
  })
}

/** POST /api/auth/resource/phones/verify */
export async function verifyPhone(phone: Phone, code: string): Promise<void> {
  await apiPost('/api/auth/resource/phones/verify', {
    country: phone.country ?? '',
    number: phone.number,
    code,
  })
}

/** POST /api/auth/resource/phones */
export async function bindPhone(phone: Phone): Promise<void> {
  await apiPost('/api/auth/resource/phones', {
    country: phone.country ?? '',
    number: phone.number,
  })
}

/* ---------- Activity ---------- */

interface BackendActivity {
  id?: unknown
  topic?: unknown
  result?: unknown
  user_agent?: unknown
  created_at?: unknown
}

function toActivity(raw: BackendActivity): UserActivity {
  return {
    id: String(raw.id ?? ''),
    topic: String(raw.topic ?? ''),
    result: typeof raw.result === 'string' ? raw.result : undefined,
    userAgent: typeof raw.user_agent === 'string' ? raw.user_agent : undefined,
    createdAt: typeof raw.created_at === 'number' ? raw.created_at : Date.now(),
  }
}

/** GET /api/auth/resource/users/activity/:topic
 *  topic 必填，可用值：all / session / password / otp
 */
export async function getUserActivity(topic: 'all' | 'session' | 'password' | 'otp'): Promise<UserActivity[]> {
  const raw = await apiGet<unknown[]>(`/api/auth/resource/users/activity/${encodeURIComponent(topic)}`)
  const list = Array.isArray(raw) ? raw : []
  return list
    .filter((item): item is BackendActivity => item != null && typeof item === 'object')
    .map(toActivity)
}
