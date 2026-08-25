import type { AuthPayload, AuthResult, User } from '@/types/account'

/**
 * 认证 Mock：模拟登录 / 注册 / 当前用户。
 * 账号体系骨架，供后续接入真实后端前的前端联调用。
 */

const DEMO_USER: User = {
  id: 'demo-user-001',
  username: 'demo',
  nickname: 'Demo 用户',
  createdAt: 1700000000000,
}

const FAKE_TOKEN = 'demo-token'

function delay<T>(data: T, ms: number): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(data), ms))
}

/** 校验必填字段（与后端校验规则对齐的占位实现） */
function validate(payload: AuthPayload): void {
  if (!payload.email || !payload.password) {
    throw new Error('请输入邮箱和密码')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    throw new Error('请输入有效的邮箱地址')
  }
  if (payload.password.length < 6) {
    throw new Error('密码至少 6 位')
  }
}

export function mockLogin(payload: AuthPayload): Promise<AuthResult> {
  validate(payload)
  return delay({ token: FAKE_TOKEN, user: DEMO_USER }, 400)
}

export function mockRegister(payload: AuthPayload): Promise<AuthResult> {
  validate(payload)
  return delay({ token: FAKE_TOKEN, user: DEMO_USER }, 400)
}

export function mockCurrentUser(): Promise<User> {
  return delay({ ...DEMO_USER }, 150)
}