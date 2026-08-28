import type { FuturesPosition, FuturesOrderPayload } from '@/types/futures'

/**
 * ============================================================
 * 合约 API 契约占位层
 * 后端合约接口（仓位/下单/杠杆/资金费率）尚未实现：
 * - 公开行情（tickers/klines/盘口/成交）复用 api/trading 真实接口，
 *   由 stores/futures 驱动，不在本文件
 * - 私有接口在此定义契约并给出安全占位实现（空态/显式错误），
 *   组件已按完整契约渲染，后端就绪后仅需替换实现
 * ============================================================
 */

/** GET 仓位列表（占位：后端未实现，返回空态） */
export async function getFuturesPositions(): Promise<FuturesPosition[]> {
  // TODO(backend): 接入 GET /api/futures/positions（契约见 types/futures.ts）
  return []
}

/** 提交合约订单（占位：显式抛出未实现，由调用方 toast 引导） */
export async function submitFuturesOrder(_payload: FuturesOrderPayload): Promise<never> {
  // TODO(backend): 接入 POST /api/futures/orders
  throw new Error('futures.not_implemented')
}

/** 平仓（占位） */
export async function closeFuturesPosition(_positionId: string): Promise<never> {
  // TODO(backend): 接入 POST /api/futures/positions/:id/close
  throw new Error('futures.not_implemented')
}

/**
 * 资金费率（占位）。
 * 结算节拍本身是真实的世界时间（每 8 小时：00/08/16 UTC），
 * 倒计时组件可据此真实走秒；费率数值待后端接入前为 null。
 */
export const FUNDING_INTERVAL_MS = 8 * 60 * 60 * 1000

export function getNextFundingTime(now = Date.now()): number {
  const utcHour = Math.floor(now / FUNDING_INTERVAL_MS)
  return (utcHour + 1) * FUNDING_INTERVAL_MS
}
