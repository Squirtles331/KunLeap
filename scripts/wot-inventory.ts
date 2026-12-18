import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import ts from 'typescript'
import { parse } from 'vue/compiler-sfc'
import { examples } from '../tests/wot-lab/examples.ts'
import { renderExample } from '../tests/wot-lab/page.ts'

type Status = 'PASS' | 'FAIL' | 'NOT_RUN'
type Sample = { h5: Status; note: string }
type Component = { tag: string; name: string; uses: Map<string, number[]>; sample?: Sample }
type Inventory = { version: string; declared: number | null; files: number; entries: Component[] }

// 2.5.1 的官方导航有 84 个章节。组合组件使用同一章，避免拼出不存在的独立页面。
const chapters: Record<string, string> = {
  'avatar-group': 'avatar',
  'cell-group': 'cell',
  'checkbox-group': 'checkbox',
  col: 'layout',
  row: 'layout',
  'collapse-item': 'collapse',
  'drop-menu-item': 'drop-menu',
  'form-item': 'form',
  'grid-item': 'grid',
  'index-anchor': 'index-bar',
  'navbar-capsule': 'navbar',
  'portal-host': 'root-portal',
  'radio-group': 'radio',
  'sidebar-item': 'sidebar',
  step: 'steps',
  'sticky-box': 'sticky',
  'swiper-nav': 'swiper',
  tab: 'tabs',
  'tabbar-item': 'tabbar',
  'table-column': 'table',
}

export function guide(tag: string): string {
  const slug = tag.slice(3)
  return 'https://wot-ui.cn/x/component/' + (chapters[slug] ?? slug) + '.html'
}

const common = new Set([
  'wd-form', 'wd-form-item', 'wd-search', 'wd-checkbox', 'wd-checkbox-group', 'wd-input-number',
  'wd-picker', 'wd-picker-view', 'wd-calendar', 'wd-calendar-view', 'wd-datetime-picker',
  'wd-datetime-picker-view', 'wd-dialog', 'wd-toast', 'wd-empty', 'wd-skeleton', 'wd-loadmore',
  'wd-pagination', 'wd-tabs', 'wd-tab', 'wd-tag', 'wd-badge', 'wd-upload', 'wd-image-preview',
])

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('预期为 JSON 对象')
  return value as Record<string, unknown>
}

function json(file: string): Record<string, unknown> {
  return record(JSON.parse(readFileSync(file, 'utf8')))
}

// easycom 的公开标签来自 global.d.ts，模块入口 index.ts 只显式导出部分 .vue。
function readComponents(directory: string): Map<string, Component> {
  const source = ts.createSourceFile('global.d.ts', readFileSync(join(directory, 'global.d.ts'), 'utf8'), ts.ScriptTarget.Latest)
  const entries = new Map<string, Component>()
  function visit(node: ts.Node): void {
    if (!ts.isInterfaceDeclaration(node) || node.name.text !== 'GlobalComponents') {
      ts.forEachChild(node, visit)
      return
    }
    for (const member of node.members) {
      const name = member.name?.getText(source)
      if (!name || !/^Wd[A-Z]\w*$/.test(name)) throw new Error('无法识别 Wot 全局组件声明')
      const tag = name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()).slice(1)
      const file = 'components/' + tag + '/' + tag + '.vue'
      if (!member.getText(source).includes('./' + file) || !existsSync(join(directory, file))) throw new Error('缺少对应组件源码 ' + file)
      if (entries.has(tag)) throw new Error('全局组件重复 ' + tag)
      entries.set(tag, { name, tag, uses: new Map() })
    }
  }
  visit(source)
  if (entries.size === 0) throw new Error('未读取到 Wot 全局组件')
  for (const folder of readdirSync(join(directory, 'components'), { withFileTypes: true })) {
    if (folder.isDirectory() && folder.name.startsWith('wd-') && !entries.has(folder.name)
      && existsSync(join(directory, 'components', folder.name, folder.name + '.vue'))) {
      throw new Error('请核对未声明的组件目录 ' + folder.name)
    }
  }
  return entries
}

function templateTags(source: string, file: string): { tag: string; line: number }[] {
  const { descriptor, errors } = parse(source, { filename: file })
  if (errors.length) throw new Error(file + ' 模板解析失败 ' + String(errors[0]))
  const template = descriptor.template
  if (!template) return []
  if (template.src || !template.ast || (template.lang && template.lang !== 'html')) throw new Error('请核对非内联 HTML 模板 ' + file)
  const nodes = template.ast.children.slice()
  const tags = []
  for (const node of nodes) {
    if (node.type !== 1) continue // Vue NodeTypes.ELEMENT
    nodes.push(...node.children)
    if (node.tagType !== 1) continue // Vue ElementTypes.COMPONENT，跳过 v-pre 字面标签
    tags.push({ tag: node.tag, line: node.loc.start.line })
  }
  return tags
}

function scanTemplates(root: string, entries: Map<string, Component>): number {
  const aliases = new Map([...entries.values()].map(item => [item.name, item]))
  const files: string[] = []
  function collect(folder: string): void {
    for (const file of readdirSync(join(root, folder), { withFileTypes: true })) {
      const path = folder + '/' + file.name
      if (file.isDirectory() && !['node_modules', 'uni_modules', '.cache', 'dist', 'unpackage'].includes(file.name)) collect(path)
      if (file.isFile() && /\.u?vue$/.test(file.name)) files.push(path)
    }
  }
  collect('src')
  for (const file of files.sort()) {
    for (const { tag, line } of templateTags(readFileSync(join(root, file), 'utf8'), file)) {
      const item = entries.get(tag) ?? aliases.get(tag)
      if (!item) {
        if (tag.startsWith('wd-')) throw new Error('未声明的 Wot 组件 ' + tag + ' @ ' + file)
        continue
      }
      const lines = item.uses.get(file) ?? []
      lines.push(line)
      item.uses.set(file, lines)
    }
  }
  return files.length
}

function addSamples(file: string, version: string, entries: Map<string, Component>): void {
  if (!existsSync(file)) return
  const results = json(file)
  if (results.version !== version || results.mode !== 'H5 VDOM') throw new Error('隔离样例的版本或渲染模式不匹配')
  for (const [tag, data] of Object.entries(record(results.components))) {
    const item = entries.get(tag)
    if (!item?.sample) throw new Error('隔离样例结果没有对应的示例页面 ' + tag)
    const row = record(data)
    const { h5, note = '' } = row
    if ((h5 !== 'PASS' && h5 !== 'FAIL' && h5 !== 'NOT_RUN') || typeof note !== 'string'
      || ['mp-weixin', 'app-android', 'app-ios'].some(key => row[key] !== 'NOT_RUN')) {
      throw new Error('请核对样例状态和平台说明 ' + tag)
    }
    item.sample = { h5, note }
  }
}

function labPages(): Map<string, string> {
  return new Map(Object.keys(examples).map(tag => [tag, renderExample(tag)]))
}

export function scanWot(root: string, pages = labPages()): Inventory {
  const directory = join(root, 'node_modules/@wot-ui/x')
  const { version } = json(join(directory, 'package.json'))
  const dependencies = record(json(join(root, 'package.json')).dependencies)
  if (typeof version !== 'string' || version !== dependencies['@wot-ui/x']) throw new Error('请核对 @wot-ui/x 安装版本')
  const easycom = record(json(join(root, 'src/pages.json')).easycom)
  if (record(easycom.custom)['^wd-(.*)'] !== '@wot-ui/x/components/wd-$1/wd-$1.vue') throw new Error('请核对 easycom 映射')
  const declared = /提供\s*(\d+)\s*个公开组件/.exec(readFileSync(join(directory, 'readme.md'), 'utf8'))?.[1]
  const entries = readComponents(directory)
  const files = scanTemplates(root, entries)
  // 独立确认页面模板实际包含对应标签。只有结果文件能把 NOT_RUN 改为实测状态。
  for (const [tag, page] of pages) {
    const item = entries.get(tag)
    if (!item || !templateTags(page, tag + '.uvue').some(node => node.tag === tag)) {
      throw new Error('隔离样例缺少目标组件或标签未知 ' + tag)
    }
    item.sample = { h5: 'NOT_RUN', note: '' }
  }
  addSamples(join(root, 'docs/site/wot-results.json'), version, entries)
  return { version, declared: declared ? Number(declared) : null, files, entries: [...entries.keys()].sort().map(tag => entries.get(tag)!) }
}

function count(item: Component): number {
  return [...item.uses.values()].reduce((sum, lines) => sum + lines.length, 0)
}

function inlineCode(value: string): string {
  return '`' + value.replaceAll('`', 'ˋ').replace(/\s+/g, ' ') + '`'
}

export function renderWot({ version, declared, entries }: Inventory): string {
  const used = entries.filter(item => item.uses.size)
  const usedFiles = new Set(used.flatMap(item => [...item.uses.keys()])).size
  const occurrences = used.reduce((sum, item) => sum + count(item), 0)
  const samples = entries.filter(item => item.sample)
  const passed = samples.filter(item => item.sample?.h5 === 'PASS').length
  const failed = samples.filter(item => item.sample?.h5 === 'FAIL').length
  const topics = new Set(entries.map(item => guide(item.tag))).size
  const lines = [
    '# Wot UI X 组件清单',
    '',
    '<!-- 由 scripts/wot-inventory.ts 生成，请勿手工维护统计数据。 -->',
    '',
    '本项目使用 `@wot-ui/x@' + version + '`。点击组件标签查看[官方文档](https://wot-ui.cn/x/guide/quick-use.html)。' +
    entries.length + ' 个标签对应 ' + topics + ' 篇组件文档，组合组件共用同一篇。接入前可先查看[已知问题与处理方式](./wot-issues.md)。',
    '',
    '## 接入概况',
    '',
    '- **业务模板**　' + usedFiles + ' 个源文件直接使用 Wot，共 ' + used.length + ' 种组件、' + occurrences + ' 处标签。点击次数可查看文件和行号。',
    '- **隔离样例**　' + samples.length + ' 项有独立页面。H5 VDOM 通过 ' + passed + ' 项、失败 ' + failed + ' 项、未运行 ' + (entries.length - passed - failed) + ' 项。',
    '- **平台范围**　目标为 uni-app x Vapor。Vapor 验收以及微信小程序、Android、iOS 的组件运行状态均为 `NOT_RUN`。H5 结果仅覆盖对应的浏览器样例。',
    '',
    '在完整仓库运行 `npm run wot:dev` 后，点击「预览」打开本机隔离页面。`PASS`、`FAIL`、`NOT_RUN` 分别表示给定样例通过、失败和未运行。有链接的状态可查看检查项，缺少记录时保留 `NOT_RUN`。',
    '',
  ]
  if (declared !== null && declared !== entries.length) {
    lines.push('包内 README 标注 ' + declared + ' 个公开组件。此处以 `global.d.ts` 的 ' + entries.length +
      ' 个全局声明及逐一匹配的 `components/wd-*/wd-*.vue` 源文件为准。', '')
  }
  const groups = [
    { title: 'P0 · 业务已使用，优先回归', list: used },
    { title: 'P1 · 表单、列表与反馈候选', list: entries.filter(item => !item.uses.size && common.has(item.tag)) },
    { title: 'P2 · 其余组件，按场景选用', list: entries.filter(item => !item.uses.size && !common.has(item.tag)) },
  ]
  for (const group of groups) {
    lines.push('## ' + group.title + '（' + group.list.length + '）', '')
    const showUses = group.list === used
    lines.push('| 组件文档 | ' + (showUses ? '业务入口 | ' : '') + '隔离样例 | H5 VDOM |',
      '| --- | ' + (showUses ? '--- | ' : '') + '--- | --- |')
    for (const item of group.list) {
      const { tag, sample } = item
      const link = '[`' + tag + '`](' + guide(tag) + ')'
      const usage = showUses ? '[' + count(item) + ' 处](#' + tag + ') | ' : ''
      const demo = sample ? '[预览](http://127.0.0.1:5491/#/pages/' + tag + '/' + tag + ')' : '无记录'
      const status = inlineCode(sample?.h5 ?? 'NOT_RUN')
      const result = sample?.note.trim() ? '[' + status + '](#sample-' + tag + ')' : status
      lines.push('| ' + link + ' | ' + usage + demo + ' | ' + result + ' |')
    }
    lines.push('')
  }
  if (samples.some(item => item.sample?.note.trim())) {
    lines.push('## 样例验证说明', '')
    for (const { tag, sample } of samples) {
      const note = sample?.note.trim()
      if (note) lines.push('- <span id="sample-' + tag + '"></span>`' + tag + '`　' + inlineCode(note))
    }
    lines.push('')
  }
  if (used.length) lines.push('## 业务使用位置', '', '路径相对于仓库根目录，数字为标签起始行。', '')
  for (const item of used) {
    lines.push('### ' + item.tag, '')
    for (const [file, positions] of item.uses) {
      lines.push('- ' + inlineCode(file) + '　' + positions.slice().sort((a, b) => a - b).join('、'))
    }
    lines.push('')
  }
  lines.push('## 如何更新', '',
    '扫描 `src` 下的 `.uvue` 和 `.vue` 文件，按 Vue 模板语法树统计直接标签。每个标签在源码中只计一次，包含条件编译分支。循环渲染次数、注释、普通文本、依赖内部组件和动态组件均不计入。',
    '',
    '示例页面来自 `tests/wot-lab`。调整示例或更换依赖后，先按[检查指南](./checks.md)准备浏览器环境，运行 `npm run test:wot` 更新 `docs/site/wot-results.json`。', '',
    '业务模板或样例结果有变动时，在根目录重新生成清单。检查模式只比较当前文件，不启动浏览器。', '',
    '```sh', 'npm run wot:inventory', 'npm run wot:inventory -- --check', '```', '')
  return lines.join('\n')
}

export function updateWot(root: string, check: boolean, pages = labPages()): void {
  const file = join(root, 'docs/site/wot-inventory.md')
  const markdown = renderWot(scanWot(root, pages))
  if (!check) {
    writeFileSync(file, markdown)
  } else if (!existsSync(file) || readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== markdown) {
    throw new Error('Wot 清单已过期，请运行 node scripts/wot-inventory.ts')
  }
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { check: { type: 'boolean', default: false } } })
  updateWot(fileURLToPath(new URL('../', import.meta.url)), values.check)
  process.stdout.write(values.check ? 'Wot 组件清单已同步\n' : '已更新 docs/site/wot-inventory.md\n')
}
