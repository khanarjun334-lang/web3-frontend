import { ref } from 'vue'
import { createWsClient, type WsChannel, type WsMessage } from '@/api/ws'

export type WsStatus = 'connected' | 'disconnected' | 'reconnecting'

/**
 * WebSocket hook：包装 api/ws 的骨架客户端。
 * 接入真实后端后无需改动消费方，仅需替换 api/ws 内部实现。
 */
export function useWebSocket(options: { onMessage?: (message: WsMessage) => void } = {}) {
  const status = ref<WsStatus>('disconnected')

  const client = createWsClient({
    ...options,
    onStatusChange: (next) => {
      status.value = next
    },
  })

  function subscribe(channel: WsChannel, symbol: string) {
    client.subscribe(channel, symbol)
  }

  function unsubscribe(channel: WsChannel, symbol: string) {
    client.unsubscribe(channel, symbol)
  }

  return { client, status, subscribe, unsubscribe }
}