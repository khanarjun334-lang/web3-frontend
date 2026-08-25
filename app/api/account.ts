import type { AccountBalance } from '@/types/account'
import { toBalances, type BackendBalance } from './adapters'
import { apiGet } from './http'

/**
 * ============================================================
 * 账户 API 门面层
 * 端点契约见 doc/frontend-api.md：
 *   GET /api/exchange/account/balances            全币种余额（内嵌 deposit_address）
 *   GET /api/exchange/account/balances/:currency  单币种余额
 *
 * 文档要点：
 * - 单币种接口在账户记录未创建时返回 404 + record.not_found，
 *   即使该币种出现在列表中也如此；应视为余额为零，优先使用列表接口。
 * - 余额列表每项内嵌 deposit_address，可一并取回充币地址。
 * ============================================================
 */

export interface DepositAddress {
  currencies: string[]
  address: string | null
  /** pending 表示地址生成中，需轮询直到有地址 */
  state: 'pending' | 'ready'
}

export interface BalanceEntry extends AccountBalance {
  depositAddress: DepositAddress | null
}

interface BackendBalanceWithAddress extends BackendBalance {
  deposit_address?: {
    currencies?: unknown
    address?: unknown
    state?: unknown
  }
}

/** GET /api/exchange/account/balances */
export async function getAccountBalances(): Promise<AccountBalance[]> {
  const rows = await apiGet<BackendBalanceWithAddress[]>('/api/exchange/account/balances')
  return toBalances(rows)
}

/**
 * GET /api/exchange/account/balances/:currency
 * record.not_found 视为零余额账户而非错误（新用户首次入账前必然出现）。
 */
export async function getAccountBalance(currency: string): Promise<BalanceEntry | null> {
  try {
    const raw = await apiGet<BackendBalanceWithAddress>(
      `/api/exchange/account/balances/${encodeURIComponent(currency.toLowerCase())}`,
    )
    return mapBalanceWithAddress(raw)
  } catch (error) {
    if (error instanceof Error && 'codes' in error) {
      const codes = (error as { codes?: readonly string[] }).codes ?? []
      if (codes.includes('record.not_found')) return zeroBalance(currency)
    }
    throw error
  }
}

function zeroBalance(currency: string): BalanceEntry {
  return { asset: currency.toUpperCase(), available: 0, frozen: 0, total: 0, depositAddress: null }
}

function mapBalanceWithAddress(raw: BackendBalanceWithAddress): BalanceEntry {
  const [base] = toBalances([raw])
  const addr = raw.deposit_address
  const state = typeof addr?.state === 'string' ? addr.state : 'pending'
  const address = typeof addr?.address === 'string' ? addr.address : null
  return {
    ...(base ?? zeroBalance('')),
    depositAddress: addr
      ? {
          currencies: Array.isArray(addr.currencies)
            ? addr.currencies.filter((c): c is string => typeof c === 'string')
            : [],
          address,
          state: address ? 'ready' : (state as DepositAddress['state']),
        }
      : null,
  }
}
