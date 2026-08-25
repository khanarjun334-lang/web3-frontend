/** 用户资源/个人中心域类型（对应 /api/auth/resource/*） */

/** API Key */
export interface ApiKey {
  id: string
  /** 展示名/算法 */
  algorithm: string
  /** 公钥/Key ID */
  kid: string
  /** 创建时间 */
  createdAt: number
}

/** 创建 API Key 的响应（通常只返回一次完整密钥） */
export interface CreatedApiKey extends ApiKey {
  /** 仅创建时返回，之后不可再取 */
  secret?: string
}

/** 用户活动记录 */
export interface UserActivity {
  id: string
  /** 行为主题：login / password / otp / withdrawal 等 */
  topic: string
  /** 行为结果：success / failed 等 */
  result?: string
  /** 用户代理/IP 等 */
  userAgent?: string
  /** 发生时间 */
  createdAt: number
}

/** 修改密码入参 */
export interface ChangePasswordPayload {
  /** 旧密码 */
  oldPassword: string
  /** 新密码 */
  newPassword: string
  /** 确认新密码 */
  confirmPassword: string
}

/** 更新用户资料入参 */
export interface UpdateProfilePayload {
  /** 昵称 */
  nickname?: string
  /** 用户名 */
  username?: string
}

/** 手机号 */
export interface Phone {
  country?: string
  number: string
  validated?: boolean
}

/** OTP 启用准备结果 */
export interface OtpSetup {
  /** 用于二维码的 URI */
  uri: string
  /** 备用恢复码 */
  codes?: string[]
}
