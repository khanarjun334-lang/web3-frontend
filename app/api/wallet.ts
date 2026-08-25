import type {
  AccountTransaction,
  Beneficiary,
  Deposit,
  DepositAddress,
  Paginated,
  PaginationQuery,
  Withdraw,
} from '@/types/wallet'
import { apiDelete, apiGet, apiPatch, apiPost } from './http'
import {
  toBeneficiary,
  toDeposit,
  toDepositAddress,
  toPaginated,
  toTransaction,
  toWithdraw,
  type BackendBeneficiary,
  type BackendDeposit,
  type BackendDepositAddress,
  type BackendTransaction,
  type BackendWithdraw,
} from './adapters'

/**
 * ============================================================
 * 钱包/充提 API 门面层
 * 端点契约见 doc/frontend-api.md：
 *   GET    /api/exchange/account/deposit_address/:currency
 *   GET    /api/exchange/account/deposits
 *   GET    /api/exchange/account/withdraws
 *   POST   /api/exchange/account/withdraws
 *   GET    /api/exchange/account/transactions
 *   GET    /api/exchange/account/beneficiaries
 *   POST   /api/exchange/account/beneficiaries
 *   DELETE /api/exchange/account/beneficiaries/:id
 *   PATCH  /api/exchange/account/beneficiaries/:id/activate
 *   POST/PATCH /api/exchange/account/beneficiaries/:id/resend_pin
 *
 * 后端返回 Peatio 风格：snake_case、时间秒级、金额多为字符串。
 * ============================================================ */

function lowerCurrency(currency: string): string {
  return currency.toLowerCase()
}

/** GET /api/exchange/account/deposit_address/:currency */
export async function getDepositAddress(currency: string): Promise<DepositAddress> {
  const raw = await apiGet<BackendDepositAddress>(
    `/api/exchange/account/deposit_address/${encodeURIComponent(lowerCurrency(currency))}`,
  )
  return toDepositAddress(raw)
}

/** GET /api/exchange/account/deposits?currency=&page=&limit= */
export async function getDeposits(
  query: PaginationQuery & { currency?: string } = {},
): Promise<Paginated<Deposit>> {
  const raw = await apiGet<unknown>('/api/exchange/account/deposits', {
    ...(query.currency ? { currency: lowerCurrency(query.currency) } : {}),
    page: query.page ?? 1,
    limit: query.limit ?? 20,
  })
  return toPaginated<Deposit>(raw, (item) => toDeposit(item as BackendDeposit))
}

/** GET /api/exchange/account/withdraws?currency=&page=&limit= */
export async function getWithdraws(
  query: PaginationQuery & { currency?: string } = {},
): Promise<Paginated<Withdraw>> {
  const raw = await apiGet<unknown>('/api/exchange/account/withdraws', {
    ...(query.currency ? { currency: lowerCurrency(query.currency) } : {}),
    page: query.page ?? 1,
    limit: query.limit ?? 20,
  })
  return toPaginated<Withdraw>(raw, (item) => toWithdraw(item as BackendWithdraw))
}

export interface CreateWithdrawPayload {
  beneficiaryId: string
  currency: string
  amount: number | string
  /** 敏感操作可能需要 OTP */
  otp?: string
}

/** POST /api/exchange/account/withdraws */
export async function createWithdraw(payload: CreateWithdrawPayload): Promise<Withdraw> {
  const raw = await apiPost<BackendWithdraw>('/api/exchange/account/withdraws', {
    beneficiary_id: payload.beneficiaryId,
    currency: lowerCurrency(payload.currency),
    amount: String(payload.amount),
    ...(payload.otp ? { otp: payload.otp } : {}),
  })
  return toWithdraw(raw)
}

/** GET /api/exchange/account/transactions?currency=&page=&limit= */
export async function getTransactions(
  query: PaginationQuery & { currency?: string } = {},
): Promise<Paginated<AccountTransaction>> {
  const raw = await apiGet<unknown>('/api/exchange/account/transactions', {
    ...(query.currency ? { currency: lowerCurrency(query.currency) } : {}),
    page: query.page ?? 1,
    limit: query.limit ?? 20,
  })
  return toPaginated<AccountTransaction>(raw, (item) => toTransaction(item as BackendTransaction))
}

/** GET /api/exchange/account/beneficiaries?currency= */
export async function getBeneficiaries(currency?: string): Promise<Beneficiary[]> {
  const raw = await apiGet<unknown[]>('/api/exchange/account/beneficiaries', {
    ...(currency ? { currency: lowerCurrency(currency) } : {}),
  })
  const list = Array.isArray(raw) ? raw : []
  return list
    .filter((item): item is BackendBeneficiary => item != null && typeof item === 'object')
    .map(toBeneficiary)
}

export interface CreateBeneficiaryPayload {
  currency: string
  name: string
  /** 完整地址/账号 */
  address: string
  /** 部分后端实现需要额外的 description / memo */
  description?: string
}

/** POST /api/exchange/account/beneficiaries */
export async function createBeneficiary(payload: CreateBeneficiaryPayload): Promise<Beneficiary> {
  const raw = await apiPost<BackendBeneficiary>('/api/exchange/account/beneficiaries', {
    currency: lowerCurrency(payload.currency),
    name: payload.name,
    data: payload.address,
    ...(payload.description ? { description: payload.description } : {}),
  })
  return toBeneficiary(raw)
}

/** DELETE /api/exchange/account/beneficiaries/:id */
export async function deleteBeneficiary(id: string): Promise<void> {
  await apiDelete(`/api/exchange/account/beneficiaries/${encodeURIComponent(id)}`)
}

/** PATCH /api/exchange/account/beneficiaries/:id/activate */
export async function activateBeneficiary(id: string, pin: string): Promise<Beneficiary> {
  const raw = await apiPatch<BackendBeneficiary>(
    `/api/exchange/account/beneficiaries/${encodeURIComponent(id)}/activate`,
    { pin },
  )
  return toBeneficiary(raw)
}

/** POST/PATCH /api/exchange/account/beneficiaries/:id/resend_pin */
export async function resendBeneficiaryPin(id: string): Promise<void> {
  await apiPost(`/api/exchange/account/beneficiaries/${encodeURIComponent(id)}/resend_pin`)
}
