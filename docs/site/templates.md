# 选择起点和生成代码

## 创建一个项目

在完整仓库根目录执行。第一条命令以 JSON 列出目标目录、模板、文件清单和后续命令。确认后去掉 `--dry-run` 创建项目。

```sh
npm run create -- ../notes-demo --template standard --name "星程笔记" --dry-run
npm run create -- ../notes-demo --template standard --name "星程笔记"
cd ../notes-demo
npm ci --strict-peer-deps
npm run dev
```

也可以直接运行 `node scripts/create-project.ts ../notes-demo --name "星程笔记"`。省略 `--template` 时使用 `standard`。父目录须已存在且不含符号链接，目标目录必须尚未创建，空目录也不会复用。命令保留源工程，不迁移已有业务。

`--name` 设置应用显示名称，允许以文字或数字开头的 1 至 64 个字符，可含空格、点、括号、短横线和下划线。命令同步设置新工程的 `manifest.config.ts`、`src/pages.json` 默认导航标题和 `.env*.example` 中的公开名称。npm 包名保持原值，AppID 通过[进程环境变量](./platforms.md)设置。开发时可用 `KUNLEAP_APP_NAME` 覆盖界面名称。

| `--template` | 起点 | 服务地址留空时执行 `npm run dev` |
| --- | --- | --- |
| `clean` | 初始化首页、Wot、网络、缓存、诊断和导航，裁剪演示依赖 | 启动 H5 |
| `basic` | 首页、关于、全局业务组件 | 启动 H5 |
| `standard` | 工作台、个人中心、登录、事项与框架演示 | 启动 H5 和本机 HTTP Mock |
| `enterprise` | 增加会话守卫、文件传输和分环境配置示例 | 启动 H5 和本机 HTTP Mock |

四种模板均带页面与接口生成脚本、环境检查、路由检查及[工作区代码片段](./pages.md)。Clean 由 npm 在目标目录离线裁剪锁，失败时检查 npm 版本和源锁，换用新目录重试。其余三种沿用根依赖锁。

如需比较模板，在完整仓库运行 `npm run templates -- ../examples`，一次生成 Basic、Standard 和 Enterprise 三个子目录。可用 `SHA256SUMS` 比对两次导出的内容。原有的 `npm run clean:demo -- --dry-run` 会列出纯净工程的文件与依赖，`npm run clean:demo -- ../my-app` 单独导出纯净工程。

## 增量生成

在准备修改的工程内执行。名称用小写连字符形式，禁止相对路径和覆盖已有文件。以下各命令均支持追加 `--dry-run` 预览，已有文件和路由冲突在预览时也会报错。

```sh
npm run generate -- page welcome
npm run generate -- list notes
npm run generate -- form note-editor
npm run generate -- detail note-info
npm run generate -- component note-heading
npm run generate -- composable note-count
npm run generate -- store notes
npm run generate -- api notes
```

页面先写 UVue 文件，再注册到 `src/pages.json`。例如 `list notes` 创建 `src/pages/notes/notes.uvue`。其他文件需显式导入。示例 API 与接口生成不要使用相同文件名。

### 将页面放进分包

`page`、`list`、`detail` 和 `form` 支持 `--subpackage` 和 `--title`。分包参数只填短名，标题使用非空单行文本，省略时取页面名。

```sh
npm run generate -- list inbox --subpackage notes --title "收件箱" --dry-run
npm run generate -- list inbox --subpackage notes --title "收件箱"
npm run routes -- --check
```

预览中的文件是 `src/subpackages/notes/inbox.uvue`，路由是 `/subpackages/notes/inbox`。正式生成时复用或创建 `subpackages/notes` 分包，在包内登记相对路径 `inbox` 和导航标题「收件箱」。检查文件差异后运行类型检查与目标平台编译。

## OpenAPI 与 Swagger

完整仓库提供可运行的本地 JSON 样本。

```sh
npm run api:generate -- tests/fixtures/openapi.json note-service
```

输出 `src/api/note-service.ts`。调用 `getNote` 和 `saveNote` 时，首个参数传入 [createService 创建的实例](./network.md)。支持 Swagger 2.0 和 OpenAPI 3.0/3.1 的常用 JSON 子集，Apifox 请先导出该格式。每个操作须有唯一的可用标识符 `operationId`、单一明确的成功 JSON 响应。支持普通对象、数组、本地模型引用、标量 path/query 与 JSON body。路径参数必须显式声明 `required: true`。

### 分页与状态筛选

```sh
npm run api:generate -- tests/fixtures/openapi-pagination.json note-list
```

从 `src/api/note-list.ts` 导入 `listNotes`。在异步函数中调用 `await listNotes(client, { page: 1, pageSize: 20, status: 'open' })`，即可请求 `GET /notes?page=1&pageSize=20&status=open`。示例接口要求页码从 1 开始，每页 1 至 100 条。可省略 `status`，或传入 `open`、`closed`。返回值包含数组 `items` 和非负整数 `total`，每项包含 `title` 和 `status`。

生成函数在发出请求前检查路径、查询参数和 JSON 请求体，返回前检查成功响应。检查包括必填字段、嵌套对象、数组元素和标量类型。空字符串、0 和 false 按声明判断。错误信息仅给出字段路径，例如 `Invalid request at listNotes.params.pageSize` 或 `Invalid response at listNotes.items[].status`。

- `enum` 支持字符串、布尔值、整数和数字。列表须非空、同类型且无重复。生成代码保留标量类型，运行时检查枚举成员。引用共享枚举时，把约束写在被引用的模型内。
- 数值的 `minimum` 和 `maximum` 包含边界。非有限值、空区间或越界的枚举成员会导致生成失败。暂不支持排他边界。

远程引用、递归结构、联合类型、自定义序列化、header/cookie 参数和非 JSON 成功响应需要事先转换。生成器不读取服务器配置或密钥。格式、业务含义及未支持的约束仍需业务读入器复核。
