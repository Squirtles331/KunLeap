# 检查、AI 与排障

## 在项目中核对路由

完整仓库和四种模板都可以单独检查 `src/pages.json`，无需启动开发服务。

```sh
npm run doctor
npm run routes
npm run routes -- --check
npm run routes -- --json
```

`doctor` 检查本机环境、锁定依赖、清单和路由。首次构建前没有生成清单时会提示 `NOT_RUN`。想查看路由清单，用 `npm run routes`。只看检查结果则加 `--check`。遇到重复路径、分包冲突、未注册的 Tab、缺少的页面、中间件或 Tab 图标，按报错核对路径及文件名大小写。发现错误时命令以非零状态退出。

脚本需要纯 JSON 时执行 `npm run --silent routes -- --json`，从 `routes` 读取路径、标题、所属分包、Tab 标志和中间件列表，从 `errors` 读取问题。检查只核对静态注册和文件，对登录回流、权限和页面参数还需做运行验证。

## 在完整仓库中运行回归

在根工程安装完依赖后，单独准备 QA 工具。Chrome 使用系统安装。默认 E2E 独占 5190 和 5192，串行执行。

```sh
npm run qa:setup
npm run check
npm run test:playground
npm run test:h5
npm run test:e2e
npm run test:configured
npm run test:clean
npm run check:security
npm run check:deps
npm run docs:build
```

`npm run check` 依次执行 ESLint、指定文件格式检查、路由检查、Node 测试，以及 E2E 脚本、配置、Node 和应用的类型检查。组件实验室和审计脚本随 E2E 一起检查，使用 TypeScript 6 和 Playwright 1.66.1，包含依赖的类型声明。失败后可独立执行未到达的脚本。浏览器回归需单独运行。

test:clean 在独立目录验证初始化项目、页面生成和接口生成。test:e2e 从空服务地址启动 dev，验证自动 HTTP Mock。test:configured 启动独立测试服务，验证配置地址优先和 503 恢复。test:playground 检查无服务的本机事项和离线面板，test:h5 使用隔离产物和回环 Mock。保留测试进程退出码，不要发布 .cache 中的产物。

## 定位依赖检查失败

在完整仓库里，`npm run check:deps` 先执行 `npm ls --all`，通过后再执行 `npm audit`。如果日志已经出现 `# npm audit report`，说明前一步依赖树检查成功。GitHub Actions 将两项分开显示，审计摘要会列出公告直接涉及的包、版本及链接。受影响的上层依赖也计入 npm 的总数。

- 依赖树异常时，先查看 `missing`、`invalid` 或 `ELSPROBLEMS`，在干净检出中按锁文件安装并检查 peer 版本。
- 审计有告警时，用 `npm explain vite` 等命令定位来源。先检查建议版本能否与 DCloud 和插件共同安装，再在隔离目录复测。避免用 `npm audit fix --force` 强制替换整个编译器。
- 如果缺少有效的审计报告，先核对 npm registry 连接和响应。当前限制见[安全说明](https://github.com/Squirtles331/KunLeap/blob/master/SECURITY.md)。

## 复测 H5 性能

安装 QA 工具后，在完整仓库运行 `npm run test:performance`。它与 `test:h5` 共用端口和构建目录，请串行执行。测试使用生产模式构建的 H5 VDOM 产物和本机 HTTP Mock，依次新建三个浏览器上下文。登录和详情走本机服务，事项列表用固定的两页合成数据。

| 字段 | 计时起止 |
| --- | --- |
| `home` | 打开首页至 5 条示例事项完成布局 |
| `list` | 登录后点击「事项」至首批 60 条完成布局 |
| `nextPage` | 滚动到底部至列表显示全部 120 条 |
| `detail` | 点击第二页的「示例事项」至详情标题出现 |
| `back` | 点击「返回」至两页重新读取完毕、列表恢复原滚动位置 |

每轮检查列表顺序、重复项、请求页码、详情编号和滚动位置。全部通过后，结果保存在 `.cache/performance/h5-<时间戳>.json`。查看 `samples` 的三轮耗时与 `median` 的各项中位数，单位为毫秒。计时包含 Playwright 操作开销，排除构建和登录。`bundleBytes` 为测试产物目录内所有文件的未压缩总字节数。

请在同一机器、相近负载下复测，对齐 `scenario`、浏览器版本和 `conditions` 中的视口、语言及分页规模。采样不设耗时合格线，也不能推算真机或线上网络表现。

## 额外检查生成物的四端编译

在已配置 HBuilderX 插件路径和 App 编译环境的机器上，可在临时 PowerShell 会话中运行以下命令。

```powershell
$env:KUNLEAP_CHECK_NATIVE = 'true'
npm run test:clean
```

该选项会在隔离工程中额外编译微信、Android 和 iOS，检查 App 输出 Manifest 的 Vapor 和网络模块，并在 Chrome 执行生成代码。不会启动设备或调用真实业务服务。

## 常见问题

- **找不到 vitepress 或 eslint**。执行 npm run qa:setup。二者在 .cache/qa，Playwright 在 tests/e2e/node_modules。
- **vue-tsc 报 Wot 组件属性或索引错误**。在同一锁版本复现，记录文件与行号，对照 TS 和 DCloud 编译日志。锁定的 2.5.1 通过 postinstall 应用[上游 PR #247](https://github.com/wot-ui/wot-ui/pull/247) 的三处修复。如曾禁用安装脚本，执行 `npm run postinstall`，再执行 `npm run typecheck:upstream`。换版时先核对上游是否已合入修复。
- **引擎版本告警**。核对 node --version 与 npm --version。Node 24.12 低于部分插件要求。
- **看不到本机数据**。检查环境变量是否配置了接口。远程出错不会静默切回本机。出现存储异常先备份原值，不要全局清空存储。
- **端口被占用**。先确认进程归属，停止自己启动的服务。不要复用不明服务运行自动化。
- **安全审计提示 Vite 风险**。保持开发服务仅绑定本机，未完成工具链升级和回归前不暴露给网络。参见 [Vite 安全公告](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)。

## AI 协作

先说明当前使用的 DCloud 版本与渲染模式。提供目标平台、允许文件、最小复现和验收分支。让助手先读现有调用链，在同一层修复并补测试，报告实际运行模式。不要上传密钥、请求体、完整设备信息或用户数据。

## 检查本次构建

从根目录运行。以下 PowerShell 示例会检查编译器退出码、日志中隐藏的错误、产物时间和文件结构。日志按平台单独保存。

```powershell
New-Item -Path .cache/verify -ItemType Directory -Force | Out-Null
foreach ($platform in 'h5','mp-weixin','app-android','app-ios') {
  $start = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  $log = ".cache/verify/$platform.log"
  npm run "build:$platform" *> $log
  if ($LASTEXITCODE -ne 0) { throw "Build failed for $platform" }
  npm run verify:builds -- $platform --local-scripts --since $start --log $log
  if ($LASTEXITCODE -ne 0) { throw "Verification failed for $platform" }
}
```

单独执行 `npm run verify:builds` 会检查现有四端目录，未传日志或时间的检查项显示 NOT_RUN。使用 `--dir` 可指定输出目录，选择单端时指向该端目录。H5 检查本地脚本和样式入口，微信检查主包和分包，App 检查配置、脚本、Vapor 和所需内置模块。通过后仍须单独验证运行行为。

本示例未启用人脸认证。Vite 的 H5 构建只过滤当前锁版本自动注入的 jsvm_all.js 外部引用，保留其他入口。CI 使用 `--local-scripts` 检查 H5 入口中的外部脚本地址。该检查不覆盖运行时动态加载和接口域名。接入确需外部脚本的功能时，应先核对权限、隐私和来源，再调整项目配置与用例。
