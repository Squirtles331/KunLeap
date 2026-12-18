import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { describeRoutes } from '../src/config/route-list.ts'
import type { RouteConfig } from '../src/config/route-list.ts'

const pageName = /^[\w-]+(?:\/[\w-]+)+$/
const iconName = /^(?:[\w-]+\/)*[\w.-]+\.\w+$/

export function routeErrors(config: RouteConfig, present: (path: string) => boolean): string[] {
  const errors: string[] = []
  if (!Array.isArray(config.pages)) throw new TypeError('pages 必须是数组')
  if (config.pages.length === 0) errors.push('需要首页')
  if (config.subPackages && config.subpackages) errors.push('分包配置只能使用一种键名')
  const seen = new Set<string>()
  const groups = new Set<string>()
  for (const group of config.subPackages ?? config.subpackages ?? []) {
    const root = group.root.replace(/\/$/, '')
    if (!pageName.test(root + '/page') || !group.pages.length) errors.push('检查分包 ' + group.root)
    if (groups.has(root.toLowerCase())) errors.push('重复分包 ' + group.root)
    groups.add(root.toLowerCase())
  }
  for (const item of describeRoutes(config)) {
    const path = item.path.slice(1)
    if (!pageName.test(path) || !present('src/' + path + '.uvue')) errors.push('检查页面 ' + path)
    if (seen.has(path.toLowerCase())) errors.push('重复路由 ' + path)
    seen.add(path.toLowerCase())
    if (!Array.isArray(item.middleware) || item.middleware.some(name => typeof name !== 'string')) throw new TypeError('middleware 必须是字符串数组')
    for (const name of item.middleware) {
      if (!/^[\w-]+$/.test(name) || !present('src/middleware/' + name + '.ts')) errors.push('检查中间件 ' + name)
    }
  }
  const tabs = new Set<string>()
  for (const tab of config.tabBar?.list ?? []) {
    if (tabs.has(tab.pagePath)) errors.push('重复 Tab ' + tab.pagePath)
    tabs.add(tab.pagePath)
    if (!config.pages.some(page => page.path === tab.pagePath)) errors.push('Tab 必须指向主包 ' + tab.pagePath)
    for (const icon of [tab.iconPath, tab.selectedIconPath]) {
      if (icon && (!iconName.test(icon) || !present('src/' + icon))) errors.push('检查图标 ' + icon)
    }
  }
  return errors
}

// Windows 也检查实际大小写，避免到 Linux 才发现注册的文件名不匹配。
export function routeFileExists(root: string, relative: string): boolean {
  let directory = root
  for (const part of relative.split('/')) {
    if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory() || !readdirSync(directory).includes(part)) return false
    directory = join(directory, part)
  }
  return lstatSync(directory, { throwIfNoEntry: false })?.isFile() === true
}

function run(): void {
  const { values } = parseArgs({
    options: { json: { type: 'boolean' }, check: { type: 'boolean' }, help: { type: 'boolean' } },
  })
  if (values.help) {
    process.stdout.write('npm run routes [-- --json | --check]\n')
    return
  }
  const root = fileURLToPath(new URL('../', import.meta.url))
  let routes: ReturnType<typeof describeRoutes> = []
  let errors: string[]
  try {
    const config: RouteConfig = JSON.parse(readFileSync(join(root, 'src/pages.json'), 'utf8'))
    errors = routeErrors(config, file => routeFileExists(root, file))
    routes = describeRoutes(config)
  } catch {
    errors = ['无法读取 src/pages.json，请检查文件格式及路由结构']
  }
  if (values.json) process.stdout.write(JSON.stringify({ routes, errors }, null, 2) + '\n')
  else {
    if (!values.check) {
      for (const item of routes) {
        const kind = item.tab ? 'tab' : item.group ? 'sub' : 'main'
        const guards = item.middleware.length ? ' [' + item.middleware.join(', ') + ']' : ''
        process.stdout.write(kind.padEnd(6) + item.path.padEnd(45) + ' ' + item.title + guards + '\n')
      }
    }
    for (const error of errors) process.stderr.write('[FAIL] ' + error + '\n')
    if (!errors.length) process.stdout.write('[OK] 已核对 ' + routes.length + ' 条路由\n')
  }
  if (errors.length) process.exitCode = 1
}

if (import.meta.main) run()
