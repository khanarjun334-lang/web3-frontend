import http from 'node:http'
import type { Duplex } from 'node:stream'
import { defineNuxtModule } from '@nuxt/kit'
import type { Nuxt } from '@nuxt/schema'

/**
 * ============================================================
 * Dev WebSocket 反向代理（仅 dev server 生效）
 *
 * 背景：网关对 /ws/* 的 Upgrade 请求按 Origin 白名单校验
 * （仅放行后端自身 origin，localhost 一律 403），浏览器无法改写
 * Origin；而 Nitro devProxy 不支持 WebSocket 升级（h3 把升级
 * 请求当普通 GET 返回 200）。生产环境无此问题：nginx 同源反代
 * /ws/ 并改写 Host（见 nginx.conf）。
 *
 * 方案：接管 dev server 的 upgrade 事件，/ws/* 转发到调试后端并
 * 改写 Host 与 Origin（等价于 HTTP 侧 changeOrigin 的 WS 版），
 * 其余升级路径维持 Nitro 原有行为。
 * ============================================================
 */

const TARGET = process.env.NUXT_DEV_API_ORIGIN ?? 'http://yeex.bebeto.top'

/** 不转发的逐跳/需改写头：Host 与 Origin 由目标改写 */
const STRIP_HEADERS = new Set(['host', 'origin', 'connection', 'upgrade'])

function forwardHeaders(req: http.IncomingMessage): Record<string, string | string[]> {
  const headers: Record<string, string | string[]> = {}
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined || STRIP_HEADERS.has(key.toLowerCase())) continue
    headers[key] = value
  }
  headers.host = new URL(TARGET).host
  headers.origin = TARGET
  headers.connection = 'Upgrade'
  headers.upgrade = 'websocket'
  return headers
}

function writeRawResponse(socket: Duplex, res: http.IncomingMessage): void {
  const lines = [`HTTP/1.1 ${res.statusCode} ${res.statusMessage ?? ''}`]
  for (const [key, value] of Object.entries(res.headers)) {
    if (value === undefined) continue
    lines.push(`${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
  }
  socket.write(`${lines.join('\r\n')}\r\n\r\n`)
}

export default defineNuxtModule({
  meta: { name: 'dev-ws-proxy', configKey: 'devWsProxy' },
  setup(_options, nuxt: Nuxt) {
    if (!nuxt.options.dev) return

    nuxt.hook('listen', (server) => {
      const upstreamUrl = new URL(TARGET)
      // Nitro 自身的 upgrade 处理器（worker 内 WS 等），非 /ws 路径继续走原逻辑
      const previous = server.listeners('upgrade')
      server.removeAllListeners('upgrade')
      server.on('upgrade', (req, socket, head) => {
        if (!req.url?.startsWith('/ws/')) {
          for (const listener of previous) listener.call(server, req, socket, head)
          return
        }

        const upstream = http.request({
          host: upstreamUrl.hostname,
          port: upstreamUrl.port || 80,
          path: req.url,
          headers: forwardHeaders(req),
        })

        upstream.on('upgrade', (res, upstreamSocket, upstreamHead) => {
          writeRawResponse(socket, res)
          // 握手完成后双向裸管道：客户端 head 补发上游，上游早期帧回写客户端
          if (head.length > 0) upstreamSocket.write(head)
          if (upstreamHead.length > 0) socket.write(upstreamHead)
          upstreamSocket.pipe(socket)
          socket.pipe(upstreamSocket)
          const kill = () => {
            socket.destroy()
            upstreamSocket.destroy()
          }
          socket.on('error', kill)
          upstreamSocket.on('error', kill)
          socket.on('close', kill)
          upstreamSocket.on('close', kill)
        })

        // 非 101（如网关 403）：原样回写状态后断开，便于浏览器侧定位
        upstream.on('response', (res) => {
          writeRawResponse(socket, res)
          socket.destroy()
          res.destroy()
        })

        upstream.on('error', () => socket.destroy())
        upstream.end()
      })
    })
  },
})
