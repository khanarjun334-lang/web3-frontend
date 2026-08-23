/** 全局常量：应用元信息、支持的交易对、行情轮询等 */
export const APP_NAME = 'Demo Exchange'
export const APP_TITLE = 'Demo Exchange · 交易终端'

/** localStorage 中保存认证 token 的键名 */
export const TOKEN_STORAGE_KEY = `${APP_NAME}:token`

/** 默认（也是 Mock 层唯一支持）的交易对 */
export const DEFAULT_SYMBOL = 'BTCUSDT'
export const SUPPORTED_SYMBOLS = [DEFAULT_SYMBOL] as const

/** 现货交易的基准币 / 计价币 */
export const BASE_ASSET = 'BTC'
export const QUOTE_ASSET = 'USDT'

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