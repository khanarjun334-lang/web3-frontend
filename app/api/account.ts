import type { AccountBalance } from '@/types/account'
import { MOCK_LATENCY_MS } from '@/utils/constants'
import { getMockBalances } from '@/mock/account'
import { withLatency } from './trading'

/**
 * ============================================================
 * 账户 API 门面层
 * 当前全部返回 Mock 数据并模拟网络延迟。
 * 接入真实后端时仅替换本文件实现，保持函数签名不变。
 * ============================================================
 */

/** GET /api/v1/account/balances */
export function getAccountBalances(): Promise<AccountBalance[]> {
  return withLatency(getMockBalances(), MOCK_LATENCY_MS)
}