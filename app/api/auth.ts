import type { AuthPayload, AuthResult, User } from '@/types/account'
import { mockCurrentUser, mockLogin, mockRegister } from '@/mock/auth'

/**
 * ============================================================
 * 认证 API 门面层
 * 当前全部返回 Mock 数据并模拟网络延迟。
 * 接入真实后端时仅替换本文件实现，保持函数签名不变。
 * ============================================================
 */

/** POST /api/v1/auth/login */
export function login(payload: AuthPayload): Promise<AuthResult> {
  return mockLogin(payload)
}

/** POST /api/v1/auth/register */
export function register(payload: AuthPayload): Promise<AuthResult> {
  return mockRegister(payload)
}

/** GET /api/v1/auth/me */
export function getCurrentUser(): Promise<User> {
  return mockCurrentUser()
}