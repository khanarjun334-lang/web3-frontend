/**
 * Solana 发币 / 联合曲线（Launchpad）领域类型
 * 契约：doc/frontend-api.md「Solana 个人发币与 Listing」及「联合曲线行情与交易」
 * 所有 *_raw 金额均为字符串形式的链上最小单位整数（SOL=lamports、token=10^decimals）
 */

/** 发币付款四模式（payment_profile） */
export type PaymentProfile =
  | 'sponsored_platform'
  | 'service_fee_platform'
  | 'service_fee_plus_external_initial_buy'
  | 'external_wallet'

export type FeeMode = 'sponsored' | 'service_fee'
export type ChainFeePayer = 'platform' | 'issuer'
export type LaunchProfile = 'standard' | 'curve'

/** GET /token-issuances/policy 响应 */
export interface IssuancePolicy {
  metadata_enabled: boolean
  platform_sponsorship_enabled: boolean
  user_paid_metadata_enabled: boolean
  service_fee_metadata_enabled: boolean
  default_fee_mode: FeeMode
  allowed_fee_modes: FeeMode[]
  service_fee_required: boolean
  service_fee_amount: string
  service_fee_currency: string
  service_fee_options: Record<string, string>
  service_fee_currencies: string[]
  platform_subsidy_limit: number
  platform_subsidy_used: number
  platform_sponsorship_quota_available: boolean
  payment_profiles: PaymentProfile[]
  default_launch_profile: LaunchProfile
  allowed_launch_profiles: LaunchProfile[]
  standard_launch_deprecated: boolean
}

/** POST /token-issuances/metadata 响应 */
export interface TokenMetadataUpload {
  metadata_id: string
  metadata_uri: string
  metadata_sha256: string
  image_uri: string
  image_sha256: string
  reused: boolean
}

/** POST /token-issuances/fee-payments/charge 响应 */
export interface FeePayment {
  id: string
  payment_id: string
  currency: string
  amount: string
  service_fee_amount: string
  service_fee_currency: string
  state: string
}

/** 发币申请（列表/详情条目） */
export interface TokenIssuance {
  id: string
  token_id: string
  name: string
  symbol: string
  decimals: number
  network: string
  state: string
  launch_profile: LaunchProfile
  initial_buy_quote_raw: string
  issuer_allocation: string
  issuer_wallet?: string
  metadata_uri?: string
  created_at?: string
}

/** GET /token-issuances/:id/pending-transaction 响应 */
export interface PendingTransaction {
  issuance_id: string
  step_name: string
  idempotency_key: string
  parameter_digest: string
  chain_fee_payer: ChainFeePayer
  issuer_wallet: string
  partially_signed_transaction?: string
  transaction: string
  recent_blockhash: string
  prepared_transaction_message_sha256: string
  user_signature_status: string
  created_at: string
}

/** POST /token-issuances/challenge 响应（服务端解析后的最终费用字段） */
export interface IssuanceChallenge {
  challenge: string
  expires_at: string
  user_id: string
  fee_mode: FeeMode
  service_fee_amount?: string
  service_fee_currency?: string
  chain_fee_payer: ChainFeePayer
  launch_profile: LaunchProfile
  initial_buy_quote_raw: string
  payment_profile: PaymentProfile
  initial_buy_funding_payer: 'none' | 'issuer'
  service_fee_payer: 'balance' | 'external'
  user_signature_required: boolean
}

/* ---------- 联合曲线 ---------- */

export interface CurveMarket {
  market_id: string
  orderbook_market_id: string | null
  token_id: string
  name?: string
  symbol?: string
  state: string
  stale: boolean
  tradable: boolean
  price_raw: string
  price_scale: number
  graduation_progress: string
  quote_reserve_raw: string
  graduation_quote_reserve_raw: string
  token_reserve_raw: string
  volume_24h_quote_raw: string
  volume_24h_token_raw: string
  observed_slot: number
  observed_at: string
}

export interface CurveTicker {
  at: number
  last: string
  open: string
  high: string
  low: string
  volume: string
  volume_quote: string
  market_id: string
  price_scale: number
}

export interface CurveTrade {
  t: number
  side: 'buy' | 'sell'
  price_raw: string
  price_scale: number
  quote_amount_raw: string
  token_amount_raw: string
  signature: string
  slot: number
}

export interface DataFreshness {
  stale: boolean
  tradable: boolean
  observed_slot: number
  observed_at: string
  state: string
}

/** GET /curve/markets/:id 详情聚合快照 */
export interface CurveMarketDetail {
  market: CurveMarket
  ticker: CurveTicker
  k_line: [number, string, string, string, string, string][]
  trades: CurveTrade[]
  data_freshness: DataFreshness
  orderbook_market_id?: string | null
}

/** GET /market-catalog 响应 */
export interface MarketCatalog {
  official_market_ids: string[]
  community_market_ids: string[]
}

/** 报价响应 */
export interface CurveQuote {
  estimated: boolean
  side: 'buy' | 'sell'
  amount_raw: string
  expected_out_raw: string
  limit_raw: string
  price_raw: string
  price_scale: number
  spot_price_raw: string
  price_impact_bps: number
  fee_bps: number
  creator_fee_share_bps: number
  quote_expires_in: number
  observed_slot: number
  tradable: boolean
}

/** 曲线订单（创建响应/详情/历史条目） */
export interface CurveOrder {
  uuid: string
  market_id: string
  side: 'buy' | 'sell'
  amount_raw: string
  slippage_bps: number
  state: 'created' | 'tx_prepared' | 'signature_pending' | 'submitting' | 'submitted' | 'unknown' | 'finalized' | 'failed' | 'manual_review'
  terminal: boolean
  deadline: number | null
  submitted_at: string | null
  last_observed_at: string | null
  attempts: number
  estimate?: CurveQuote & Record<string, unknown>
  executed?: {
    quote_amount_raw: string
    token_amount_raw: string
    signature: string
    finalized_slot: number
  }
  transaction?: { transaction: string; recent_blockhash: string }
}

export interface CurveOrderPage {
  orders: CurveOrder[]
  page: number
  per_page: number
  has_more: boolean
}

/** 钱包绑定验证响应 */
export interface WalletBinding {
  verified: boolean
  wallet: string
  member_id: string
  verified_at: string
}
