/**
 * Launchpad（Solana 发币 + 联合曲线）API 门面层
 * 契约：doc/frontend-api.md「Solana 个人发币与 Listing」「联合曲线行情与交易」
 */
import type {
  IssuancePolicy, TokenMetadataUpload, FeePayment, TokenIssuance,
  PendingTransaction, IssuanceChallenge, CurveMarket, CurveMarketDetail,
  CurveTicker, CurveTrade, CurveQuote, CurveOrder, CurveOrderPage,
  WalletBinding, MarketCatalog,
} from '@/types/launchpad'
import { apiGet, apiPost } from './http'

const BASE = '/api/exchange/account/token-issuances'
const CURVE_PUB = '/api/exchange/public/curve'
const CURVE = '/api/exchange/account/curve-trades'

/* ================= 发币策略与 Metadata ================= */

export function getIssuancePolicy(): Promise<IssuancePolicy> {
  return apiGet(`${BASE}/policy`)
}

export function uploadTokenMetadata(form: FormData): Promise<TokenMetadataUpload> {
  return apiPost(`${BASE}/metadata`, form)
}

/* ================= 服务费 ================= */

export function chargeServiceFee(currency: string, idempotencyKey: string): Promise<FeePayment> {
  return apiPost(`${BASE}/fee-payments/charge`, {
    currency,
    idempotency_key: idempotencyKey,
  })
}

export function getFeePayment(id: string): Promise<FeePayment> {
  return apiGet(`${BASE}/fee-payments/${encodeURIComponent(id)}`)
}

/* ================= 发币申请与签名状态机 ================= */

export function createIssuanceChallenge(payload: Record<string, unknown>): Promise<IssuanceChallenge> {
  return apiPost(`${BASE}/challenge`, payload)
}

export function createTokenIssuance(payload: Record<string, unknown>): Promise<TokenIssuance> {
  return apiPost(BASE, payload)
}

export function listTokenIssuances(): Promise<TokenIssuance[]> {
  return apiGet(BASE)
}

export function getTokenIssuance(id: string): Promise<TokenIssuance> {
  return apiGet(`${BASE}/${encodeURIComponent(id)}`)
}

export function getPendingTransaction(id: string, refresh = false): Promise<PendingTransaction> {
  return apiGet(`${BASE}/${encodeURIComponent(id)}/pending-transaction`, refresh ? { refresh: 'true' } : undefined)
}

export function submitSignedTransaction(
  id: string,
  payload: {
    step_name: string
    idempotency_key: string
    parameter_digest: string
    prepared_transaction_message_sha256: string
    signed_transaction: string
  },
): Promise<unknown> {
  return apiPost(`${BASE}/${encodeURIComponent(id)}/submit-signed-transaction`, payload)
}

/* ================= 市场目录（官方/社区/曲线三分） ================= */

export function getMarketCatalog(): Promise<MarketCatalog> {
  return apiGet('/api/exchange/public/market-catalog')
}

/* ================= 联合曲线公开行情 ================= */

export interface CurveKlineParams {
  period?: number
  time_from?: number
  time_to?: number
}

export function getCurveMarkets(): Promise<CurveMarket[]> {
  return apiGet(`${CURVE_PUB}/markets`)
}

export function getCurveMarketDetail(marketId: string, params?: CurveKlineParams & { trades_limit?: number }): Promise<CurveMarketDetail> {
  return apiGet(`${CURVE_PUB}/markets/${encodeURIComponent(marketId)}`, params as Record<string, string | number>)
}

export function getCurveTickers(marketId: string): Promise<CurveTicker> {
  return apiGet(`${CURVE_PUB}/markets/${encodeURIComponent(marketId)}/tickers`)
}

export function getCurveKline(marketId: string, params: CurveKlineParams): Promise<[number, string, string, string, string, string][]> {
  return apiGet(`${CURVE_PUB}/markets/${encodeURIComponent(marketId)}/k-line`, params as Record<string, string | number>)
}

export function getCurveTrades(marketId: string, limit = 50): Promise<CurveTrade[]> {
  return apiGet(`${CURVE_PUB}/markets/${encodeURIComponent(marketId)}/trades`, { limit })
}

/* ================= 联合曲线交易 ================= */

/** 首次调用获取 challenge；二次调用携带 challenge+signature 完成绑定 */
export function walletChallenge(payload: { wallet: string; challenge?: string; signature?: string }): Promise<{ challenge?: string; expires_at?: string } & Partial<WalletBinding>> {
  return apiPost(`${CURVE}/wallet-challenge`, payload)
}

export function getCurveQuote(
  marketId: string,
  side: 'buy' | 'sell',
  amountRaw: string,
  slippageBps = 200,
): Promise<CurveQuote> {
  return apiGet(`/api/exchange/account/curve-markets/${encodeURIComponent(marketId)}/quote`, {
    side,
    amount_raw: amountRaw,
    slippage_bps: slippageBps,
  })
}

export function createCurveOrder(payload: {
  market_id: string
  side: 'buy' | 'sell'
  amount_raw: string
  slippage_bps: number
  user_wallet: string
  idempotency_key: string
  limit_raw?: string
}): Promise<CurveOrder> {
  return apiPost(CURVE, payload)
}

export function submitCurveSignedTransaction(uuid: string, signedTransaction: string): Promise<CurveOrder> {
  return apiPost(`${CURVE}/${encodeURIComponent(uuid)}/submit-signed-transaction`, {
    signed_transaction: signedTransaction,
  })
}

export function getCurveOrder(uuid: string): Promise<CurveOrder> {
  return apiGet(`${CURVE}/${encodeURIComponent(uuid)}`)
}

export function getCurveOrders(page = 1, perPage = 20): Promise<CurveOrderPage> {
  return apiGet(CURVE, { page, per_page: perPage })
}
