import { lstatSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, stripVTControlCharacters } from 'node:util'

const platforms = ['h5', 'mp-weixin', 'app-android', 'app-ios']
const defaultRoot = fileURLToPath(new URL('../dist/build', import.meta.url))
const usage = 'node scripts/verify-builds.ts [h5|mp-weixin|app-android|app-ios] [--dir <output>] [--since <epoch-ms>] [--local-scripts] [--log <file> | --log-dir <directory>]'

type VerifyOptions = { since?: number; log?: string; localScripts?: boolean }
type Verification = { files: number; externalScripts: number }
type ObjectMap = Record<string, unknown>

function object(value: unknown, field: string): ObjectMap {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('缺少或错误的对象 ' + field)
  return value as ObjectMap
}

function requiredFile(path: string, since?: number): Buffer {
  const info = lstatSync(path, { throwIfNoEntry: false })
  if (!info?.isFile() || info.size === 0) throw new Error('缺失或为空的文件 ' + path)
  if (since != null && info.mtimeMs < since) throw new Error('文件早于本次构建 ' + path)
  return readFileSync(path)
}

// 只接受单端构建日志。部分 DCloud 插件即使输出 ERROR 也会继续输出 DONE。
function verifyLog(platform: string, path: string, since?: number): void {
  const bytes = requiredFile(path, since)
  const text = bytes.toString(bytes[0] === 255 && bytes[1] === 254 ? 'utf16le' : 'utf8')
  const log = stripVTControlCharacters(text).replaceAll('\u200B', '').replaceAll('\uFEFF', '')
  const error = /\[(?:error|fatal)\]|^\s*(?:error|fatal)\b|\b(?:error|fatal|syntaxerror|typeerror|referenceerror)\s*[:：]|\berror (?:TS\d+|during build|in )|\bbuild failed\b|^npm (?:ERR!|error)|编译失败|构建失败|错误[:：]/i
  const line = log.split(/\r?\n/).findIndex(value => error.test(value))
  if (line >= 0) throw new Error('构建日志包含错误，请检查第 ' + (line + 1) + ' 行')
  const target = /(?:build:|\buni\.ts\s+build\s+|(?:--platform|-p)[=\s]+)(h5|mp-weixin|app-android|app-ios)\b/g
  for (const match of log.matchAll(target)) {
    if (match[1] !== platform) throw new Error('构建日志平台不匹配')
  }
  if (platform.startsWith('app-') && /Compiler version:.*VDOM/i.test(log)) throw new Error('App 日志显示 VDOM')
  if (!/\bDONE\s+Build complete\b|编译成功/i.test(log)) throw new Error('日志缺少构建完成标记')
}

export function verifyBuild(platform: string, directory: string, options: VerifyOptions = {}): Verification {
  if (!platforms.includes(platform)) throw new Error(usage)
  if (options.log != null) verifyLog(platform, options.log, options.since)
  const files = new Set<string>()
  let externalScripts = 0

  function read(name: string): string {
    // 路径取自编译结果，禁止越过输出目录或沿嵌套链接读取其他文件。
    const parts = name.split('/')
    if (parts.some(part => !/^[a-zA-Z0-9_@.+-]+$/.test(part) || part === '.' || part === '..')) {
      throw new Error('产物包含不安全的资源路径')
    }
    let parent = directory
    for (const part of parts.slice(0, -1)) {
      parent = join(parent, part)
      if (!lstatSync(parent, { throwIfNoEntry: false })?.isDirectory()) throw new Error('缺少资源目录 ' + parent)
    }
    const content = requiredFile(join(directory, name), options.since).toString('utf8')
    if (!content.trim()) throw new Error('文件内容为空 ' + name)
    files.add(name)
    return content
  }
  function json(name: string): ObjectMap {
    const text = read(name)
    try {
      return object(JSON.parse(text), name)
    } catch {
      throw new Error('无效的 JSON 文件 ' + name)
    }
  }

  if (platform === 'h5') {
    const html = read('index.html').replaceAll(/<!--[\s\S]*?-->/g, '')
    let entry = false
    for (const [tag, rawName] of html.matchAll(/<(script|link)\b[^>]*>/gi)) {
      const script = rawName?.toLowerCase() === 'script'
      if (!script && !/\srel=["']stylesheet["']/i.test(tag)) continue
      const url = (script ? /\ssrc=["']([^"']+)["']/i : /\shref=["']([^"']+)["']/i).exec(tag)?.[1]
      if (!url) continue
      if (/^(?:https?:)?\/\//i.test(url)) {
        if (script) externalScripts++
        continue
      }
      const resource = url.replace(/[?#].*$/, '').replace(/^\.?\//, '')
      read(resource)
      if (script && /\stype=["']module["']/i.test(tag) && /\.m?js$/.test(resource)) entry = true
    }
    if (!entry) throw new Error('H5 缺少本地模块入口')
    if (options.localScripts && externalScripts > 0) throw new Error('H5 含外部脚本，请核对脚本来源')
  } else if (platform === 'mp-weixin') {
    read('app.js')
    const app = json('app.json')
    const pages = new Set<string>()
    function checkPages(paths: unknown, prefix: string): void {
      if (!Array.isArray(paths) || paths.length === 0) throw new Error('微信页面清单无效')
      for (const name of paths) {
        if (typeof name !== 'string' || name.length === 0) throw new Error('微信页面路径无效')
        const page = prefix + name
        if (pages.has(page)) throw new Error('微信页面重复注册')
        pages.add(page)
        read(page + '.js')
        read(page + '.wxml')
        json(page + '.json')
      }
    }
    checkPages(app.pages, '')
    const groups = app.subPackages ?? app.subpackages ?? []
    if (!Array.isArray(groups)) throw new TypeError('微信分包清单无效')
    for (const value of groups) {
      const group = object(value, 'subPackages')
      if (typeof group.root !== 'string' || group.root.length === 0) throw new Error('微信分包路径无效')
      checkPages(group.pages, group.root.replace(/\/$/, '') + '/')
    }
  } else {
    const manifest = json('manifest.json')
    if (object(manifest['uni-app-x'], 'uni-app-x').vapor !== true) throw new Error('App 未启用 Vapor')
    const distribute = object(object(manifest[platform], platform).distribute, 'distribute')
    const modules = object(distribute.modules, 'modules')
    read('app-config.js')
    const service = read('app-service.js')
    // 模板可能没有文件面板，只在编译产物引用相应能力时要求自动裁剪的模块。
    object(modules['uni-network'], 'uni-network')
    if (/\bgetFileSystemManager\b/.test(service)) object(modules['uni-fileSystemManager'], 'uni-fileSystemManager')
    if (/\bchooseFile\b/.test(service)) object(modules['uni-media'], 'uni-media')
  }
  return { files: files.size, externalScripts }
}

function main(): void {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      dir: { type: 'string' }, since: { type: 'string' }, log: { type: 'string' },
      'log-dir': { type: 'string' }, 'local-scripts': { type: 'boolean' }, help: { type: 'boolean' },
    },
  })
  if (values.help) {
    process.stdout.write(usage + '\n')
    return
  }
  const [platform] = positionals
  const logDir = values['log-dir']
  if (positionals.length > 1 || (platform != null && !platforms.includes(platform)) ||
    (values.log != null && (platform == null || logDir != null)) ||
    (values.since != null && !/^\d{13}$/.test(values.since)) ||
    values.dir === '' || values.log === '' || logDir === '') throw new Error(usage)
  const since = values.since == null ? undefined : Number(values.since)
  for (const target of platform == null ? platforms : [platform]) {
    const directory = platform == null ? resolve(values.dir ?? defaultRoot, target) : resolve(values.dir ?? join(defaultRoot, target))
    const log = logDir == null ? values.log : join(logDir, target + '.log')
    try {
      const result = verifyBuild(target, directory, { since, log, localScripts: values['local-scripts'] })
      process.stdout.write('[OK] ' + target + ' 必需文件 ' + result.files + '，日志 ' + (log ? 'OK' : 'NOT_RUN') +
        '，构建时间 ' + (since ? 'OK' : 'NOT_RUN') + '\n')
      if (result.externalScripts > 0) process.stdout.write('[WARN] H5 外部脚本 ' + result.externalScripts + ' 个，未联网核验\n')
    } catch (error) {
      process.stderr.write('[FAIL] ' + target + ' ' + (error instanceof Error ? error.message : '无法检查产物') + '\n')
      process.exitCode = 1
    }
  }
}

if (import.meta.main) {
  try { main() } catch {
    process.stderr.write(usage + '\n')
    process.exitCode = 1
  }
}
