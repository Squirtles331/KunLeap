import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { localDevPlugin } from '../../../scripts/local-dev.ts'
import { names } from '../../../tests/wot-lab/catalog.ts'

const repository = 'https://gitee.com/songtonngxue/kun-lear'
const version = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).version

export default {
  lang: 'zh-CN',
  title: 'KunLeap 官方文档',
  description: '使用 uni-app x、Vue 3 与 Wot UI X 创建跨端应用，从本机示例到接口对接、组件验证和构建。',
  base: process.env.DOCS_BASE || '/',
  lastUpdated: false,
  vite: {
    plugins: [localDevPlugin({ docs: true })],
    server: { host: '127.0.0.1', cors: false },
  },
  themeConfig: {
    socialLinks: [{ icon: 'github', link: 'https://github.com/Squirtles331/KunLeap' }],
    logo: '/mark.svg',
    siteTitle: 'KunLeap',
    nav: [
      { text: '开发指南', link: '/guide', activeMatch: '^/(guide|start|templates|first-page|plugins|pages|network|platforms|privacy)' },
      { text: 'Wot UI X', link: '/wot', activeMatch: '^/(wot|components)' },
      { text: '常见问题', link: '/faq' },
      { text: 'v' + version, items: [
        { text: '更新日志', link: repository + '/blob/master/CHANGELOG.md' },
        { text: '版本升级', link: '/upgrade' },
        { text: '测试与排障', link: '/checks' },
      ] },
      { text: 'Gitee', link: repository },
    ],
    sidebar: [
      { text: '开始使用', items: [
        { text: '认识 KunLeap', link: '/guide' },
        { text: '快速开始', link: '/start' },
        { text: '选择模板与生成代码', link: '/templates' },
        { text: '实战 · 我的笔记', link: '/first-page' },
      ] },
      { text: '应用开发', items: [
        { text: '目录、环境与插件', link: '/plugins' },
        { text: '路由、分包与主题', link: '/pages' },
        { text: '请求、会话与 Mock', link: '/network' },
        { text: '多端运行与构建', link: '/platforms' },
        { text: '隐私说明模板', link: '/privacy' },
      ] },
      { text: 'Wot UI X', items: [
        { text: '接入指南', link: '/wot' },
        { text: '全部组件示例', link: '/components/all' },
        { text: '组件清单与运行结果', link: '/wot-inventory' },
        { text: '组件对接计划', link: '/wot-plan' },
        { text: '问题与复现', link: '/wot-issues' },
      ] },
      { text: '工程维护', items: [
        { text: '常见问题', link: '/faq' },
        { text: '测试与排障', link: '/checks' },
        { text: '升级与贡献', link: '/upgrade' },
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
    footer: { message: '基于 MIT 许可证开放源码', copyright: '© 2026 KunLeap contributors' },
  },
}
