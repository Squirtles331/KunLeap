import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import type { TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
import { verifyBuild } from '../../scripts/verify-builds.ts'

const cli = fileURLToPath(new URL('../../scripts/verify-builds.ts', import.meta.url))
const done = 'DONE  Build complete.'

function fixture(context: TestContext) {
  const prefix = join(tmpdir(), 'kunleap-artifacts-')
  const root = mkdtempSync(prefix)
  context.after(() => {
    assert.ok(root.startsWith(prefix))
    rmSync(root, { recursive: true })
  })
  function write(path: string, value: string | Buffer): string {
    const file = join(root, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, value)
    return file
  }
  function page(path: string): void {
    write('mp-weixin/' + path + '.js', 'Page({})')
    write('mp-weixin/' + path + '.json', '{}')
    write('mp-weixin/' + path + '.wxml', '<view/>')
  }
  function app(platform: string, modules: object, vapor: boolean | string = true): void {
    write(platform + '/manifest.json', JSON.stringify({
      'uni-app-x': { vapor }, [platform]: { distribute: { modules } },
    }))
    write(platform + '/app-config.js', 'const config = {}')
    write(platform + '/app-service.js', 'start()')
  }
  return { root, write, page, app }
}

test('H5 follows local modules and styles, ignoring comments and refusing empty or escaping paths', context => {
  const { root, write } = fixture(context)
  const module = '<script type="module" crossorigin src="./assets/index.js?v=1"></script>'
  write('index.html', '<!--' + module + '--><script src="https://example.org/vendor.js"></script>')
  assert.throws(() => verifyBuild('h5', root), /本地模块/)
  write('index.html', module + '<link href="/assets/main.css" rel="stylesheet">')
  write('assets/index.js', 'start()')
  assert.throws(() => verifyBuild('h5', root), /main.css/)
  write('assets/main.css', 'body{}')
  assert.equal(verifyBuild('h5', root).files, 3)
  for (const content of ['', '  \n']) {
    write('assets/index.js', content)
    assert.throws(() => verifyBuild('h5', root), /为空/)
  }
  write('assets/index.js', 'start()')
  write('index.html', module + '<script src="//example.org/vendor.js"></script>')
  assert.equal(verifyBuild('h5', root).externalScripts, 1)
  assert.throws(() => verifyBuild('h5', root, { localScripts: true }), /外部脚本/)
  write('index.html', module.replace('./assets/', '../'))
  assert.throws(() => verifyBuild('h5', root), /不安全/)
})

test('Weixin checks all registered main pages and subpackages', context => {
  const { root, write, page } = fixture(context)
  const output = join(root, 'mp-weixin')
  write('mp-weixin/app.js', 'App({})')
  write('mp-weixin/app.json', '{"pages":[]}')
  assert.throws(() => verifyBuild('mp-weixin', output), /页面清单/)
  write('mp-weixin/app.json', '{"pages":["index"],"subPackages":[{"root":"notes/","pages":["form"]}]}')
  page('index')
  assert.throws(() => verifyBuild('mp-weixin', output), /notes/)
  page('notes/form')
  assert.equal(verifyBuild('mp-weixin', output).files, 8)
  write('mp-weixin/notes/form.json', '{')
  assert.throws(() => verifyBuild('mp-weixin', output), /JSON/)
})

test('App checks the matching manifest section, boolean Vapor flag and modules used by each build', context => {
  const { root, write, app } = fixture(context)
  const network = { 'uni-network': {} }
  for (const target of ['app-android', 'app-ios']) {
    const dir = join(root, target)
    app(target, network, 'true')
    assert.throws(() => verifyBuild(target, dir), /Vapor/)
    app(target, {})
    assert.throws(() => verifyBuild(target, dir), /uni-network/)
    app(target, network)
    assert.equal(verifyBuild(target, dir).files, 3)
    write(target + '/app-service.js', 'uni.getFileSystemManager()')
    assert.throws(() => verifyBuild(target, dir), /uni-fileSystemManager/)
    app(target, { ...network, 'uni-fileSystemManager': {} })
    write(target + '/app-service.js', 'uni.chooseFile()')
    assert.throws(() => verifyBuild(target, dir), /uni-media/)
    write(target + '/app-service.js', '')
    assert.throws(() => verifyBuild(target, dir), /app-service.js/)
  }
  app('app-ios', network)
  assert.throws(() => verifyBuild('app-android', join(root, 'app-ios')), /app-android/)
})

test('compiler errors override DONE and do not print diagnostic contents', context => {
  const { root, write, app } = fixture(context)
  app('app-android', { 'uni-network': {} })
  const dir = join(root, 'app-android')
  const check = (log: string) => verifyBuild('app-android', dir, { log })
  const lines = '\uFEFF> node scripts/uni.ts build app-android\r\n\u200B\uFEFF[plugin:uni:app-uvue-css] \x1B[31mERROR: private-output\x1B[0m\r\n' + done
  assert.throws(() => check(write('android.log', Buffer.from(lines, 'utf16le'))), {
    message: '构建日志包含错误，请检查第 2 行',
  })
  assert.throws(() => check(write('ios.log', '> npm run build:app-ios\n' + done)), /平台不匹配/)
  assert.throws(() => check(write('failed.log', 'x Build failed in 1.66s\n' + done)), /包含错误/)
  assert.throws(() => check(write('partial.log', 'Compiling...')), /完成标记/)
  assert.throws(() => check(write('vdom.log', 'Compiler version: 5.37（uni-app x）VDOM模式\n' + done)), /VDOM/)
  assert.equal(check(write('ok.log', 'WARNING: check configuration\n' + done)).files, 3)
})

test('CLI supports a four-target parent or one custom output and rejects stale logs and assets', context => {
  const { root, write, page, app } = fixture(context)
  const since = Date.now() - 10000
  const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', windowsHide: true })
  write('h5/index.html', '<script type="module" src="/entry.js"></script>')
  const entry = write('h5/entry.js', 'start()')
  write('mp-weixin/app.js', 'App({})')
  write('mp-weixin/app.json', '{"pages":["index"]}')
  page('index')
  for (const platform of ['app-android', 'app-ios']) app(platform, { 'uni-network': {} })
  for (const platform of ['h5', 'mp-weixin', 'app-android', 'app-ios']) {
    write('logs/' + platform + '.log', 'node scripts/uni.ts build ' + platform + '\n' + done)
  }
  const all = run('--dir', root, '--log-dir', join(root, 'logs'), '--since', String(since))
  assert.equal(all.status, 0, all.stderr)
  assert.equal(all.stdout.match(/\[OK\]/g)?.length, 4)
  const h5 = ['h5', '--dir', join(root, 'h5'), '--since', String(since)]
  const log = join(root, 'logs/h5.log')
  assert.equal(run(...h5, '--log', log).status, 0)
  const old = new Date(since - 60000)
  utimesSync(log, old, old)
  assert.equal(run(...h5, '--log', log).status, 1)
  utimesSync(entry, old, old)
  const stale = run(...h5)
  assert.equal(stale.status, 1)
  assert.match(stale.stderr, /文件早于本次构建/)
  assert.equal(run('h5', '--dir', join(root, 'h5'), '--since', 'not-a-time').status, 1)
})
