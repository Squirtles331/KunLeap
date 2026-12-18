# KunLeap 官方文档

KunLeap 是面向 uni-app x Vapor 的跨端应用模板。你可以在 Chrome 里体验一个带登录和角色权限的事项应用，也可以从单页工程开始，只保留项目需要的部分。

| 你想做什么 | 从这里开始 |
| --- | --- |
| 无后端体验完整流程 | [快速开始](./start.md) · [Mock 账号和异常场景](./network.md) |
| 从零创建项目 | [选择模板](./templates.md) · [第一个笔记页面](./first-page.md) |
| 写页面和业务接口 | [页面、分包与主题](./pages.md) · [请求、会话与存储](./network.md) |
| 使用 Wot UI X | [接入指南](./wot.md) · [组件对照表](./wot-inventory.md) · [对接计划](./wot-plan.md) · [问题与复现](./wot-issues.md) |
| 配置项目与构建 | [目录和插件](./plugins.md) · [多端指南](./platforms.md) · [隐私说明](./privacy.md) |
| 维护和升级 | [常见问题](./faq.md) · [回归测试](./checks.md) · [升级指南](./upgrade.md) |

## 先看运行效果

| 工作台 | 事项 | 个人中心 |
| :---: | :---: | :---: |
| ![近期事项与七天日程](./images/dashboard.png) | ![按状态、日期、优先级筛选](./images/tasks.png) | ![深色模式与语言切换](./images/profile.png) |

这是 H5 在 Chrome 中使用本机 HTTP Mock 的实际界面。你可以先登录编辑者，新建一条明天到期的事项，然后在工作台选择明天，核对事项是否出现在所选日程中。再切换到只读账号，确认能查看详情但不能提交修改。

## 三种运行方式

| 运行方式 | 启动命令 | 数据来源 |
| --- | --- | --- |
| 演示登录和接口 | `npm run demo` | 本机内存服务，重启后恢复样本 |
| 只演示本机交互 | `npm run dev:h5`，服务地址留空 | 本机事项，适合测试缓存和断网 |
| 接入自己的服务 | 配置 `KUNLEAP_API_BASE_URL` 后运行 `npm run dev` | 你的服务，按实际协议适配登录与业务响应 |

上表适用于完整仓库、Standard 和 Enterprise。Clean 和 Basic 从精简页面开始，不包含演示账户和服务。

## 项目和平台

应用使用 Vue 3 组合式 API、TypeScript、UVue、Wot UI X 和 uni-network。根工程通过 npm 锁定 DCloud 5.39。H5 以 VDOM 在 Chrome 运行。微信小程序及 Android、iOS 的资源编译和设备运行分别记录，具体要求见[平台指南](./platforms.md)。

[GitHub](https://github.com/Squirtles331/KunLeap) · [Gitee](https://gitee.com/songtonngxue/kun-lear) · [MIT 许可证](https://gitee.com/songtonngxue/kun-lear/blob/master/LICENSE) · [报告问题](https://gitee.com/songtonngxue/kun-lear/issues)

## 在本地浏览文档

在完整仓库根目录安装开发工具。首次执行 `qa:setup` 需要网络。浏览器打开终端显示的地址，通过顶部搜索查找命令或组件名称。

```sh
npm ci
npm run qa:setup
npm run docs:dev
```

构建静态站点时运行 `npm run docs:build`，然后执行 `npm run docs:preview`。输出目录为 `docs/site/.vitepress/dist`。[GitHub Pages](https://squirtles331.github.io/KunLeap/) 使用 `/KunLeap/` 作为站点根路径。推送到 GitHub 的 `master` 后，[文档工作流](https://github.com/Squirtles331/KunLeap/actions/workflows/pages.yml) 会核对组件清单、构建页面并发布静态目录。

自行部署时，使用 `DOCS_BASE` 指定以斜杠开头和结尾的子路径。放在域名根目录时不必设置。仅部署构建产物，开发服务保留在本机。
