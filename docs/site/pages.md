# 路由、分包与主题

## 注册一个分包页面

鲲鹏用 `src/pages.json` 管理页面、分包和 Tab。假设要把收件箱放进笔记分包，在工程根目录执行以下命令。

```sh
npm run generate -- list inbox --subpackage notes --title "收件箱"
npm run routes -- --check
```

生成器会创建 `src/subpackages/notes/inbox.uvue`，在 `subpackages/notes` 分包下登记相对路径 `inbox`。在首页的脚本中引入导航方法。

```ts
import { navigate } from '../../config/navigation'

function openInbox(): void {
  navigate('/subpackages/notes/inbox')
}
```

在首页模板里放一个入口。

```vue
<wd-button text="打开收件箱" @click="openInbox" />
```

`navigate` 会从路由表判断目标是否为 Tab，并在跳转期间忽略重复点击。普通页面的参数值需用 `encodeURIComponent` 编码。Tab 地址不能带查询参数。

## 调试已有路由

在任何模板执行 `npm run routes` 都能看到路径、标题、所属分包和中间件。完整仓库、Standard 和 Enterprise 还提供 H5 开发工具。在带顶栏的页面按 `Ctrl+K` 或 `⌘K`，输入页面标题或路径，按回车打开。

例如，搜索「事项详情」会先打开列表，选中事项后再进入详情。这样可以从列表取得真实的事项编号。要调整登录后返回的页面，请核对 `src/pages/login/target.ts` 允许的目标和参数。受保护页面在冷启动时仍需等待会话恢复。

## 组织页面和布局

| 要修改的内容 | 从哪里入手 |
| --- | --- |
| 页面参数和生命周期 | `src/pages` 或 `src/subpackages` 下的页面入口 |
| 单页使用的筛选和表单 | 该页的 `components` 目录，例如 `src/subpackages/task/components/TaskEditor.uvue` |
| 跨页使用的日程和统计 | `src/components` 下的业务组件 |
| 公共顶栏、内容区和主题 | `src/layouts/default.uvue` |

长页面在 App 端用顶层 `scroll-view` 承载滚动内容。页面隐藏时停止计时器和不再需要的请求。可以参考 `src/pages/tasks/useTaskList.ts` 里处理过期响应的方式。

## 切换主题与语言

在「个人中心」切换深浅色，返回工作台检查卡片、文字和空状态。布局通过 `wd-config-provider` 向 Wot UI X 提供主题，业务样式复用 `--kl-brand`、`--kl-panel` 和 `--kl-ink`。H5 还可以跟随浏览器主题。

中英文切换由 `src/locale/demo-language.ts` 同步组件语言与导航标签。新增页面时，记得同时检查 Tab 名称、按钮和错误提示。组件用法见 [Wot UI X 接入指南](./wot.md)。
