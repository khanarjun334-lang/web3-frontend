import type { AccountBalance } from '@/types/account'

export const MOCK_BALANCES: AccountBalance[] = [
  { asset: 'BTC', available: 0.452, frozen: 0.02, total: 0.472 },
  { asset: 'ETH', available: 15.42, frozen: 2.5, total: 17.92 },
  { asset: 'USDT', available: 12580.5, frozen: 320.4, total: 12900.9 },
]

export function getMockBalances(): AccountBalance[] {
  return MOCK_BALANCES.map((b) => ({ ...b }))
}
