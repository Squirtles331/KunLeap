import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import { readH5Options } from './h5-options.ts'
import { readEndpoint } from './endpoints.ts'
import pkg from '../package.json' with { type: 'json' }

import { routeErrors, routeFileExists } from './routes.ts'

export { routeErrors }

function checkProject(): void {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const present = (path: string): boolean => existsSync(join(root, path))
  const source = (path: string): string => readFileSync(join(root, path), 'utf8')
  function report(status: string, detail: string): void {
    process.stdout.write('[' + status + '] ' + detail + '\n')
    if (status === 'FAIL') process.exitCode = 1
  }
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number)
  const npm = /^npm\/([\d.]+)/.exec(process.env.npm_config_user_agent ?? '')?.[1]
  report((major === 24 && minor >= 15) || major >= 26 ? 'OK' : 'FAIL', 'Node ' + process.version + '，按锁中插件 engines 使用 24.15+ 的 24.x 或 >=26')
  report(!npm ? 'NOT_RUN' : Number(npm.split('.')[0]) >= 11 ? 'OK' : 'FAIL', 'npm ' + (npm ?? '请通过 npm run doctor 检测') + '，要求 >=11')
  try {
    const lock = JSON.parse(source('package-lock.json'))
    const deps = Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })
    for (const [name, expected] of deps) {
      const path = 'node_modules/' + name
      if (lock.packages[path]?.version !== expected || !present(path + '/package.json') || JSON.parse(source(path + '/package.json')).version !== expected)
        report('FAIL', name + ' 需要 ' + expected + '，核对锁文件并 npm ci')
    }
    report('INFO', '已检查 ' + deps.length + ' 个直接依赖')
    if ('qa:setup' in pkg.scripts) {
      for (const name of ['eslint', 'prettier', 'vitepress']) {
        if (!present('.cache/qa/node_modules/' + name + '/package.json')) report('WARN', name + ' 缺失，执行 npm run qa:setup')
      }
      if (!present('tests/e2e/node_modules/@playwright/test/package.json')) report('WARN', 'Playwright 缺失，执行 npm run qa:setup')
    }
    const config = source('manifest.config.ts')
    if (!/["']?vapor["']?\s*:\s*true/.test(config)) report('FAIL', '检查 manifest.config.ts 中的 Vapor 开关')
    if (present('src/manifest.json')) {
      const manifest = JSON.parse(source('src/manifest.json'))
      if (manifest['uni-app-x']?.vapor !== true || manifest.versionName !== pkg.version)
        report('FAIL', '核对 manifest.config.ts 的 Vapor、版本并重新构建')
      if (!manifest.appid) report('WARN', 'DCloud AppID 未配置，应用运行前设置进程变量 KUNLEAP_DCLOUD_APPID 并重新构建')
      if (!manifest['mp-weixin']?.appid) report('WARN', '微信 AppID 未配置，调试前设置进程变量 KUNLEAP_WEIXIN_APPID 并重新构建')
    } else {
      report('NOT_RUN', '还没有生成 src/manifest.json，首次 dev 或 build 会生成')
    }
    const errors = routeErrors(JSON.parse(source('src/pages.json')), file => routeFileExists(root, file))
    for (const error of errors) report('FAIL', error)
    if (!errors.length) report('OK', '主包、分包页面与 Tab 图标存在')
    for (const mode of ['development', 'test', 'production', ...process.argv.slice(2)]) {
      if (!/^[\w-]+$/.test(mode)) throw new Error('Invalid mode')
      const env = loadEnv(mode, root, 'KUNLEAP_')
      readH5Options(env)
      readEndpoint(env.KUNLEAP_API_BASE_URL, mode === 'production')
      report('OK', mode + ' 环境开关和服务地址')
    }
  } catch (error) {
    report('FAIL', '检查 package-lock.json、Manifest、pages.json 或环境配置。' +
      (error instanceof Error && error.message.startsWith('KUNLEAP_') ? error.message : '修复缺失文件、JSON 格式或生产 HTTPS 地址'))
  }

  const win = process.platform === 'win32'
  const bin = (name: string): string => name + (win ? '.exe' : '')
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  const hv = process.env.HBUILDERV_HOME
  const hvFile = hv ? join(hv, 'resources/app/package.json') : ''
  if (hv && existsSync(hvFile) && existsSync(join(hv, 'bin', win ? 'cli.cmd' : 'cli'))) {
    const shell = JSON.parse(readFileSync(hvFile, 'utf8'))
    report('INFO', 'HBuilderV 编辑器外壳 ' + shell.version + '，通过 bin/cli version 核对 DCloud 版本')
  } else report('NOT_RUN', '使用 HBuilderV 时设置 HBUILDERV_HOME 指向安装目录')
  const hx = process.env.HBUILDERX_HOME
  const wechat = process.env.WECHAT_DEVTOOLS_HOME
  const hxFile = hx ? join(hx, bin('HBuilderX')) : ''
  if (hx && existsSync(hxFile)) {
    try {
      const plugin = join(hx, 'plugins/uniapp-cli-vite/package.json')
      if (existsSync(plugin)) report('INFO', 'HBuilderX uniapp-cli-vite ' + JSON.parse(readFileSync(plugin, 'utf8')).version + '，与根 CLI 分开记录')
      const version = win ? execFileSync('powershell.exe', ['-NoProfile', '-Command',
        '(Get-Item -LiteralPath $env:KUNLEAP_HX_FILE).VersionInfo.ProductVersion'], { encoding: 'utf8', timeout: 10000, env: { ...process.env, KUNLEAP_HX_FILE: hxFile } }).trim() : ''
      const [major = 0, minor = 0] = version.split('.').map(Number)
      report(!version || major < 3 ? 'NOT_RUN' : major === 5 && minor >= 31 ? 'OK' : 'WARN', 'HBuilderX 文件版本 ' + (version || '未检测到') + '，核对实际工具版本与 Wot 要求 ^5.31.0')
    } catch { report('NOT_RUN', 'HBuilderX 版本不可读') }
    if (!existsSync(join(hx, 'plugins', 'uni_helpers'))) report('WARN', '检查 HBuilderX 的 uni_helpers 插件')
  } else report('NOT_RUN', '设置 HBUILDERX_HOME 为 HBuilderX 可执行文件所在目录')
  report(sdk && existsSync(join(sdk, 'platform-tools', bin('adb'))) && existsSync(join(sdk, 'platforms')) ? 'OK' : 'NOT_RUN', 'Android SDK 目录及 adb，检查 ANDROID_HOME 与 platform-tools')
  report(wechat && existsSync(join(wechat, win ? 'cli.bat' : 'cli')) ? 'OK' : 'NOT_RUN', '微信工具入口，检查 WECHAT_DEVTOOLS_HOME')
  try {
    if (process.platform !== 'darwin') throw new Error('macOS required')
    report('INFO', execFileSync('xcodebuild', ['-version'], { encoding: 'utf8' }).trim())
  } catch { report('NOT_RUN', 'iOS 需 macOS、Xcode 和签名') }

  for (const platform of ['h5', 'mp-weixin', 'app-android', 'app-ios']) {
    const dir = resolve(root, 'dist/build', platform)
    if (!existsSync(dir)) { report('NOT_RUN', '未见产物，执行 npm run build:' + platform); continue }
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).map(file => join(dir, file)).filter(file => statSync(file).isFile())
    const bytes = files.reduce((sum, file) => sum + statSync(file).size, 0)
    const entry = platform === 'h5' ? 'index.html' : platform === 'mp-weixin' ? 'app.json' : null
    report(!bytes || (entry && !existsSync(join(dir, entry))) ? 'WARN' : 'INFO', platform + ' 现有目录 ' + files.length + ' 文件 ' + bytes + ' bytes，可能含旧产物')
  }
  const check = 'check' in pkg.scripts ? 'check' : 'routes -- --check'
  report('NOT_RUN', 'Doctor 不启动设备或构建。用构建退出码和运行日志验收，另执行 npm run ' + check + ' 和 npm audit')
}

if (import.meta.main) checkProject()
