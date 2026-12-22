import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { generateManifest } from '@uni-helper/vite-plugin-uni-manifest'

test('微信配置默认校验域名，只有显式开启的微信开发构建可以跳过', async context => {
  const cache = resolve('.cache')
  mkdirSync(cache, { recursive: true })
  const cwd = mkdtempSync(join(cache, 'wx-manifest-'))
  const original = process.env
  context.after(() => {
    process.env = original
    assert.equal(dirname(cwd), cache)
    rmSync(cwd, { recursive: true })
  })
  process.env = { ...original, UNI_PLATFORM: 'mp-weixin', NODE_ENV: 'development' }
  delete process.env.KUNLEAP_WEIXIN_APPID
  delete process.env.KUNLEAP_WEIXIN_DEV_SKIP_URL_CHECK
  for (const file of ['package.json', 'manifest.config.ts']) copyFileSync(file, join(cwd, file))
  mkdirSync(join(cwd, 'src'))

  async function check(appid: string, urlCheck: boolean): Promise<void> {
    await generateManifest({ cwd, outDir: 'src' })
    const config = JSON.parse(readFileSync(join(cwd, 'src/manifest.json'), 'utf8'))
    assert.equal(config['mp-weixin'].appid, appid)
    assert.equal(config['mp-weixin'].setting.urlCheck, urlCheck)
    assert.equal(config['uni-app-x'].vapor, true)
  }

  await check('', true)
  writeFileSync(join(cwd, '.env.local'), 'KUNLEAP_WEIXIN_APPID=local-test\nKUNLEAP_WEIXIN_DEV_SKIP_URL_CHECK=true\n')
  await check('local-test', false)
  process.env.KUNLEAP_WEIXIN_APPID = 'process-test'
  process.env.NODE_ENV = 'production'
  await check('process-test', true)
  process.env.NODE_ENV = 'development'
  process.env.UNI_PLATFORM = 'h5'
  await check('process-test', true)
})
