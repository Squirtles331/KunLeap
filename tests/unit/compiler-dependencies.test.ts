import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createSSRApp, h, inject, onServerPrefetch, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

// 从调用方解析，防止根目录的另一份依赖掩盖编译器实际加载的旧版本。
const project = createRequire(import.meta.url)
const weixin = createRequire(project.resolve('@dcloudio/uni-mp-weixin/package.json'))
const plugin = createRequire(project.resolve('@dcloudio/vite-plugin-uni/package.json'))

// 9.1.11 发布包没有附带其 package.json 声明的 .d.ts，仅声明本用例调用的两个接口。
type CliLocale = {
  getLocaleChain: (context: object, fallback: string, locale: string) => string[]
  handleFlatJson: (messages: object) => void
}

test('the CLI resolves the patched 9.1 line with its locale fallback and flat message APIs', () => {
  const cli = createRequire(plugin.resolve('@dcloudio/uni-cli-shared/package.json'))
  const core = createRequire(cli.resolve('@intlify/core-base/package.json'))
  assert.equal(cli('@intlify/core-base/package.json').version, '9.1.11')
  assert.equal(core('@intlify/message-resolver/package.json').version, '9.1.11')
  const { getLocaleChain, handleFlatJson }: CliLocale = cli('@intlify/core-base')
  assert.deepEqual(getLocaleChain({}, 'en', 'zh-CN'), ['zh-CN', 'zh', 'en'])
  const messages = { 'page.title': '首页' }
  handleFlatJson(messages)
  // 解析器创建的中间对象不继承 Object.prototype。
  assert.deepEqual(messages, { page: { __proto__: null, title: '首页' } })
})

type Bitmap = { width: number; height: number; data: Buffer }
type Reader = {
  callback: (error: Error | null, value: { result: string }) => void
  decode: (bitmap: Bitmap) => void
}
const jimp: { read: (input: Buffer) => Promise<{ bitmap: Bitmap }> } = weixin('jimp')

test('Weixin automation can decode a PNG buffer through Jimp and qrcode-reader', { timeout: 5000 }, async () => {
  // 用 qrcode-terminal 离线生成的「KunLeap」二维码，116 × 116 单色 PNG，无真实登录信息。
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAHQAAAB0AQAAAAB84SuKAAAAlUlEQVR4nOXUsQ3EMAwDQG7A/bfkBnxQxgOfdOIXKWIEUK4RHMoOfFnC+wyABFMqMw9OqZx2mtLb/Mu89VvZpgJ3njx5y3fhM0he57sw4DTz93vWlpRNCZ0tUjp7aowoe3JpEGnp0lmcODpnkAKVE9F4ztPMkp1Bikmld8LMe+sJg6UnTun3fm187pMu+W789P/7UX8Alwx/fTLdFLUAAAAASUVORK5CYII=',
    'base64',
  )
  const { bitmap } = await jimp.read(png)
  assert.equal(bitmap.width, 116)
  assert.equal(bitmap.height, 116)
  assert.ok(Buffer.isBuffer(bitmap.data))
  assert.equal(bitmap.data.length, bitmap.width * bitmap.height * 4)
  const QRCode: new () => Reader = weixin('qrcode-reader')
  const text = await new Promise<string>((resolve, reject) => {
    const reader = new QRCode()
    reader.callback = (error, value) => error ? reject(error) : resolve(value.result)
    reader.decode(bitmap)
  })
  assert.equal(text, 'KunLeap')
})

test('Weixin image reader rejects invalid bytes', { timeout: 5000 }, async () => {
  await assert.rejects(jimp.read(Buffer.from('not an image')), Error)
})

for (const consumer of ['vite', '@dcloudio/uni-cli-shared']) {
  test(consumer + ' resolves a patched esbuild and transforms TypeScript', async () => {
    const load = createRequire(plugin.resolve(consumer + '/package.json'))
    const esbuild: typeof import('esbuild') = load('esbuild')
    // GHSA-67mh-4wv8-2f99 的修复下限，允许升级到后续版本。
    const [major = 0, minor = 0] = esbuild.version.split('.').map(Number)
    assert.ok(major > 0 || minor >= 25, consumer + ' resolved esbuild ' + esbuild.version)
    const { code } = await esbuild.transform('export const count: number = 42', {
      loader: 'ts',
      format: 'esm',
      target: 'es2020',
    })
    assert.match(code, /export\b/)
    assert.match(code, /count\s*=\s*42/)
    assert.doesNotMatch(code, /:\s*number/)
  })
}

test('the app Vue entry can render a component with the separately patched renderer', async () => {
  const app = createSSRApp({
    setup() {
      const label = inject('label', 'missing')
      const message = ref('before')
      onServerPrefetch(async () => { message.value = 'after' })
      return () => h('div', label + '-' + message.value)
    },
  })
  app.provide('label', 'KunLeap')
  assert.equal(await renderToString(app), '<div>KunLeap-after</div>')
})
