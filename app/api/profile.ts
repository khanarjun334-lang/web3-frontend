import type {
  ApiKey,
  ChangePasswordPayload,
  CreatedApiKey,
  OtpSetup,
  Phone,
  UpdateProfilePayload,
  UserActivity,
  UserLabel,
} from '@/types/profile'
import type { User } from '@/types/account'
import { apiDelete, apiGet, apiPost, apiPut, API_ERROR_CODES, ApiError } from './http'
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

/**
 * POST /api/auth/resource/otp/generate_qrcode
 * 当前部署实测返回 { data: { barcode: "<base64 PNG>" } }；兼容 uri/codes 形态。
 */
export async function generateOtpQrCode(): Promise<OtpSetup> {
  const raw = await apiPost<Record<string, unknown>>('/api/auth/resource/otp/generate_qrcode')
  const data = (raw.data ?? raw) as Record<string, unknown>
  const barcode =
    typeof data.barcode === 'string'
      ? data.barcode
      : typeof raw.barcode === 'string'
        ? raw.barcode
        : undefined
  return {
    uri: typeof data.uri === 'string' ? data.uri : typeof data.url === 'string' ? data.url : undefined,
    barcode: barcode?.startsWith('data:') ? barcode : barcode ? `data:image/png;base64,${barcode}` : undefined,
    codes: Array.isArray(data.codes)
      ? data.codes.filter((c): c is string => typeof c === 'string')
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

/* ---------- Labels（认证状态标签） ---------- */

/** GET /api/auth/resource/labels —— email/phone/document 等认证状态 */
export async function getUserLabels(): Promise<UserLabel[]> {
  const raw = await apiGet<unknown[]>('/api/auth/resource/labels')
  const list = Array.isArray(raw) ? raw : []
  return list
    .filter((item): item is Record<string, unknown> => item != null && typeof item === 'object')
    .map((item) => ({ key: String(item.key ?? ''), value: String(item.value ?? '') }))
    .filter((l) => l.key !== '')
}

/* ---------- Activity ---------- */

interface BackendActivity {
  id?: unknown
  topic?: unknown
  action?: unknown
  result?: unknown
  user_ip?: unknown
  user_agent?: unknown
  created_at?: unknown
}

function toActivity(raw: BackendActivity): UserActivity {
  const createdAt =
    typeof raw.created_at === 'number'
      ? raw.created_at
      : typeof raw.created_at === 'string' && /^\d+$/.test(raw.created_at)
        ? Number(raw.created_at)
        : typeof raw.created_at === 'string' && !Number.isNaN(Date.parse(raw.created_at))
          ? Date.parse(raw.created_at)
          : Date.now()
  return {
    id: String(raw.id ?? ''),
    topic: String(raw.topic ?? ''),
    action: typeof raw.action === 'string' ? raw.action : undefined,
    result: typeof raw.result === 'string' ? raw.result : undefined,
    ip: typeof raw.user_ip === 'string' ? raw.user_ip : undefined,
    userAgent: typeof raw.user_agent === 'string' ? raw.user_agent : undefined,
    createdAt,
  }
}

/** GET /api/auth/resource/users/activity/:topic
 *  topic 必填，可用值：all / session / password / otp
 *  无记录时后端返回 422 + resource.user.no_activity，属正常空列表
 */
export async function getUserActivity(topic: 'all' | 'session' | 'password' | 'otp'): Promise<UserActivity[]> {
  try {
    const raw = await apiGet<unknown[]>(`/api/auth/resource/users/activity/${encodeURIComponent(topic)}`)
    const list = Array.isArray(raw) ? raw : []
    return list
      .filter((item): item is BackendActivity => item != null && typeof item === 'object')
      .map(toActivity)
  } catch (error) {
    if (error instanceof ApiError && error.status === 422 && error.has(API_ERROR_CODES.noActivity)) {
      return []
    }
    throw error
  }
}
