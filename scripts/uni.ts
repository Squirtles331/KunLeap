import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { constants } from 'node:os'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

// The official CLI reads the manifest before loading Vite's config hooks.
const [mode, platform = 'h5', ...args] = process.argv.slice(2)
const root = fileURLToPath(new URL('../', import.meta.url))

// DCloud 的 SSR 入口直接用 CLI 参数监听，未指定 host 或裸 --host 均可能绑定所有网卡。
// 只传递已知的 H5 选项，不接受点号嵌套、重复地址或负向 host 等不同解析形式。
function localH5Args(input: string[]): string[] {
  const ordinary = new Set([
    '--base', '--mode', '-m', '--ssr', '-ssr', '--logLevel', '--log-level', '-l', '--clearScreen',
    '--clear-screen', '--no-clearScreen', '--no-clear-screen', '--debug', '-d', '--filter', '-f',
    '--minify', '--no-minify', '--devtools', '--subpackage', '--plugin', '--https', '--open', '--no-open',
    '--force', '--strictPort', '--strict-port', '--help', '-h', '--version', '-v',
  ])
  const seen = new Set<string>()
  const result = [...input]
  for (let index = 0; index < input.length; index++) {
    const arg = input[index]!
    const separator = arg.indexOf('=')
    const key = separator < 0 ? arg : arg.slice(0, separator)
    if (ordinary.has(key)) continue
    if ((arg === '--no-cors' || arg === '--cors=false') && !seen.has('--cors')) {
      seen.add('--cors')
      continue
    }
    const option = key.replace(/^(--auto|--devtools)-host$/, '$1Host').replace(/^(--auto|--devtools)-port$/, '$1Port')
    const host = ['--host', '--autoHost', '--devtoolsHost'].includes(option)
    const port = ['--port', '--autoPort', '--devtoolsPort'].includes(option)
    if (!host && !port) {
      if (!arg.startsWith('-') && !/^(?:[\w.-]*host|port)=/i.test(arg)) continue
      throw new Error('Unsupported H5 development option. Use --host 127.0.0.1 for local access.')
    }
    const value = separator < 0 ? input[++index] : arg.slice(separator + 1)
    if (seen.has(option) || !value || (host && !['127.0.0.1', 'localhost', '::1'].includes(value))
      || (port && (!/^\d{1,5}$/.test(value) || Number(value) > 65535))) {
      throw new Error('Invalid or duplicate H5 ' + option + '. Use a loopback host and a numeric port.')
    }
    seen.add(option)
  }
  if (!seen.has('--host')) result.unshift('--host', '127.0.0.1')
  // 仅提供自动化端口时，CLI 会从系统网卡推断非回环地址。
  for (const prefix of ['--auto', '--devtools']) {
    if (seen.has(prefix + 'Port') && !seen.has(prefix + 'Host')) result.push(prefix + 'Host', '127.0.0.1')
  }
  return result
}

if (mode !== 'dev' && mode !== 'build') {
  console.error('Expected mode: dev or build.')
  process.exitCode = 1
} else {
  try {
    if (mode === 'dev' && (!platform || platform.startsWith('-'))) throw new Error('Expected a development platform')
    const options = mode === 'dev' && ['h5', 'web', 'h5-ssr', 'web-ssr'].includes(platform) ? localH5Args(args) : args
    const require = createRequire(import.meta.url)
    const cli = require.resolve('@dcloudio/vite-plugin-uni/bin/uni.js')
    if (existsSync(new URL('../manifest.config.ts', import.meta.url))) {
      const { generateManifest } = await import('@uni-helper/vite-plugin-uni-manifest')
      await generateManifest({ cwd: root, outDir: 'src', indent: '\t', insertFinalNewline: true })
    }
    const cliArgs = [...(mode === 'build' ? ['build'] : []), '--platform', platform, ...options]
    const child = spawn(process.execPath, [cli, ...cliArgs], {
      cwd: root,
      env: {
        ...process.env,
        UNI_INPUT_DIR: fileURLToPath(new URL('../src', import.meta.url)),
        // App 的 CLI 在读取 Vite 配置之前决定渲染模式。
        ...((platform === 'app-android' || platform === 'app-ios') && { UNI_APP_X_VAPOR: 'true' }),
      },
      stdio: 'inherit',
      shell: false,
    })

    function forwardSignal(signal: NodeJS.Signals): void {
      if (!child.killed) child.kill(signal)
    }

    function onInterrupt(): void { forwardSignal('SIGINT') }
    function onTerminate(): void { forwardSignal('SIGTERM') }
    function cleanup(): void {
      process.off('SIGINT', onInterrupt)
      process.off('SIGTERM', onTerminate)
    }

    process.on('SIGINT', onInterrupt)
    process.on('SIGTERM', onTerminate)
    child.once('error', (error) => {
      cleanup()
      console.error(`Official uni CLI could not start: ${error.message}`)
      process.exitCode = 1
    })
    child.once('close', (code, signal) => {
      cleanup()
      process.exitCode = code ?? (signal ? 128 + constants.signals[signal] : 1)
    })
  } catch (error) {
    console.error(`Official uni CLI setup failed: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
