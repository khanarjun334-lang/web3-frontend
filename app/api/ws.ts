/**
 * ============================================================
 * WebSocket 行情流客户端（对接真实网关协议）
 * 端点契约见 doc/frontend-api.md：
 *   GET /ws/market/public?stream=<name1>,<name2>（多流逗号分隔）
 *
 * 实测协议（2026-08 联调）：
 * - 订阅确认帧：{"success":{"message":"subscribed","streams":[...]}}
 * - 数据帧按流名为键：{"btcusdt.trades":{"trades":[...]}}、
 *   {"global.tickers":{"btcusdt":{...}}}
 * - 无需客户端订阅/退订消息，流集合直接拼在 URL 上，
 *   变更流集合时重建连接；支持断线重连（指数退避）。
 * ============================================================
 */

export type WsStatus = 'connected' | 'disconnected' | 'reconnecting'

export interface WsClient {
  /** 运行时变更流集合（切换交易对时复用连接策略：直接重建） */
  setStreams(streams: string[]): void
  close(): void
}

export interface WsClientOptions {
  /** 初始流名集合，如 ['global.tickers', 'btcusdt.trades'] */
  streams: string[]
  /** 每个数据帧回调：streamName 为帧内键名（如 btcusdt.trades） */
  onMessage: (streamName: string, data: unknown) => void
  onStatusChange?: (status: WsStatus) => void
  /** 无任何消息超过该毫秒数则强制重连（行情流有周期性推送，可作活性信号） */
  staleTimeoutMs?: number
}

const DEFAULT_RECONNECT_DELAY = 2000
const DEFAULT_STALE_TIMEOUT_MS = 30000
const MAX_RECONNECT_DELAY = 30000

function buildWsUrl(streams: string[]): string {
  const protocol = typeof location !== 'undefined' && location.protocol === 'https:' ? 'wss' : 'ws'
  const host = typeof location !== 'undefined' ? location.host : ''
  // 注意：流名分隔符逗号不能编码——网关不解析 %2C，会把整串当成单个流名
  return `${protocol}://${host}/ws/market/public?stream=${streams.join(',')}`
}

export function createMarketWs(options: WsClientOptions): WsClient {
  const staleTimeoutMs = options.staleTimeoutMs ?? DEFAULT_STALE_TIMEOUT_MS

  let streams = [...options.streams]
  let socket: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let staleTimer: ReturnType<typeof setTimeout> | null = null
  let attempts = 0
  let closedByUser = false

  function emitStatus(status: WsStatus) {
    options.onStatusChange?.(status)
  }

  function clearStaleTimer() {
    if (staleTimer !== null) {
      clearTimeout(staleTimer)
      staleTimer = null
    }
  }

  function armStaleTimer() {
    clearStaleTimer()
    staleTimer = setTimeout(() => {
      // 行情流静默超时：视为半开连接，强制重建
      socket?.close()
    }, staleTimeoutMs)
  }

  function scheduleReconnect() {
    if (closedByUser || reconnectTimer) return
    emitStatus('reconnecting')
    attempts += 1
    const delay = Math.min(DEFAULT_RECONNECT_DELAY * 2 ** (attempts - 1), MAX_RECONNECT_DELAY)
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null
      connect()
    }, delay)
  }

  function connect() {
    if (typeof WebSocket === 'undefined' || streams.length === 0) return
    let sock: WebSocket
    try {
      sock = new WebSocket(buildWsUrl(streams))
    } catch {
      scheduleReconnect()
      return
    }
    socket = sock

    sock.onopen = () => {
      if (sock !== socket) return
      attempts = 0
      emitStatus('connected')
      armStaleTimer()
    }

    sock.onmessage = (event: MessageEvent) => {
      // 重建连接后旧连接残余的推送不再进入业务回调，避免双份数据
      if (sock !== socket) return
      armStaleTimer()
      let parsed: unknown
      try {
        parsed = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data))
      } catch {
        return
      }
      if (parsed == null || typeof parsed !== 'object') return
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        // 订阅确认帧（{"success":...}）与心跳类帧不进入业务回调
        if (key === 'success' || key === 'error') continue
        options.onMessage(key, value)
      }
    }

    sock.onerror = () => {
      sock.close()
    }

    sock.onclose = () => {
      // 关键竞态防护：setStreams 切换时旧连接的 close 事件是异步到达的，
      // 此时 socket 已指向新连接；若不区分会把旧连接的关闭误判为断线重连，
      // 造成连接累积、数据双份推送
      if (sock !== socket) return
      clearStaleTimer()
      socket = null
      if (closedByUser) {
        emitStatus('disconnected')
      } else {
        scheduleReconnect()
      }
    }
  }

  // 初始流集合非空时立即建立首连；后续流集合变更走 setStreams 重建
  if (streams.length > 0) {
    connect()
  }

  return {
    setStreams(next: string[]) {
      const same =
        next.length === streams.length && next.every((s, i) => s === streams[i])
      if (same) return
      streams = [...next]
      // 流集合变化：立即重建连接（URL 承载订阅）
      closedByUser = true
      socket?.close()
      socket = null
      clearStaleTimer()
      if (reconnectTimer) {
        clearTimeout(reconnectTimer)
        reconnectTimer = null
      }
      closedByUser = false
      attempts = 0
      connect()
    },
    close() {
      closedByUser = true
      streams = []
      clearStaleTimer()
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

