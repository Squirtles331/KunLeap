import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { preview } from 'vite'
import type { PreviewServer } from 'vite'
import { assertLoopbackHost, localDevPlugin } from './local-dev.ts'

const dist = fileURLToPath(new URL('../docs/site/.vitepress/dist/', import.meta.url))

// VitePress 1.6.4 的 preview 只调用 listen(port)，未读取 vite.preview.host。
// 直接预览构建目录，不加载应用的 Vite 配置或开发服务器。
export async function previewDocs(args: string[], directory = dist): Promise<PreviewServer> {
  const { values } = parseArgs({
    args,
    options: {
      host: { type: 'string', default: '127.0.0.1' },
      port: { type: 'string', default: '4173' },
      base: { type: 'string', default: process.env.DOCS_BASE || '/' },
    },
  })
  assertLoopbackHost(values.host)
  if (!/^\d{1,5}$/.test(values.port) || Number(values.port) > 65535) throw new Error('Invalid preview port.')
  if (!/^\/(?!\/)[^\\?#]*$/.test(values.base)) throw new Error('Use a local path for the docs base.')
  if (!existsSync(join(directory, 'index.html'))) throw new Error('Run npm run docs:build before preview.')
  return preview({
    configFile: false,
    root: directory,
    base: values.base,
    appType: 'mpa',
    // 预览没有文件监听。按实际文件解析目录首页和省略 .html 的链接。
    server: { fs: { cachedChecks: false } },
    build: { outDir: '.' },
    preview: { host: values.host, port: Number(values.port), strictPort: true, cors: false },
    plugins: [localDevPlugin()],
  })
}

if (import.meta.main) {
  const server = await previewDocs(process.argv.slice(2))
  server.printUrls()
}
