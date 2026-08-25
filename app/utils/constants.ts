/** 全局常量：应用元信息、支持的交易对、行情轮询等 */
export const APP_NAME = 'Demo Exchange'
export const APP_TITLE = 'Demo Exchange · 交易终端'

/** localStorage 中保存认证 token 的键名 */
export const TOKEN_STORAGE_KEY = `${APP_NAME}:token`

/** 默认交易对 */
export const DEFAULT_SYMBOL = 'BTCUSDT'
/** 市场集合来自 GET /api/exchange/public/markets，是动态数据，禁止硬编码白名单 */

/** 交易对路由参数格式校验：大写字母+数字，6~20 位（如 BTCUSDT / ETHUSDC） */
export function isValidSymbolFormat(symbol: string): boolean {
  return /^[A-Z0-9]{6,20}$/.test(symbol)
}

/** 现货交易的基准币 / 计价币（默认交易对） */
export const BASE_ASSET = 'BTC'
export const QUOTE_ASSET = 'USDT'

/** 已知计价币：用于从交易对标识拆出基准币（与后端 markets 约定一致） */
const KNOWN_QUOTES = ['USDT', 'USDC', 'BUSD', 'TUSD', 'BTC', 'ETH']

/** 'ETHUSDT' → { base: 'ETH', quote: 'USDT' }；未匹配计价币时取末 4 位 */
export function splitSymbol(symbol: string): { base: string; quote: string } {
  const upper = symbol.toUpperCase()
  const quote = KNOWN_QUOTES.find((q) => upper.endsWith(q)) ?? upper.slice(-4)
  return { base: upper.slice(0, upper.length - quote.length) || upper, quote }
}

/** K 线支持的全部周期（顺序即 UI 展示顺序） */
export const KLINE_INTERVALS = ['1m', '5m', '15m', '1H', '4H', '1D'] as const

/** 行情轮询间隔（毫秒） */
export const MARKET_POLL_INTERVAL_MS = 2000

/** Toast 同时展示的最大条数 */
export const MAX_TOASTS = 4

/** Toast 自动关闭时长（毫秒） */
export const TOAST_DURATION_MS = 3000

/** 模拟成交回报的延迟（毫秒） */
export const MOCK_LATENCY_MS = 150