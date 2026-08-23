/** 账户域类型 */
export interface AccountBalance {
  asset: string
  available: number
  frozen: number
  total: number
}

/** 用户信息 */
export interface User {
  id: string
  username: string
  /** 展示昵称 */
  nickname: string
  createdAt: number
}

/** 登录 / 注册入参 */
export interface AuthPayload {
  username: string
  password: string
}

/** 登录 / 注册结果 */
export interface AuthResult {
  token: string
  user: User
}