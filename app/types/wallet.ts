/** 钱包/充提域类型（对应 /api/exchange/account/* 下资产流转接口） */

/** 充币地址状态 */
export interface DepositAddress {
  currencies: string[]
  address: string | null
  /** pending 表示地址生成中，需轮询直到有地址 */
  state: 'pending' | 'ready'
}

/** 充币记录 */
export interface Deposit {
  id: string
  currency: string
  amount: number
  /** 链上交易哈希 */
  txid: string
  /** 到账 confirmations 数 */
  confirmations: number
  /** 状态：等待确认、已到账等 */
  state: 'submitted' | 'accepted' | 'collected' | 'skipped' | 'canceled'
  createdAt: number
  completedAt?: number
}

/** 提现记录 */
export interface Withdraw {
  id: string
  currency: string
  amount: number
  /** 收款地址或标签 */
  address: string
  /** 状态 */
  state: 'prepared' | 'submitted' | 'accepted' | 'suspected' | 'rejected' | 'processing' | 'succeed' | 'canceled' | 'failed'
  createdAt: number
  completedAt?: number
}

/** 收款人（提现地址）状态 */
export type BeneficiaryState = 'pending' | 'active'

/** 收款人/提现地址 */
export interface Beneficiary {
  id: string
  currency: string
  name: string
  /** 完整地址或账号 */
  address: string
  /** 部分脱敏展示用 */
  maskedAddress?: string
  state: BeneficiaryState
  /** 是否需要 PIN 邮件确认 */
  pinSent?: boolean
}

/** 账户资金流水 */
export interface AccountTransaction {
  id: string
  currency: string
  /** 变动金额（正数为增加，负数为减少） */
  amount: number
  /** 余额变动类型：充值、提现、下单冻结、成交等 */
  kind: 'deposit' | 'withdraw' | 'trade' | 'fee' | 'refund' | 'other'
  createdAt: number
}

/** 通用分页参数 */
export interface PaginationQuery {
  page?: number
  limit?: number
}

/** 通用分页结果 */
export interface Paginated<T> {
  list: T[]
  page: number
  total: number
  totalPages: number
}
