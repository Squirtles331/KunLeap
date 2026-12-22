import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { renderWot, scanWot, updateWot } from '../../scripts/wot-inventory.ts'

const pages = new Map([
  ['wd-button', '<template><wd-button /></template>'],
  ['wd-tab', '<template><wd-tab /></template>'],
])

function fixture(context: TestContext) {
  const prefix = join(tmpdir(), 'kunleap-wot-test-')
  const root = mkdtempSync(prefix)
  context.after(() => {
    assert.ok(root.startsWith(prefix))
    rmSync(root, { recursive: true })
  })
  const directory = join(root, 'node_modules/@wot-ui/x')
  const source = join(root, 'src/pages/list.uvue')
  const markdown = join(root, 'docs/site/wot-inventory.md')
  const results = join(root, 'docs/site/wot-results.json')
  const version = '2.5.1'
  const mode = 'H5 VDOM'
  const samples = { version, mode, components: { 'wd-button': {
    h5: 'PASS', 'mp-weixin': 'NOT_RUN', 'app-android': 'NOT_RUN', 'app-ios': 'NOT_RUN', note: '检查点击回调',
  } } }
  for (const path of ['src/pages', 'src/node_modules/demo', 'src/uni_modules/demo', 'docs/site']) {
    mkdirSync(join(root, path), { recursive: true })
  }
  const declarations = ['wd-button', 'wd-cell-group', 'wd-col', 'wd-form', 'wd-tab'].map(tag => {
    const folder = join(directory, 'components', tag)
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, tag + '.vue'), '<template><wd-col /></template>')
    const name = tag.split('-').map(part => part[0]!.toUpperCase() + part.slice(1)).join('')
    return name + ": typeof import('./components/" + tag + '/' + tag + ".vue')['default']"
  })
  writeFileSync(join(directory, 'global.d.ts'), 'interface GlobalComponents {\n' + declarations.join('\n') + '\n}')
  writeFileSync(join(directory, 'readme.md'), '提供 4 个公开组件')
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ version }))
  writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { '@wot-ui/x': version } }))
  writeFileSync(join(root, 'src/pages.json'), JSON.stringify({ easycom: {
    custom: { '^wd-(.*)': '@wot-ui/x/components/wd-$1/wd-$1.vue' },
  } }))
  writeFileSync(source, '<template><wd-button /></template>')
  return { root, directory, source, markdown, results, samples }
}

test('only Vue template elements count, across nested slots and conditional branches', context => {
  const { root, source } = fixture(context)
  writeFileSync(source, [
    '<script setup lang="ts">const help = "<wd-col />"</script>',
    '<template>',
    '  <!-- <wd-form /> -->',
    '  <text title="<wd-col>">&lt;wd-form&gt; {{ "<wd-tab>" }}</text>',
    '  <view v-pre><wd-col /></view>',
    '  <wd-cell-group>',
    '    <template #default><wd-button v-for="i in 8" :key="i" /></template>',
    '  </wd-cell-group>',
    '  <!-- #ifdef APP -->',
    '  <WdButton />',
    '  <!-- #endif -->',
    '</template>',
  ].join('\n'))
  for (const file of ['src/node_modules/demo/a.vue', 'src/uni_modules/demo/b.uvue', 'src/sample.txt']) {
    writeFileSync(join(root, file), '<template><wd-col /></template>')
  }
  writeFileSync(join(root, 'src/card.vue'), '<template><wd-cell-group /></template>')
  const inventory = scanWot(root, pages)
  assert.equal(inventory.files, 2)
  assert.equal(inventory.entries.length, 5)
  const button = inventory.entries.find(item => item.tag === 'wd-button')
  assert.deepEqual(button?.uses.get('src/pages/list.uvue')?.slice().sort((a, b) => a - b), [7, 10])
  assert.equal(inventory.entries.find(item => item.tag === 'wd-col')?.uses.size, 0)
  const text = renderWot(inventory)
  assert.match(text, /2 种组件、4 处标签/)
  assert.match(text, /src\/pages\/list\.uvue`\s+7、10/)
  assert.match(text, /README 标注 4 个/)
  assert.match(text, /未运行 5 项/)
  assert.equal(text.match(/\[预览\]/g)?.length, 2)
  for (const slug of ['layout', 'cell', 'tabs']) assert.ok(text.includes('/x/component/' + slug + '.html'))
  assert.ok(!text.includes('/x/component/cell-group.html'))
})

test('lab samples stay independent of business use and must match the package and target platforms', context => {
  const { root, results, samples } = fixture(context)
  const button = samples.components['wd-button']
  assert.throws(() => scanWot(root, new Map([['wd-button', '<template><!-- <wd-button /> --></template>']])), /缺少目标组件/)
  writeFileSync(results, JSON.stringify({ ...samples, components: {
    ...samples.components,
    'wd-tab': { ...button, h5: 'FAIL', note: '未展开' },
  } }))
  const text = renderWot(scanWot(root, pages))
  assert.match(text, /1 种组件、1 处标签/)
  assert.match(text, /2 项有独立页面。H5 VDOM 通过 1 项、失败 1 项、未运行 3 项/)
  assert.match(text, /检查点击回调/)
  assert.ok(text.includes('[`PASS`](#sample-wd-button)'))
  assert.ok(text.includes('id="sample-wd-button"'))
  assert.ok(text.includes('[`FAIL`](#sample-wd-tab)'))
  assert.match(text, /#\/pages\/wd-tab\/wd-tab/)
  for (const bad of [
    { ...samples, version: '2.6.0' }, { ...samples, mode: 'Vapor' },
    { ...samples, components: { 'wd-missing': button } },
    { ...samples, components: { 'wd-tab': { ...button, h5: 'OK' } } },
    { ...samples, components: { 'wd-tab': { ...button, 'app-ios': 'PASS' } } },
  ]) {
    writeFileSync(results, JSON.stringify(bad))
    assert.throws(() => scanWot(root, pages), /隔离样例|样例状态/)
  }
})

test('check mode detects changed templates or lab evidence without overwriting the document', context => {
  const { root, source, markdown, results, samples } = fixture(context)
  assert.throws(() => updateWot(root, true, pages), /清单已过期/)
  updateWot(root, false, pages)
  const original = readFileSync(markdown, 'utf8').replaceAll('\n', '\r\n')
  writeFileSync(markdown, original)
  updateWot(root, true, pages)
  writeFileSync(source, '<template><wd-form /></template>')
  assert.throws(() => updateWot(root, true, pages), /清单已过期/)
  assert.equal(readFileSync(markdown, 'utf8'), original)
  updateWot(root, false, pages)
  writeFileSync(results, JSON.stringify(samples))
  assert.throws(() => updateWot(root, true, pages), /清单已过期/)
})

test('invalid markup, unknown Wot elements and missing component files stop generation', context => {
  const { root, directory, source } = fixture(context)
  writeFileSync(source, '<template><wd-missing /></template>')
  assert.throws(() => scanWot(root, pages), /未声明的 Wot 组件/)
  writeFileSync(source, '<template><wd-tab></template>')
  assert.throws(() => scanWot(root, pages), /模板解析失败/)
  writeFileSync(source, '<template><wd-button /></template>')
  rmSync(join(directory, 'components/wd-form/wd-form.vue'))
  assert.throws(() => scanWot(root, pages), /缺少对应组件源码/)
})

test('app and starters resolve every public Wot tag without private component mappings', () => {
  const { entries } = scanWot(process.cwd())
  const tags = entries.map(entry => entry.tag)
  for (const root of ['.', 'templates/clean', 'templates/basic', 'templates/standard']) {
    const file = join(root, 'src/pages.json')
    const config: { easycom: { custom: Record<string, string> } } = JSON.parse(readFileSync(file, 'utf8'))
    assert.deepEqual(Object.keys(config.easycom.custom).filter(key => key.startsWith('^wd-')), ['^wd-(.*)'])
    for (const tag of tags) {
      const match = Object.entries(config.easycom.custom).find(([pattern]) => new RegExp(pattern).test(tag))
      assert.ok(match, file + ' 未匹配 ' + tag)
      const source = tag.replace(new RegExp(match[0]), match[1])
      assert.ok(readFileSync(join('node_modules', source), 'utf8').length > 0, file + ' ' + tag)
    }
  }
})

test('Wot internal tags no longer collide with the public easycom pattern', () => {
  const folder = join('node_modules', '@wot-ui/x/components')
  for (const name of ['wd-keyboard', 'wd-table', 'wd-rich-text']) {
    const source = readFileSync(join(folder, name, name + '.vue'), 'utf8')
    assert.doesNotMatch(source, /<wd-(?:key|table-header|rich-text-(?:node|run|media|table))\b/)
  }
})
