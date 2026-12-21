import type { IncomingHttpHeaders } from 'node:http'
import type { Plugin, PreviewServer, ViteDevServer } from 'vite'

export function assertLoopbackHost(host: unknown): void {
  if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1') {
    throw new Error('Only loopback hosts are allowed. Use 127.0.0.1.')
  }
}

// 当前 DCloud 固定的 Vite 版本缺少较新的 Host 校验。仅接收回环地址和同源浏览器请求。
export function isLocalRequest({ host, origin, 'sec-fetch-site': site }: IncomingHttpHeaders): boolean {
  if (!host || !/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i.test(host)) return false
  if (site === 'cross-site' || site === 'same-site') return false
  return origin === undefined || origin === 'http://' + host || origin === 'https://' + host
}

function guardRequests(server: ViteDevServer | PreviewServer): void {
  server.httpServer?.prependListener('upgrade', (request, socket) => {
    if (!isLocalRequest(request.headers)) socket.destroy()
  })
  server.middlewares.use((request, response, next) => {
    if (!isLocalRequest(request.headers)) {
      response.statusCode = 403
      response.end()
      return
    }
    // 示例工程无需通过开发服务器启动本机编辑器。
    if (request.url?.startsWith('/__open-in-editor')) {
      response.statusCode = 404
      response.end()
      return
    }
    next()
  })
}

export function localDevPlugin(options: { docs?: boolean } = {}): Plugin {
  return {
    name: 'kunleap:local-dev',
    apply: 'serve',
    enforce: 'pre',
    config({ server }) {
      if (!options.docs || !server) return
      // VitePress 将 CLI 参数传给 Vite。先检查显式参数，不允许 HMR 另开监听端口。
      if (server.host !== undefined) assertLoopbackHost(server.host)
      if (typeof server.hmr === 'object' && server.hmr !== null) {
        throw new Error('Documentation HMR must use the local development server.')
      }
    },
    configureServer(server) {
      if (options.docs) assertLoopbackHost(server.config.server.host)
      guardRequests(server)
    },
    configurePreviewServer(server) {
      assertLoopbackHost(server.config.preview.host)
      guardRequests(server)
    },
  }
}
