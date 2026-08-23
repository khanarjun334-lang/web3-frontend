import type { KlineInterval } from '@/types/market'

/**
 * ============================================================
 * WebSocket 架构层（骨架）
 *
 * 当前未接入真实 WS：行情推送由 composables/marketStream 以轮询模拟。
 * 接入真实后端时，在此实现 subscribe / unsubscribe / close，
 * 并通过 onMessage 回调把推送数据桥接到 marketStream。
 * ============================================================
 */

/** 可订阅的行情频道 */
export type WsChannel = 'ticker' | 'klines' | 'orderbook' | 'trades'

export interface WsMessage<T = unknown> {
  channel: WsChannel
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
  /** 断线重连间隔（毫秒） */
  reconnectDelay?: number
  /** 心跳间隔（毫秒） */
  heartbeatInterval?: number
  onMessage?: (message: WsMessage) => void
  onStatusChange?: (status: 'connected' | 'disconnected' | 'reconnecting') => void
}

/**
 * 创建 WS 客户端（骨架实现）。
 * TODO: 接入真实 WebSocket（自动重连、心跳、订阅去重、按 symbol 分流）。
 */
export function createWsClient(_options: WsClientOptions = {}): WsClient {
  return {
    subscribe() {
      // 骨架：暂无真实推送
    },
    unsubscribe() {
      // 骨架：暂无真实推送
    },
    close() {
      // 骨架：暂无真实推送
    },
  }
}