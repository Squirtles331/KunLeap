import { guide, scanWot } from '../../../scripts/wot-inventory.ts'
import { renderExample } from '../../../tests/wot-lab/page.ts'
import { groups, scenarios } from '../../../tests/wot-lab/catalog.ts'

import { display } from './use-display'
import { fields } from './use-fields'
import { navigation } from './use-navigation'
import { feedback } from './use-feedback'

// 每个标签只分到一组。新增或移除组件时让文档构建指出缺口。
export default {
  watch: ['./use-*.ts', '../wot-results.json', '../wot-inventory.md', '../../../tests/wot-lab/*.ts'],
  paths() {
    const { version, entries } = scanWot(process.cwd())
    const remaining = new Map(entries.map(entry => [entry.tag, entry]))
    const tips = new Map(Object.entries({ ...display, ...fields, ...navigation, ...feedback }))
    const pages: { params: { tag: string }, content: string }[] = []
    const list = [
      '# 全部组件示例',
      '按用途查找 Wot UI X ' + version + ' 的 ' + entries.length + ' 个组件。点击名称查看实际运行的页面源码、检查项和业务引用。',
      '在完整仓库运行 `npm run qa:setup` 和 `npm run wot:dev`，就能从示例页跳转到本机交互预览。详见[接入指南](../wot.md)和[已知问题](../wot-issues.md)。',
    ]
    list.push('## 按功能体验')
    for (const scene of scenarios) {
      const [first] = scene.tags
      if (scene.tags.some(tag => !remaining.has(tag))) throw new Error('场景引用未知组件 ' + scene.title)
      list.push('**[' + scene.title + '](./' + first + '.md)**　' + scene.goal)
    }
    for (const [group, labels] of Object.entries(groups)) {
      list.push('## ' + group)
      const rows = ['| 组件 | 标签 | 业务引用 | H5 样例 |', '| --- | --- | --- | --- |']
      const pairs = labels.split(' ')
      for (let i = 0; i < pairs.length; i += 2) {
        const tag = 'wd-' + pairs[i]
        const name = pairs[i + 1]
        const entry = remaining.get(tag)
        if (!entry || !name || !entry.sample) throw new Error('请检查示例分组及源码 ' + tag)
        remaining.delete(tag)
        const status = entry.sample.h5
        const usage = [...entry.uses].map(([file, lines]) =>
          '- [`' + file + '`](https://github.com/Squirtles331/KunLeap/blob/master/' + file + '#L' + lines[0] + ') · 第 ' + lines.join('、') + ' 行')
        rows.push('| [' + name + '](./' + tag + '.md) | `' + tag + '` | ' + (usage.length ? usage.length + ' 个文件' : '仅示例') + ' | ' + status + ' |')
        const scene = scenarios.find(item => item.tags.includes(tag))
        const tip = tips.get(tag)
        if (!scene && !tip) throw new Error('组件缺少使用场景 ' + tag)
        if (!scene) tips.delete(tag)
        const content = [
          '# ' + name + ' ' + tag,
          '[全部示例](./all.md) / ' + group + '　·　[Wot UI X API](' + guide(tag) + ')',
          ...(scene ? [
            '## ' + scene.title,
            scene.reason,
            '**试一试**　' + scene.steps,
            '同一流程用到的组件　' + scene.tags.map(item => item === tag ? name : '[' + item + '](./' + item + '.md)').join(' · '),
          ] : ['## 适用场景', tip]),
          '## 运行结果',
          '**H5 VDOM · ' + status + '**　' + (entry.sample.note ? '`' + entry.sample.note.replaceAll('`', 'ˋ') + '`' : '未记录检查项'),
          '先在仓库根目录运行 `npm run wot:dev`，再[打开本机示例](http://127.0.0.1:5491/#/pages/' + tag + '/' + tag + ')。微信、Android 和 iOS 的组件交互尚未验证。',
          '## 示例源码',
          '此页使用实验室的 easycom 配置和本地素材，完整环境见[接入指南](../wot.md)。',
          '```vue\n' + renderExample(tag).trimEnd() + '\n```',
          '## 业务引用',
          usage.join('\n') || '当前只在组件实验室使用。可在[组件对接计划](../wot-plan.md)查看适用场景和接入条件。',
          '[检查全部组件](../wot-inventory.md) · [已知问题与复现](../wot-issues.md)',
        ].join('\n\n')
        pages.push({ params: { tag }, content })
      }
      list.push(rows.join('\n'))
    }
    if (tips.size) throw new Error('场景重复或标签已变更 ' + [...tips.keys()].join(', '))
    if (remaining.size) throw new Error('组件缺少分类 ' + [...remaining.keys()].join(', '))
    pages.push({ params: { tag: 'all' }, content: list.join('\n\n') })
    return pages
  },
}
