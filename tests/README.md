# 鲲鹏测试指南

在完整仓库根目录运行。建议使用 Node 24.15 及以上的 24.x 版本、npm 11 和已安装的 Chrome。

```sh
npm ci --strict-peer-deps
npm run qa:setup
npm run doctor
npm run check
```

`npm run check` 依次检查代码规范、格式、路由，执行 Node 单测和各项类型检查。只跑单测用 `npm test`，仅复测某个文件可用 `node --test tests/unit/cli.test.ts`。Windows 会跳过两项 POSIX 信号测试。

## 选择浏览器回归

按需逐条执行。脚本会自行启动服务，先释放对应的本机端口。已有 Playwright 配套 Chromium 时，可设置环境变量 `KUNLEAP_E2E_BROWSER=chromium`。

| 命令 | 端口 | 覆盖范围 |
| --- | --- | --- |
| `npm run test:e2e` | 5190、5192 | 开发版和 HTTP Mock，覆盖登录回流、权限、事项筛选与编辑、文件传输、SSE 和失败重试 |
| `npm run test:h5` | 5190、5192 | 在生产模式构建的隔离 H5 产物上复测同一组流程 |
| `npm run test:configured` | 5190、5192 | 显式配置服务地址，验证隐藏 Mock 入口及 503 恢复 |
| `npm run test:playground` | 5190 | 离线事项、缓存过期、模拟流、主题与隐私开关 |
| `npm run test:wot` | 5492 | [Wot UI X 组件场景](../docs/site/wot.md#按功能体验)与 H5 触控示例，更新组件结果，运行 `npm run wot:inventory` 后同步清单 |
| `npm run test:clean` | 5378 | 在临时目录安装纯净工程，验证页面生成、分包、OpenAPI 请求与构建 |
| `npm run test:templates` | 5360、5370 | 检查指定模板的开发版和已构建的 H5 页面 |
| `npm run test:performance` | 5190、5192 | 三个全新浏览器上下文，采集首页、列表、翻页、详情与返回耗时 |

运行 `test:templates` 前，先用 `npm run templates -- <新目录>` 导出模板。在选中的 `basic`、`standard` 或 `enterprise` 子目录执行 `npm ci` 和 `npm run build:h5`。回到仓库根目录，将 `KUNLEAP_TEMPLATE_ROOT` 设为导出目录，`KUNLEAP_TEMPLATE` 设为子目录名。

## 平台与结果

H5 测试覆盖 VDOM 浏览器行为。Mock 数据仅用于本机测试，请勿输入真实凭据。已配置原生编译环境时，设置 `KUNLEAP_CHECK_NATIVE=true` 后执行 `npm run test:clean`，可额外编译微信小程序、Android 和 iOS。各端运行和 Vapor 兼容性仍需分别验证。

- 先看退出码和第一条错误。浏览器失败时，按用例名称和断言行号定位。复测单项可用 `npm run test:h5 -- --grep "登录"`。
- Playwright 默认只在失败时保存截图。常规用例输出到 `.cache/playwright-results/`，纯净工程和模板分别输出到 `.cache/clean-results/`、`.cache/template-results/`。
- 性能摘要位于 `.cache/performance/`。比较相同浏览器版本和视口下的三轮中位数。`samples` 记录三轮耗时，`median` 按首页、列表、翻页、详情和返回分别给出中位数，单位为毫秒。
- 报告问题时附命令、平台、工具版本和脱敏错误。去掉账号、请求头、令牌及本机绝对路径。
