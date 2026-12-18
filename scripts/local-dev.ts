import type { IncomingHttpHeaders } from 'node:http'
import type { Plugin } from 'vite'

// 当前 DCloud 固定的 Vite 版本缺少较新的 Host 校验。仅接收回环地址和同源浏览器请求。
export function isLocalRequest({ host, origin, 'sec-fetch-site': site }: IncomingHttpHeaders): boolean {
  if (!host || !/^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/i.test(host)) return false
  if (site === 'cross-site' || site === 'same-site') return false
  return origin === undefined || origin === 'http://' + host || origin === 'https://' + host
}

export function localDevPlugin(): Plugin {
  return {
    name: 'kunleap:local-dev',
    apply: 'serve',
    enforce: 'pre',
    configureServer(server) {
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
    },
  }
}
