import type { Plugin } from 'vite'

// App UTS 构建会移除 CommonJS 插件。仅转换 uni-network 依赖的 CJS 入口，不修改上游源码。
export function querystringPlugin(): Plugin | false {
  if (!process.env.UNI_UTS_PLATFORM?.startsWith('app-')) return false
  return {
    name: 'kunleap:querystring-esm',
    enforce: 'pre',
    async load(id: string) {
      if (!id.endsWith('/fast-querystring/lib/stringify.js')) return null
      const { build } = await import('esbuild')
      const result = await build({
        entryPoints: [id], bundle: true, write: false, format: 'esm', platform: 'neutral', target: 'es2020',
      })
      const file = result.outputFiles[0]
      if (!file) throw new Error('Unable to convert fast-querystring to ESM')
      return file.text
    },
  }
}
