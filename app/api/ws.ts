import type { KlineInterval } from '@/types/market'

/**
 * ============================================================
 * WebSocket 行情流客户端
 * 端点契约见 doc/frontend-api.md：
 *   公开：/ws/market/public?stream=global.tickers
 *   私有：/ws/market/private?stream=...（需与会话同源的 Cookie 凭据）
 *
 * 网关要求客户端支持重连、退避与服务端主动断开；
 * 推送负载的具体 schema 后端未在文档中给出，这里做尽力解析：
 * 能识别 ticker / kline / orderbook / trades 结构时归一到 WsMessage，
 * 否则原样透传 raw 数据，由消费方自行判断。
 * ============================================================
 */

/** 可订阅的行情频道 */
export type WsChannel = 'ticker' | 'klines' | 'orderbook' | 'trades'

export interface WsMessage<T = unknown> {
  channel: WsChannel | 'unknown'
  symbol: string
  /** K 线订阅需要周期参数 */
  interval?: KlineInterval
  data: T
  timestamp: number
}

export interface WsClient {
  subscribe(channel: WsChannel, symbol: string, interval?: KlineInterval): void
  unsubscribe(channel: WsChannel, symbol: string): void
  close(): void
}

export interface WsClientOptions {
  /** 流类型：公开行情或私有行情（需登录态） */
  scope?: 'public' | 'private'
  /** 断线重连间隔（毫秒），指数退避上限 */
  reconnectDelay?: number
  /** 心跳间隔（毫秒） */
  heartbeatInterval?: number
  onMessage?: (message: WsMessage) => void
  onStatusChange?: (status: 'connected' | 'disconnected' | 'reconnecting') => void
}

const DEFAULT_RECONNECT_DELAY = 3000
const DEFAULT_HEARTBEAT_INTERVAL = 15000

/** K 线周期 → 后端 period 参数（分钟），与 api/adapters 保持一致 */
const INTERVAL_TO_PERIOD: Record<KlineInterval, number> = {
  '1m': 1,
  '5m': 5,
  '15m': 15,
  '1H': 60,
  '4H': 240,
  '1D': 1440,
}

function buildWsUrl(scope: 'public' | 'private', streamName: string): string {
  const protocol = typeof location !== 'undefined' && location.protocol === 'https:' ? 'wss' : 'ws'
  const host = typeof location !== 'undefined' ? location.host : ''
  return `${protocol}://${host}/ws/market/${scope}?stream=${encodeURIComponent(streamName)}`
}

function guessSymbol(payload: Record<string, unknown>): string {
  const candidate = payload.market ?? payload.symbol ?? payload.s
  return typeof candidate === 'string' ? candidate.toUpperCase() : ''
}

/** 尽力识别推送结构，映射到内部频道名；无法识别时返回 unknown 并透传原始数据 */
function normalizeMessage(raw: unknown): WsMessage {
  const now = Date.now()
  if (raw == null || typeof raw !== 'object') {
    return { channel: 'unknown', symbol: '', data: raw, timestamp: now }
  }
  const payload = raw as Record<string, unknown>
  const symbol = guessSymbol(payload)
  if ('ticker' in payload || ('last' in payload && 'open' in payload)) {
    return { channel: 'ticker', symbol, data: payload.ticker ?? payload, timestamp: now }
  }
  const keys = Object.keys(payload)
  const arrayValue = keys.map((k) => payload[k]).find((v) => Array.isArray(v))
  if (arrayValue && arrayValue.length > 0 && Array.isArray(arrayValue[0])) {
    return { channel: 'orderbook', symbol, data: payload, timestamp: now }
  }
  if (Array.isArray(arrayValue) || Array.isArray(payload.trades ?? payload.list)) {
    return { channel: 'trades', symbol, data: payload.trades ?? payload.list ?? arrayValue, timestamp: now }
  }
  if ('period' in payload || 'candles' in payload) {
    return { channel: 'klines', symbol, data: payload.candles ?? payload, timestamp: now }
  }
  return { channel: 'unknown', symbol, data: raw, timestamp: now }
}

/**
 * 创建 WS 客户端：自动重连（指数退避）、心跳、订阅去重、按频道分流。
 * 私有流与 HTTP 会话共享 Cookie，无需额外鉴权参数。
 */
export function createWsClient(options: WsClientOptions = {}): WsClient {
  const scope = options.scope ?? 'public'
  const reconnectDelay = options.reconnectDelay ?? DEFAULT_RECONNECT_DELAY
  const heartbeatInterval = options.heartbeatInterval ?? DEFAULT_HEARTBEAT_INTERVAL

  let socket: WebSocket | null = null
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let attempts = 0
  let closedByUser = false

  /** key: `${channel}:${symbol}`，value: 频道参数（interval 等） */
  const subscriptions = new Map<string, { channel: WsChannel; symbol: string; interval?: KlineInterval }>()

  function emitStatus(status: 'connected' | 'disconnected' | 'reconnecting') {
    options.onStatusChange?.(status)
  }

  function startHeartbeat() {
    stopHeartbeat()
    heartbeatTimer = setInterval(() => {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ event: 'ping' }))
      }
    }, heartbeatInterval)
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  function scheduleReconnect() {
    if (closedByUser || reconnectTimer) return
    emitStatus('reconnecting')
    attempts += 1
    const delay = Math.min(reconnectDelay * 2 ** (attempts - 1), 60000)
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delay)
  }

  function connect() {
    if (typeof WebSocket === 'undefined') return
    try {
      socket = new WebSocket(buildWsUrl(scope, 'global.tickers'))
    } catch {
      scheduleReconnect()
      return
    }

    socket.onopen = () => {
      attempts = 0
      emitStatus('connected')
      startHeartbeat()
      // 重连成功后恢复全部订阅
      for (const { channel, symbol, interval } of subscriptions.values()) {
        sendSubscribe(channel, symbol, interval)
      }
    }

    socket.onmessage = (event: MessageEvent) => {
      let parsed: unknown = event.data
      try {
        parsed = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data))
      } catch {
        // 非 JSON 帧原样透传
      }
      if (
        parsed != null &&
        typeof parsed === 'object' &&
        ((parsed as Record<string, unknown>).event === 'pong' ||
          (parsed as Record<string, unknown>).event === 'ping')
      ) {
        return
      }
      options.onMessage?.(normalizeMessage(parsed))
    }

    socket.onerror = () => {
      socket?.close()
    }

    socket.onclose = () => {
      stopHeartbeat()
      socket = null
      if (closedByUser) {
        emitStatus('disconnected')
      } else {
        scheduleReconnect()
      }
    }
  }

  function sendSubscribe(channel: WsChannel, symbol: string, interval?: KlineInterval) {
    if (socket?.readyState !== WebSocket.OPEN) return
    socket.send(
      JSON.stringify({
        event: 'subscribe',
        channel,
        market: symbol.toLowerCase(),
        ...(interval ? { period: INTERVAL_TO_PERIOD[channel === 'klines' ? interval : '1m'] } : {}),
      }),
    )
  }

  function sendUnsubscribe(channel: WsChannel, symbol: string) {
    if (socket?.readyState !== WebSocket.OPEN) return
    socket.send(
      JSON.stringify({
        event: 'unsubscribe',
        channel,
        market: symbol.toLowerCase(),
      }),
    )
  }

  return {
    subscribe(channel, symbol, interval) {
      const key = `${channel}:${symbol}`
      subscriptions.set(key, { channel, symbol, interval })
      sendSubscribe(channel, symbol, interval)
    },
    unsubscribe(channel, symbol) {
      const key = `${channel}:${symbol}`
      subscriptions.delete(key)
      sendUnsubscribe(channel, symbol)
    },
    close() {
      closedByUser = true
      subscriptions.clear()
      stopHeartbeat()
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
      socket?.close()
      socket = null
      emitStatus('disconnected')
    },
  }
}
