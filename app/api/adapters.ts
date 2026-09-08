import type { AccountBalance, User, UserState } from '@/types/account'
import type { CurrencyInfo, Kline, KlineInterval, Market, MarketTicker, OrderBookItem } from '@/types/market'
import type { Order, OrderSide, OrderStatus, OrderType } from '@/types/order'
import type { Trade } from '@/types/trading'
import type { AccountTransaction, Beneficiary, Deposit, DepositAddress, Withdraw } from '@/types/wallet'

/**
 * ============================================================
 * 后端响应 → 前端领域类型 映射层
 *
 * 后端为交易所网关（Peatio 风格）：snake_case 字段、市场标识小写
 * （如 ethusdt）、时间戳秒级、价格数量多为字符串。
 * 文档未给出逐字段 schema，此处按公开行情接口的通用返回结构做容错映射：
 * 数值字段同时兼容 string | number，缺失时回退 0 / 空值。
 * ============================================================
 */

type Json = Record<string, unknown>

function num(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.replace(/%/g, '').trim())
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : value == null ? fallback : String(value)
}

function toSeconds(value: unknown): number {
  if (typeof value === 'number') return value > 1e12 ? Math.floor(value / 1000) : Math.floor(value)
  if (typeof value === 'string') {
    const trimmed = value.trim()
    const asNumber = Number(trimmed)
    if (Number.isFinite(asNumber) && trimmed !== '') {
      return asNumber > 1e12 ? Math.floor(asNumber / 1000) : Math.floor(asNumber)
    }
    const ts = Date.parse(trimmed)
    return Number.isFinite(ts) ? Math.floor(ts / 1000) : 0
  }
  return 0
}

/** 'BTCUSDT' → 'btcusdt'：币种与市场标识一律小写传给后端 */
export function toMarketId(symbol: string): string {
  return symbol.toLowerCase()
}

export interface BackendTickerResponse {
  at?: unknown
  ticker?: Json
}

/**
 * 单市场 tickers 端点实测返回按市场 id 为键的映射（{ "btcusdt": {...} }），
 * 全量端点则直接是 ticker 字段对象或 { ticker: {...} }；此处统一解包出 ticker 层。
 */
export function unwrapTickerPayload(raw: unknown): BackendTickerResponse {
  if (raw == null || typeof raw !== 'object') return {}
  const record = raw as Record<string, unknown>
  if ('ticker' in record || 'last' in record) return record as BackendTickerResponse
  const entry = Object.values(record).find(
    (value) => value != null && typeof value === 'object' && 'last' in (value as Json),
  )
  return (entry ?? {}) as BackendTickerResponse
}

export function toMarketTicker(raw: BackendTickerResponse, symbol: string): MarketTicker {
  const t = (raw.ticker ?? raw) as Json
  const last = num(t.last)
  const open = num(t.open)
  const percentRaw = t.price_change_percent
  let percent: number | null = null
  if (percentRaw != null) {
    const parsed = num(percentRaw)
    if (Number.isFinite(parsed) && (typeof percentRaw === 'number' || typeof percentRaw === 'string')) {
      // 非零或零值均视为有效（避免 open 计算覆盖后端真实涨跌幅）
      percent = parsed
      // 若解析失败且为 0 但原始字符串非 "0"，回退计算
      if (parsed === 0 && String(percentRaw).trim() !== '0' && String(percentRaw).trim() !== '0%' && String(percentRaw).trim() !== '0.0') {
        percent = null
      }
    }
  }
  if (percent == null) {
    percent = open !== 0 ? ((last - open) / open) * 100 : 0
  }
  const volume = num(t.volume)
  const avgPrice = num(t.avg_price) || last
  return {
    symbol,
    lastPrice: last,
    priceChange24h: round6(last - open),
    priceChangePercent24h: percent,
    high24h: num(t.high),
    low24h: num(t.low),
    volume24h: volume,
    quoteVolume24h: num(t.quote_volume) || round6(volume * avgPrice),
    timestamp: toSeconds(raw.at ?? t.at ?? Date.now()),
  }
}

function round6(value: number): number {
  return Math.round(value * 1e6) / 1e6
}

/** K 线周期 → 后端 period 参数（分钟） */
export const INTERVAL_TO_PERIOD: Record<KlineInterval, number> = {
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '1H': 60,
  '4H': 240,
  '1D': 1440,
}

/** k-line 返回 [[time, open, high, low, close, volume], ...]，time 为秒级或毫秒级；按 time 升序（图表库要求） */
export function toKlines(rows: unknown): Kline[] {
  if (!Array.isArray(rows)) return []
  return rows
    .filter((row): row is unknown[] => Array.isArray(row) && row.length >= 6)
    .map((row) => ({
      time: toSeconds(row[0]),
      open: num(row[1]),
      high: num(row[2]),
      low: num(row[3]),
      close: num(row[4]),
      volume: num(row[5]),
    }))
    .sort((a, b) => a.time - b.time)
}

export interface BackendOrderBookResponse {
  asks?: unknown
  bids?: unknown
  timestamp?: unknown
}

/**
 * 单侧盘口条目兼容两种形态：
 * - [price, amount] 数值对
 * - 订单对象 { price, remaining_volume }（当前后端实测返回此结构）
 */
function toBookEntry(item: unknown): OrderBookItem | null {
  if (Array.isArray(item) && item.length >= 2) {
    return { price: num(item[0]), amount: num(item[1]), total: 0 }
  }
  if (item != null && typeof item === 'object') {
    const row = item as Record<string, unknown>
    return {
      price: num(row.price),
      amount: num(row.remaining_volume ?? row.origin_volume ?? row.volume ?? row.amount),
      total: 0,
    }
  }
  return null
}

/** 单侧盘口：排序（契约 asks 升序 / bids 降序）后逐档累加累计值，剔除空档 */
function toBookSide(raw: unknown, direction: 'asc' | 'desc'): OrderBookItem[] {
  if (!Array.isArray(raw)) return []
  const items = raw
    .map(toBookEntry)
    .filter((item): item is OrderBookItem => item !== null && item.price > 0 && item.amount > 0)
    .sort((a, b) => (direction === 'asc' ? a.price - b.price : b.price - a.price))
  // 同价位合并：同一价格的多条分片相加，避免两行同价各自累计
  const merged: OrderBookItem[] = []
  for (const item of items) {
    const last = merged[merged.length - 1]
    if (last && last.price === item.price) {
      last.amount = round6(last.amount + item.amount)
    } else {
      merged.push({ ...item })
    }
  }
  let total = 0
  for (const item of merged) {
    total = round6(total + item.amount)
    item.total = total
  }
  return merged
}

/**
 * order-book 返回 { asks: [[price, amount]...], bids: [...] }，
 * 契约约定 asks 按价格升序、bids 按降序，这里统一排序兜底后再累计。
 */
export function toOrderBook(
  raw: BackendOrderBookResponse,
  symbol: string,
): { symbol: string; asks: OrderBookItem[]; bids: OrderBookItem[]; timestamp: number } {
  return {
    symbol,
    asks: toBookSide(raw.asks, 'asc'),
    bids: toBookSide(raw.bids, 'desc'),
    timestamp: toSeconds(raw.timestamp ?? Date.now()),
  }
}

export interface BackendTrade {
  id?: unknown
  price?: unknown
  amount?: unknown
  total?: unknown
  market?: unknown
  created_at?: unknown
  taker_type?: unknown
  side?: unknown
  fee?: unknown
  fee_currency?: unknown
}

export function toPublicTrade(raw: BackendTrade, fallbackSymbol: string): Trade {
  return {
    id: str(raw.id ?? ''),
    price: num(raw.price),
    amount: num(raw.amount),
    side: str(raw.taker_type ?? raw.side, 'buy') as Trade['side'],
    time: toSeconds(raw.created_at),
    market: normalizeMarket(str(raw.market, fallbackSymbol)),
  }
}

function normalizeMarket(id: string): Market {
  return id.endsWith('_perp') || id.includes('swap') ? 'futures' : 'spot'
}

const ORDER_STATE_MAP: Record<string, OrderStatus> = {
  wait: 'open',
  pending: 'open',
  done: 'filled',
  filled: 'filled',
  cancel: 'cancelled',
  cancelled: 'cancelled',
  rejected: 'cancelled',
}

function mapOrderState(state: unknown): OrderStatus {
  return ORDER_STATE_MAP[str(state, 'wait')] ?? 'open'
}

function mapOrderSide(side: unknown): OrderSide {
  return str(side, 'buy') === 'sell' ? 'sell' : 'buy'
}

function mapOrderType(type: unknown): OrderType {
  return str(type, 'limit') === 'market' ? 'market' : 'limit'
}

export interface BackendOrder {
  id?: unknown
  uuid?: unknown
  market?: unknown
  side?: unknown
  ord_type?: unknown
  type?: unknown
  price?: unknown
  avg_price?: unknown
  origin_volume?: unknown
  executed_volume?: unknown
  state?: unknown
  created_at?: unknown
}

export function toOrder(raw: BackendOrder, fallbackSymbol: string): Order {
  const executed = num(raw.executed_volume)
  const origin = num(raw.origin_volume)
  return {
    id: str(raw.id ?? raw.uuid ?? ''),
    symbol: str(raw.market, fallbackSymbol).toUpperCase(),
    side: mapOrderSide(raw.side),
    type: mapOrderType(raw.ord_type ?? raw.type),
    price: num(raw.avg_price) || num(raw.price),
    amount: origin,
    filled: executed,
    status: mapOrderState(raw.state),
    createdAt: toSeconds(raw.created_at),
    market: normalizeMarket(str(raw.market, fallbackSymbol)),
  }
}

export interface BackendBalance {
  currency?: unknown
  balance?: unknown
  locked?: unknown
}

export function toBalances(list: unknown): AccountBalance[] {
  if (!Array.isArray(list)) return []
  return list
    .filter((item): item is BackendBalance => item != null && typeof item === 'object')
    .map((item) => {
      const available = num(item.balance)
      const frozen = num(item.locked)
      return {
        asset: str(item.currency).toUpperCase(),
        available,
        frozen,
        total: round6(available + frozen),
      }
    })
}

export interface BackendUser {
  uid?: unknown
  id?: unknown
  email?: unknown
  username?: unknown
  nickname?: unknown
  created_at?: unknown
  state?: unknown
  level?: unknown
}

export function toUser(raw: BackendUser): User {
  const email = str(raw.email)
  const state = str(raw.state)
  const levelValue = raw.level
  return {
    id: str(raw.uid ?? raw.id ?? ''),
    username: str(raw.username) || (email.split('@')[0] ?? email),
    nickname: str(raw.nickname) || email,
    email: email || undefined,
    state: (state === 'pending' ? 'pending' : state === 'active' ? 'active' : undefined) as UserState | undefined,
    level: typeof levelValue === 'number' ? levelValue : typeof levelValue === 'string' && levelValue !== '' ? Number.parseInt(levelValue, 10) || undefined : undefined,
    createdAt: toSeconds(raw.created_at),
  }
}

export interface MarketSummary {
  /** 大写交易对标识，如 BTCUSDT */
  symbol: string
  name: string
  base: string
  quote: string
}

export interface BackendMarket {
  id?: unknown
  name?: unknown
  base_unit?: unknown
  quote_unit?: unknown
}

/** markets 列表：id 小写（btcusdt）→ 前端大写 symbol + BTC/USDT 展示名 */
export function toMarketSummaries(rows: unknown): MarketSummary[] {
  if (!Array.isArray(rows)) return []
  return rows
    .filter((item): item is BackendMarket => item != null && typeof item === 'object')
    .map((item) => {
      const id = str(item.id)
      let base = str(item.base_unit)
      let quote = str(item.quote_unit)
      if (!base || !quote) {
        // 无 base/quote 字段时从 id 拆分（约定以计价币结尾，取末 4 位 usdt/usdc/btc/eth）
        const upper = id.toUpperCase()
        const knownQuotes = ['USDT', 'USDC', 'BUSD', 'TUSD', 'BTC', 'ETH']
        quote = knownQuotes.find((q) => upper.endsWith(q)) ?? upper.slice(-4)
        base = upper.slice(0, upper.length - quote.length) || upper
      }
      return {
        symbol: id.toUpperCase(),
        name: `${base} / ${quote}`,
        base,
        quote,
      }
    })
    .filter((m) => m.symbol !== '')
}

export interface BackendCurrency {
  id?: unknown
  name?: unknown
  type?: unknown
  deposit_enabled?: unknown
  withdrawal_enabled?: unknown
  min_deposit_amount?: unknown
  withdraw_fee?: unknown
  min_withdraw_amount?: unknown
  precision?: unknown
}

/** currencies 列表：充提开关与精度元数据 */
export function toCurrencies(rows: unknown): CurrencyInfo[] {
  if (!Array.isArray(rows)) return []
  return rows
    .filter((item): item is BackendCurrency => item != null && typeof item === 'object')
    .map((item): CurrencyInfo => ({
      id: str(item.id).toLowerCase(),
      name: str(item.name, str(item.id)),
      type: str(item.type) === 'fiat' ? 'fiat' : 'coin',
      depositEnabled: Boolean(item.deposit_enabled),
      withdrawalEnabled: Boolean(item.withdrawal_enabled),
      minDeposit: num(item.min_deposit_amount),
      withdrawFee: num(item.withdraw_fee),
      minWithdraw: num(item.min_withdraw_amount),
      precision: typeof item.precision === 'number' ? item.precision : num(item.precision),
    }))
    .filter((c) => c.id !== '')
}

/** 全量 tickers 兼容三种返回结构：按市场 id 为键的映射、数组、或 { list: [...] } 数组 */export function toTickerMap(raw: unknown): Map<string, MarketTicker> {
  const result = new Map<string, MarketTicker>()
  if (raw == null || typeof raw !== 'object') return result
  const record = raw as Record<string, unknown>
  // { list: [...] } 形态：直接遍历数组（后端分页/包装结构）
  const source: unknown = Array.isArray(record.list) ? record.list : raw
  const entries = Array.isArray(source)
    ? (source as Json[]).map((row) => [str((row as Json).id), row] as const)
    : Object.entries(source as Record<string, unknown>)
  for (const [key, value] of entries) {
    if (value == null || typeof value !== 'object') continue
    const marketId = key.toLowerCase()
    if (marketId === '' || marketId === 'list') continue
    const symbol = marketId.toUpperCase()
    result.set(symbol, toMarketTicker(value as BackendTickerResponse, symbol))
  }
  return result
}

/* ============================================================
 * 钱包/充提适配器
 * 后端为 Peatio 风格：snake_case、时间戳秒级、金额字符串/数字混用。
 * ============================================================ */

export interface BackendDepositAddress {
  currencies?: unknown
  address?: unknown
  state?: unknown
}

export function toDepositAddress(raw: BackendDepositAddress): DepositAddress {
  const address = typeof raw.address === 'string' ? raw.address : null
  // 地址已就绪即 ready；其余状态（pending/generating 等）统一按 pending 处理，由调用方轮询
  return {
    currencies: Array.isArray(raw.currencies)
      ? raw.currencies.filter((c): c is string => typeof c === 'string')
      : [],
    address,
    state: address ? 'ready' : 'pending',
  }
}

export interface BackendDeposit {
  id?: unknown
  txid?: unknown
  currency?: unknown
  amount?: unknown
  confirmations?: unknown
  state?: unknown
  created_at?: unknown
  completed_at?: unknown
}

const DEPOSIT_STATE_MAP: Record<string, Deposit['state']> = {
  submitted: 'submitted',
  accepted: 'accepted',
  collected: 'collected',
  skipped: 'skipped',
  canceled: 'canceled',
  cancelled: 'canceled',
}

export function toDeposit(raw: BackendDeposit): Deposit {
  return {
    id: str(raw.id),
    currency: str(raw.currency).toUpperCase(),
    amount: num(raw.amount),
    txid: str(raw.txid),
    confirmations: typeof raw.confirmations === 'number' ? raw.confirmations : 0,
    state: DEPOSIT_STATE_MAP[str(raw.state)] ?? 'submitted',
    createdAt: toSeconds(raw.created_at),
    completedAt: toSeconds(raw.completed_at) || undefined,
  }
}

export interface BackendWithdraw {
  id?: unknown
  txid?: unknown
  rid?: unknown
  currency?: unknown
  amount?: unknown
  state?: unknown
  created_at?: unknown
  completed_at?: unknown
}

const WITHDRAW_STATE_MAP: Record<string, Withdraw['state']> = {
  prepared: 'prepared',
  submitted: 'submitted',
  accepted: 'accepted',
  suspected: 'suspected',
  rejected: 'rejected',
  processing: 'processing',
  succeed: 'succeed',
  canceled: 'canceled',
  cancelled: 'canceled',
  failed: 'failed',
}

export function toWithdraw(raw: BackendWithdraw): Withdraw {
  return {
    id: str(raw.id),
    currency: str(raw.currency).toUpperCase(),
    amount: num(raw.amount),
    address: str(raw.rid ?? raw.txid),
    state: WITHDRAW_STATE_MAP[str(raw.state)] ?? 'submitted',
    createdAt: toSeconds(raw.created_at),
    completedAt: toSeconds(raw.completed_at) || undefined,
  }
}

export interface BackendBeneficiary {
  id?: unknown
  currency?: unknown
  name?: unknown
  data?: unknown
  address?: unknown
  state?: unknown
  pin_sent?: unknown
}

const BENEFICIARY_STATE_MAP: Record<string, Beneficiary['state']> = {
  pending: 'pending',
  active: 'active',
}

export function toBeneficiary(raw: BackendBeneficiary): Beneficiary {
  const address = str(raw.data ?? raw.address)
  return {
    id: str(raw.id),
    currency: str(raw.currency).toUpperCase(),
    name: str(raw.name),
    address,
    maskedAddress: address.length > 12 ? `${address.slice(0, 6)}...${address.slice(-4)}` : address,
    state: BENEFICIARY_STATE_MAP[str(raw.state)] ?? 'pending',
    pinSent: Boolean(raw.pin_sent),
  }
}

export interface BackendTransaction {
  id?: unknown
  currency?: unknown
  amount?: unknown
  balance?: unknown
  kind?: unknown
  created_at?: unknown
}

const TRANSACTION_KIND_MAP: Record<string, AccountTransaction['kind']> = {
  deposit: 'deposit',
  withdraw: 'withdraw',
  trade: 'trade',
  fee: 'fee',
  refund: 'refund',
}

export function toTransaction(raw: BackendTransaction): AccountTransaction {
  return {
    id: str(raw.id),
    currency: str(raw.currency).toUpperCase(),
    amount: num(raw.amount),
    kind: TRANSACTION_KIND_MAP[str(raw.kind)] ?? 'other',
    createdAt: toSeconds(raw.created_at),
  }
}

/** 把后端分页列表或 { list: [...] } 包装解析为统一分页结构 */
export function toPaginated<T>(
  raw: unknown,
  mapItem: (item: Json) => T,
): { list: T[]; page: number; total: number; totalPages: number } {
  const empty = { list: [] as T[], page: 1, total: 0, totalPages: 0 }
  if (raw == null || typeof raw !== 'object') return empty
  const record = raw as Record<string, unknown>
  const rawList = Array.isArray(record.list) ? record.list : Array.isArray(raw) ? raw : []
  const list = rawList
    .filter((item): item is Json => item != null && typeof item === 'object')
    .map(mapItem)
  const page = typeof record.page === 'number' ? record.page : num(record.page) || 1
  const total = typeof record.total === 'number' ? record.total : num(record.total)
  const perPage =
    typeof record.per_page === 'number'
      ? record.per_page
      : typeof record.perPage === 'number'
        ? record.perPage
        : list.length || 20
  return {
    list,
    page,
    total,
    totalPages: total > 0 ? Math.ceil(total / perPage) : 1,
  }
}
