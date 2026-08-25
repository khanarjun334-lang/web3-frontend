/** 账户域类型 */
export interface AccountBalance {
  asset: string
  available: number
  frozen: number
  total: number
}

/** 账户状态：pending 表示未完成邮箱验证（文档「门槛一」） */
export type UserState = 'pending' | 'active'

/** 用户信息（对应 GET /api/auth/resource/users/me 返回的子集） */
export interface User {
  id: string
  username: string
  /** 展示昵称 */
  nickname: string
  /** 登录邮箱（后端以邮箱为登录标识） */
  email?: string
  /** 账户激活状态 */
  state?: UserState
  /** 认证等级（等级不足时交易接口返回 market.trade.not_permitted） */
  level?: number
  createdAt: number
}

/** 登录 / 注册入参（后端以邮箱作为身份标识） */
export interface AuthPayload {
  email: string
  password: string
}

/** 登录 / 注册结果；token 为空表示未建立会话（如注册后待激活） */
export interface AuthResult {
  token: string
  user: User
}
