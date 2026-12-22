import { readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { localDevPlugin } from '../../../scripts/local-dev.ts'
import { names } from '../../../tests/wot-lab/catalog.ts'

const repository = 'https://gitee.com/songtonngxue/kun-lear'
const version = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).version
const base = process.env.DOCS_BASE || '/'

export default {
  lang: 'zh-CN',
  title: '鲲鹏官方文档',
  description: '鲲鹏是面向 uni-app x Vapor 的跨端开发框架。运行事项示例，创建独立工程，用 Wot UI X 编写页面并接入自己的服务。',
  base,
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: base + 'mark.svg' }]],
  lastUpdated: false,
  // 为已发布的书签保留跳转页，合并前的正文不再进入站内搜索。
  buildEnd({ outDir }: { outDir: string }) {
    const redirects = {
      guide: 'start',
      plugins: 'platforms',
      privacy: 'platforms',
      upgrade: 'checks',
      faq: 'checks',
      'wot-plan': 'wot',
    }
    for (const [from, to] of Object.entries(redirects)) {
      writeFileSync(join(outDir, from + '.html'), `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<title>鲲鹏官方文档</title>
<link rel="icon" href="./mark.svg">
<meta http-equiv="refresh" content="0;url=./${to}.html">
<a href="./${to}.html">前往合并后的文档</a>
</html>`)
    }
  },
  vite: {
    plugins: [localDevPlugin({ docs: true })],
    server: { host: '127.0.0.1', cors: false },
  },
  themeConfig: {
    socialLinks: [{ icon: 'github', link: 'https://github.com/Squirtles331/KunLeap' }],
    logo: '/mark.svg',
    siteTitle: '鲲鹏',
    nav: [
      { text: '开发指南', link: '/start', activeMatch: '^/(start|templates|first-page|pages|network|platforms)' },
      { text: '组件示例', link: '/components/all', activeMatch: '^/(wot|components)' },
      { text: '常见问题', link: '/checks' },
      { text: 'v' + version, link: repository + '/blob/master/CHANGELOG.md' },
      { text: 'Gitee', link: repository },
    ],
    sidebar: [
      { text: '开始使用', items: [
        { text: '快速开始', link: '/start' },
        { text: '模板与代码生成', link: '/templates' },
        { text: '实战 · 我的笔记', link: '/first-page' },
      ] },
      { text: '应用开发', items: [
        { text: '路由、分包与主题', link: '/pages' },
        { text: '请求、会话与 Mock', link: '/network' },
        { text: '配置与多端构建', link: '/platforms' },
        { text: '常见问题', link: '/checks' },
      ] },
      { text: 'Wot UI X', items: [
        { text: '接入指南', link: '/wot' },
        { text: '全部组件示例', link: '/components/all' },
        { text: '组件清单与运行结果', link: '/wot-inventory' },
        { text: '问题与复现', link: '/wot-issues' },
      ] },
    ],
    search: {
      provider: 'local',
      options: {
        // 本地搜索只读取物理 Markdown，动态示例页需单独提供索引。
        miniSearch: {
          _splitIntoSections(file: string) {
            const tag = basename(file, '.md')
            const name = names.get(tag)
            if (name) return [{ titles: [name + ' ' + tag], text: name + ' ' + tag }]
            return undefined
          },
        },
        translations: {
          button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
          modal: { displayDetails: '显示详情', resetButtonTitle: '清空', noResultsText: '没有找到相关内容', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } },
        },
      },
    },
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一页', next: '下一页' },
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',
    darkModeSwitchLabel: '切换主题',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    footer: { message: '鲲鹏采用 MIT 许可证开源' },
  },
}
