<p align="center">
  <img src="src/static/mark.svg" width="72" alt="KunLeap" />
</p>

<h1 align="center">KunLeap · 鲲跃</h1>

<p align="center">面向 uni-app x Vapor 的跨端应用开发模板</p>
<p align="center">Vue 3 · TypeScript · Vite · Wot UI X · uni-network</p>

<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="https://squirtles331.github.io/KunLeap/">官方文档</a> ·
  <a href="https://squirtles331.github.io/KunLeap/components/all.html">组件示例</a> ·
  <a href="docs/site/guide.md">仓库内阅读</a> ·
  <a href="docs/site/templates.md">模板与代码生成</a> ·
  <a href="docs/site/network.md">接入后端</a> ·
  <a href="CHANGELOG.md">更新日志</a> ·
  <a href="LICENSE">MIT</a>
</p>

**KunLeap** 把登录、会话恢复、列表筛选和表单提交串成了一个可运行的事项应用。没有后端也能在浏览器里体验完整流程。开始新项目时，一条命令就能生成只含首页的独立工程，保留网络、缓存、导航和开发工具。

## 界面预览

| 工作台与日程 | 事项搜索与筛选 | 个人中心 · 深色模式 |
| :---: | :---: | :---: |
| ![工作台展示一周日程和近期事项](docs/site/images/dashboard.png) | ![事项列表可按优先级、日期和状态筛选](docs/site/images/tasks.png) | ![深色模式下的主题与语言设置](docs/site/images/profile.png) |

截图来自 Chrome 中运行的 H5 示例，使用本机 Mock 数据。

## 快速开始

从 [GitHub](https://github.com/Squirtles331/KunLeap) 或 [Gitee](https://gitee.com/songtonngxue/kun-lear) 任选一个仓库克隆。以下命令使用 Gitee。

推荐使用 **Node.js 24.15+（24.x）** 和 **npm 11**。用 HBuilderV-Alpha 或 VS Code 打开项目根目录。Ubuntu 等 glibc Linux x64 系统请将 `npm ci` 换成 `npm ci --strict-peer-deps --libc=gnu`，详见[安装提示](docs/site/start.md#linux-x64-安装提示)。

```sh
git clone https://gitee.com/songtonngxue/kun-lear.git
cd kun-lear
npm ci
npm run dev
```

打开 [本地工作台](http://127.0.0.1:5190/)，点击「进入工作台」。没有配置后端时，开发命令会同时启动 H5 和本机 HTTP Mock。登录页会在输入框上方提示示例账号，手动输入即可登录。

| 角色 | 账号 | 密码 | 可以体验 |
| --- | --- | --- | --- |
| 编辑者 | `editor` | `demo-editor` | 新建、编辑、完成事项，上传测试文件 |
| 只读用户 | `reader` | `demo-reader` | 浏览、搜索、筛选，查看只读权限的效果 |

两个账号共用一份临时事项数据。可以先用编辑者新建一条事项，再退出并切换到只读用户查看。重启 Mock 后数据恢复初始状态。请只使用测试数据。

## 创建自己的项目

在刚克隆的仓库根目录中执行以下命令。目标目录须尚未创建。

```sh
npm run create -- ../my-app --template clean --name "我的应用"
cd ../my-app
npm ci
npm run dev
```

打开终端显示的本机地址，即可看到应用名称和版本。新工程的首页位于 `src/pages/index/index.uvue`。

### 如何选择模板

| 模板 | 包含内容 | 适合场景 |
| --- | --- | --- |
| `clean` | 单页入口、Wot UI X、网络、缓存、导航、诊断，裁剪演示依赖 | 从空白工程开发 |
| `basic` | 欢迎页、关于页、全局组件和示例配图 | 熟悉页面结构与组件用法 |
| `standard`（默认） | 工作台、登录、角色权限、事项、个人中心、框架演示和 Mock | 参考完整的列表、详情与表单流程 |
| `enterprise` | 在 Standard 上增加受会话中间件保护的页面、文件传输和分环境配置示例 | 验证会话守卫和文件接口 |

四种模板都支持页面生成、接口生成和路由检查。给创建命令追加 `--dry-run` 可以先查看文件清单。详见[模板说明](docs/site/templates.md)。

## 框架能力

- **页面与路由**　使用 `.uvue` 和 Vue 3 组合式 API。主包、分包、Tab 与中间件统一登记在 [src/pages.json](src/pages.json)。H5 开发版在带顶栏的页面按 `Ctrl+K` 或 `⌘K` 即可查找页面。
- **网络与会话**　基于 [uni-network 客户端](src/network/client.ts) 创建独立服务实例。示例演示请求取消、超时、多个请求同时过期时共用一次令牌刷新和登录后返回原页面。写入失败时保留输入，由用户决定是否重新提交。
- **组件与主题**　通过 easycom 使用 Wot UI X。完整示例提供浅色、深色、中英文切换，H5 还可以跟随浏览器主题。
- **开发工具**　支持从本地 OpenAPI 或 Swagger JSON 生成带参数与响应校验的接口。VS Code 中输入 `kl-page`、`kl-route`、`kl-action` 或 `kl-platform` 可插入[代码片段](.vscode/kunleap.code-snippets)。

### 在应用里试一试

从工作台进入「框架演示」，可直接观察正常请求、异常处理和恢复过程。

| 想验证什么 | 操作 | 预期结果 |
| --- | --- | --- |
| 登录过期 | 登录后在「请求」中选择「令牌过期」 | 刷新一次令牌，再次读取事项 |
| 请求取消 | 选择「慢请求」，随即点击「取消请求」 | 终止本次请求，之后仍可重新读取 |
| 缓存过期 | 搜索 `TTL`，写入时间戳，10 秒后读取 | 缓存过期，读取结果显示未命中 |
| 流式响应 | H5 Mock 模式下搜索 `http sse`，启动 HTTP 流 | 逐段看到中文内容，可手动停止和重新连接 |

## 开发第一个页面

在新工程中创建一个标题为「我的笔记」的列表页。第一条命令仅预览，第二条命令写入文件并注册路由。

```sh
npm run generate -- list notes --title "我的笔记" --dry-run
npm run generate -- list notes --title "我的笔记"
npm run routes -- --check
```

启动开发服务后，在 H5 地址后加上 `/#/pages/notes/notes`，输入「会议记录」并点击「添加」。打开 `src/pages/notes/notes.uvue` 就能看到这个列表的实现。生成的页面已登记在 `src/pages.json`。

## 接入自己的后端

在工程根目录新建 `.env.local`，将示例地址替换为自己的服务地址，然后重启开发服务。

```dotenv
KUNLEAP_APP_NAME=我的应用
KUNLEAP_API_BASE_URL=https://api.example.com
```

完整仓库、Standard 和 Enterprise 中，`npm run dev` 会优先使用已配置的服务。请求失败时不会自动切回 Mock。需要独立演示时运行 `npm run demo`，留空服务地址并运行 `npm run dev:h5` 则使用本机事项数据。

接入现有后端时，请按实际接口调整[业务 API](src/api)、[响应校验](src/api/demo-response.ts)和[会话逻辑](src/stores/demo-session.ts)。服务端负责最终鉴权，客户端环境变量中不要存放密钥。详见[网络与存储](docs/site/network.md)。

### 从接口文档生成代码

完整仓库提供了一个笔记接口样本。在仓库根目录执行以下命令，会生成 `src/api/note-service.ts`，其中包含 `getNote` 和 `saveNote` 两个方法。

```sh
npm run api:generate -- tests/fixtures/openapi.json note-service
```

生成器支持 OpenAPI 3.0、3.1 和 Swagger 2.0 的常用 JSON 子集。使用自己的接口定义前，先核对[支持的参数、响应与校验规则](docs/site/templates.md)。

## 运行与构建

| 平台 | 开发 | 构建 | 验证范围 |
| --- | --- | --- | --- |
| H5 | `npm run dev:h5` | `npm run build:h5` | Chrome 已运行，VDOM |
| 微信小程序 | `npm run dev:mp-weixin` | `npm run build:mp-weixin` | 已编译，待运行 |
| Android | `npm run dev:app-android` | `npm run build:app-android` | Vapor 资源已编译，待运行 |
| iOS | `npm run dev:app-ios` | `npm run build:app-ios` | Vapor 资源已编译，待运行 |

构建产物位于 `dist/build/<平台>`。小程序和 App 需准备自己的 AppID 与对应工具链，详见[平台指南](docs/site/platforms.md)。开发服务仅限本机访问，请勿通过端口转发或公网隧道对外开放。依赖风险见[安全说明](SECURITY.md)。

## Wot UI X 组件实验室

[浏览全部示例](https://squirtles331.github.io/KunLeap/components/all.html) · [业务使用清单](docs/site/wot-inventory.md) · [组件对接计划](docs/site/wot-plan.md) · [问题与复现](docs/site/wot-issues.md)

完整仓库为 Wot UI X 2.5.1 的 **103 个公开组件**提供独立示例。应用页面按功能直接使用其中 20 种。组件目录可以按用途查找，每页附可运行的源码、检查项和业务引用。实验室与应用分开构建，不占用业务路由。

```sh
npm run qa:setup
npm run wot:dev
```

打开[本机组件目录](http://127.0.0.1:5491/)，可以按中文名或标签搜索，也可以从一个完整操作开始。

| 场景 | 可以试什么 |
| --- | --- |
| [门店饮品](https://squirtles331.github.io/KunLeap/components/wd-drop-menu.html) | 先翻页，再筛选在售饮品，最后按价格排序 |
| [读书会报名](https://squirtles331.github.io/KunLeap/components/wd-form.html) | 空白提交、修正昵称，再观察报名结果 |
| [自助取件](https://squirtles331.github.io/KunLeap/components/wd-keyboard.html) | 在触屏模拟下输错一位，退格后凭演示码找到柜号 |
| [订单断线恢复](https://squirtles331.github.io/KunLeap/components/wd-loadmore.html) | 已加载的订单留在原位，点击重试后追加后续订单 |

需要批量验证时，执行 `npm run test:wot`，再用 `npm run wot:inventory` 更新清单。

默认配置下，103 个 H5 样例已在 Chrome 运行通过。开启 Web API 摇树后有 5 个样例出现异常。仓库和模板均已关闭该选项，详见[接入指南](docs/site/wot.md)。

## 文档与贡献

- [跟做第一个页面](docs/site/first-page.md) · [常见问题](docs/site/faq.md) · [本地浏览文档](docs/site/guide.md)
- [环境与启动](docs/site/start.md) · [配置和插件](docs/site/plugins.md) · [页面与布局](docs/site/pages.md)
- [测试与排障](docs/site/checks.md) · [升级与回退](docs/site/upgrade.md) · [贡献指南](CONTRIBUTING.md)

在完整仓库中运行 `npm run doctor` 检查环境。首次参与开发请先运行 `npm run qa:setup`，再运行 `npm run check` 检查代码和类型，或用 `npm run docs:dev` 在本地浏览开发手册。

## 许可证

[MIT](LICENSE) © KunLeap contributors · [第三方声明](THIRD_PARTY_NOTICES.md)
