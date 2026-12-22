# Wot UI X 2.5.1 历史记录

以下各节保留 2.5.1 的环境、复现步骤和诊断数量。复现旧结果请使用相应版本的锁文件和脚本。

**选择组件时先查[组件清单](../../docs/site/wot-inventory.md)的 H5 样例，再检查项目实际导入的类型。** 例如，完整引用 `wd-datetime-picker.vue` 会引入 20 条严格类型诊断，其中 16 条来自它的下层组件。鲲鹏 使用上游公开的日期控件类型检查调用方，保留真实组件渲染，并单独检查完整源码。

本次检查针对 MIT 许可的 `@wot-ui/x@2.5.1`。目标为 uni-app x Vapor。Web 样例实际为 H5 VDOM，仅作兼容验证。Vapor 运行及微信小程序、Android、iOS 组件运行均为 `NOT_RUN`。以下诊断数量按文件位置统计，同一个问题可触发多条诊断，不能推算运行失败个数。

## 如何复测

使用完整仓库和锁文件，在 Node.js 24 下执行。审计只在 `.cache/wot-audit/strict-*/` 新建副本，终端会打印本次目录。无需启动服务、配置 AppID 或连接设备。

```sh
npm ci
npm run typecheck:upstream
npm run wot:audit
```

- `typecheck:upstream` 检查应用及其实际引用的依赖，启用声明文件检查。
- `wot:audit` 检查整个安装包。**当前预期退出码为 2**，表示仍有严格类型诊断。脚本异常、文件指纹不符或对照结果不一致会中止检查。应用门禁和全库审计各自保留真实结果。
- 每个阶段都有 `.json` 编译配置、`.log` 完整报错和 `.diagnostics.json` 定位清单。`before` 日志保留修补前的位置，副本最终停在 `after` 状态。重做两阶段对照时请重新执行命令。

本次环境为 Windows x64、Node.js 24.23.0、TypeScript 6.0.3、npm Vue 3.5.47、vue-tsc 3.4.1、`@dcloudio/types@3.4.31`。全量检查沿用 `tsconfig.app.json` 的 `strict`、`strictTemplates`、`noUncheckedIndexedAccess`、`erasableSyntaxOnly`，并设 `skipLibCheck: false`。

## 覆盖了哪些文件

安装包 README 标注 102 个公开组件。`global.d.ts` 的 **103 个全局标签** 都能逐一匹配同名的 `components/wd-*/wd-*.vue`。以这 103 个入口为准，组合组件也分开计数。组件目录另有 15 个内部模板，包含日历子面板、键盘键位、表头和富文本渲染器。再加上 `styles/style-resolver.vue`，合计 119 个 Vue 文件，与 513 个 TypeScript 文件及声明一同检查。

全量检查只使用库自带的 `Wd*` 全局声明，保留项目对 uni 原生组件的声明。将项目的按需声明和全库声明同时加载，还会引入重复声明冲突，例如 `WdDatetimePicker` 的 `TS2717`。下表分开核对这两种使用方式。

| 对照 | 输入 | 诊断 | 涉及组件目录 | 退出码 |
| --- | --- | ---: | ---: | ---: |
| `before` | 2.5.1 修补前的 632 个文件 | 456 | 53 | 2 |
| `after` | 同一份源码，仅加入 PR #247 三处修改 | 453 | 52 | 2 |
| `ts-only` | 上一行中报错的 50 个 TS 文件，用 tsc 和官方 uni 类型复查 | 287 | 33 | 2 |
| `minimal` | 4 个 TS 文件，不加载项目声明或 uni 全局类型 | 13 | 4 | 2 |
| `host-only` | 按需探测前只加载项目的环境及组件声明 | 0 | 0 | 0 |

`ts-only` 和 `minimal` 都是上一层的子集。脚本逐一比对文件、行、列和错误码。组件目录按诊断所在路径去重，公共模块另计。调用某组件还可能引入其他组件的诊断。

### 直接引用组件源码

追加标签会先跑全量检查，再逐个入口启动独立的 vue-tsc。下表使用修补后的包和未经改写的项目声明，每行包含该入口的传递依赖。

```sh
npm run wot:audit -- wd-avatar wd-img wd-text wd-picker-view wd-picker wd-datetime-picker-view wd-datetime-picker wd-calendar-view wd-calendar
```

| 入口 | 诊断 | 使用建议 |
| --- | ---: | --- |
| `wd-avatar` | 1 | `wd-avatar/sizes.ts` 第 27 行在正则匹配成功后取首个捕获组，严格下标检查仍推断它可能缺失（`TS2345`）。项目使用上游 `avatarProps` 和组件事件声明，个人中心回归覆盖图片失败时的文字回退。 |
| `wd-img` | 0 | 原先的两条图片模式报错随宿主补齐 `image.mode` 声明消失。 |
| `wd-text` | 2 | 补齐 `max-lines` 后仍有两条金额格式化诊断。项目引用 `textProps` 检查属性。 |
| `wd-picker-view`、`wd-picker` | 各 3 | 均来自 `selection.ts`，与宿主有无 `picker-view` 标签声明的问题分开处理。 |
| `wd-datetime-picker-view` | 16 | 本目录 13 条，选择列另有 3 条。 |
| `wd-datetime-picker` | 20 | 在上一行基础上，`display.ts` 和 `range.ts` 合计增加 4 条。 |
| `wd-calendar-view` | 63 | 自身目录 47 条，另有日期及选择列的 16 条。 |
| `wd-calendar` | 83 | 继续引入标签页和动作面板。包括 12 条宿主标签及属性诊断。 |

在 `src/easycom-types.d.ts` 中，日期控件的属性、事件和公开实例分别来自上游 `datetimePickerProps`、`DatetimePickerEmits` 和 `DatetimePickerExpose`。这样可以检查业务传参和回调，组件内部实现继续由全量检查覆盖。避免用宽泛的全局组件类型掩盖传参错误。

## 仍可复现的源码问题

### TS 文件中的 287 条

这些诊断离开 Vue 模板和 鲲鹏 声明后仍逐条出现。286 条涉及可能为 `undefined` 的值，另 1 条涉及不可擦除语法。它们会阻止下游按上述严格设置检查源码。数组在运行时可能已有长度保护，类型检查结果本身无法证明越界。

| 每个目录的诊断数 | 对应组件目录 |
| ---: | --- |
| 64 | `wd-qr-code` |
| 49 | `wd-rich-text` |
| 38 | `wd-signature` |
| 24 | `wd-calendar-view` |
| 23 | `wd-img-cropper` |
| 11 | `wd-datetime-picker-view` |
| 9 | `wd-rate`、`wd-table` |
| 6 | `wd-swiper` |
| 5 | `wd-floating-panel` |
| 4 | `wd-datetime-picker` |
| 3 | `wd-bar-code`、`wd-cascader`、`wd-picker-view` |
| 2 | `wd-popover`、`wd-sidebar`、`wd-text`、`wd-upload` |
| 1 | `wd-avatar-group`、`wd-avatar`、`wd-calendar`、`wd-checkbox-group`、`wd-collapse`、`wd-count-to`、`wd-drop-menu`、`wd-form`、`wd-grid`、`wd-index-bar`、`wd-input-number`、`wd-steps`、`wd-tabbar`、`wd-tabs`、`wd-watermark` |

上述 33 个组件目录合计 274 条。共享文件 `adapters/canvas.ts` 另有 12 条，`composables/use-media-window.ts` 另有 1 条。

### 不依赖业务工程的最小复现

在空 npm 项目使用 `typescript@6.0.3`、`vue@3.5.47` 和 `@wot-ui/x@2.5.1`。把下面的配置保存为 `minimal.json`，运行 `npm exec -- tsc -p minimal.json --pretty false`。配置直接列出四个文件，保留严格检查，不依赖 鲲鹏 配置。在当前仓库运行 `npm run wot:audit` 也会生成相同的配置及 `minimal.log`。

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "erasableSyntaxOnly": true,
    "skipLibCheck": false,
    "types": [],
    "noEmit": true
  },
  "include": [],
  "files": [
    "node_modules/@wot-ui/x/components/wd-picker-view/selection.ts",
    "node_modules/@wot-ui/x/components/wd-text/format-text.ts",
    "node_modules/@wot-ui/x/components/wd-calendar-view/calendar-window.ts",
    "node_modules/@wot-ui/x/components/wd-rich-text/limits.ts"
  ]
}
```

| 文件与行号（相对 `components/`） | 可复现的影响 | 建议上游验证 |
| --- | --- | --- |
| `wd-picker-view/selection.ts` 第 119、121、124 行 | `TS2532` 共 3 条。校正下标后仍直接取选项的 `disabled`。 | 读取一次并检查选项存在，保留空列、全禁用及回退行为。 |
| `wd-calendar-view/calendar-window.ts` 第 21、31、50、90、112、150 行 | `TS2532` 共 7 条。第 112 行涉及两个位置。 | 累加偏移使用明确的初值，二分查找覆盖空列表和边界。 |
| `wd-text/format-text.ts` 第 66、67 行 | `TS2345` 和 `TS18048`。`split` 后整数部分仍可能缺失。 | 解构时为首项给出符合格式化约定的默认值。 |
| `wd-rich-text/limits.ts` 第 7 行 | `TS1294`。构造函数参数属性需要额外转译。 | 显式声明 `code` 字段并在构造函数中赋值，保持错误类型和字段值。 |

### Vue 文件中的 166 条

42 个 Vue 文件涉及 37 个组件目录。可按以下四组复核，目录在组间可能重叠。

- **103 条与可能缺值有关**，分布在 25 个目录。较集中于 `wd-calendar-view` 18 条、`wd-signature` 15 条、`wd-cascader` 和 `wd-tabs` 各 9 条。复查数组、对象索引和可选值后再决定边界行为。
- **1 条双向绑定类型不匹配**。`wd-calendar-view/month-panel/month-panel.vue` 第 68 行创建字符串 `timeValue`，第 733 行将其双向绑定给 `wd-datetime-picker-view`。后者的 `update:modelValue` 声明可发出字符串或数字。`strictTemplates` 报 `TS2322`。可按时间模式收窄事件类型，或在接收时检查并转换。用 `wd-calendar-view` 单入口即可复现。
- **9 条上传图标的计算属性类型不匹配**。Vue 3.5.47 下，`wd-upload/wd-upload.vue` 第 314、323、332、341、350、359、368、377、386 行的 `rendered` 传入只读 `ComputedRef<boolean>`，接收方要求可写计算属性，报 `TS2741`。与 Vue 3.4.21 的全量结果逐位置对照，新增诊断均在这里。建议维护者确认只读取值时能否接受只读计算属性。在 H5 选择本地 PNG 后，缩略图可以显示并移除。示例关闭自动上传，未验证向真实服务上传。
- **53 条需先核对宿主模板类型**，分布在 21 个目录。43 条 `TS2353` 涉及 `direction`、触摸事件等属性，10 条 `TS2339` 涉及 `swiper`、`swiper-item` 和 `rich-text`。项目只声明实际使用的原生组件属性，审计保留这些差异。反馈前应逐项核对 DCloud 对应平台的标签及事件类型，不能将这 53 条直接归为上游缺陷。

## 上传控件的选图提示

H5 VDOM 使用 Chrome 159.0.8154.110 打开 [wd-upload 示例](https://squirtles331.github.io/KunLeap/components/wd-upload.html)。点击相机图标，选择本机 PNG，待缩略图出现后点击移除。鼠标和触控模拟均能打开文件选择器、显示缩略图并移除，控制台同时提示「文件选择器对话框只能在由用户激活时显示」。

DCloud 5.39 的 `@dcloudio/uni-h5/dist-x/uni-h5.es.js` 第 24649–24651 行在调用 `imageInput.click()` 后读取内部交互标志并发出提示。该提示本身无法判断浏览器是否接受了选图请求。回归测试记录这条警告，仍要求浏览器发出文件选择事件、缩略图可见并可移除。其他告警、脚本异常、无法选图或无法移除均判为失败。

## easycom 与运行验证

### 仅用通配规则时，键盘组件无法解析

历史[反馈 #245](https://github.com/wot-ui/wot-ui/issues/245) 使用 DCloud CLI 5.37。在项目配置通配 easycom 规则时，从包入口导入 `providePageScrollLock` 会同时引入表格、键盘和富文本。通配规则按公开目录拼接路径，找不到这些组件的内部标签。[维护者回复](https://github.com/wot-ui/wot-ui/issues/245#issuecomment-7830852502)确认可以从 `@wot-ui/x/composables/use-page-scroll-lock` 单独导入。

本轮在 DCloud CLI 5.39 上也做了独立对照。完整样例保留全部配置时构建成功。只将 `src/pages.json` 的 `easycom.custom` 改回单条 `^wd-(.*)` 通配规则，H5 构建就失败了。Rollup 在解析 `wd-keyboard.vue` 时找不到 `@wot-ui/x/components/wd-key/wd-key.vue`。实际文件位于 `wd-keyboard/key/wd-key.vue`。另五个标签也存在同样的目录差异，本轮已逐一核实文件路径，构建日志首个失败点只记录了 `wd-key`。

主工程、生成模板和隔离样例的 `easycom.custom` 都在通配规则之前保留三条精确映射。它们指向六个内部模板，不增加公开入口。迁移旧项目时可按以下顺序合并，保留项目已有的其他规则。

```json
{
  "^wd-key$": "@wot-ui/x/components/wd-keyboard/key/wd-key.vue",
  "^wd-table-header$": "@wot-ui/x/components/wd-table/header.vue",
  "^wd-rich-text-(node|run|media|table)$": "@wot-ui/x/components/wd-rich-text/render/wd-rich-text-$1.vue",
  "^wd-(.*)": "@wot-ui/x/components/wd-$1/wd-$1.vue"
}
```

复现时运行 `npm run test:wot`，复制它输出的 `.cache/wot-lab-*/` 隔离工程到同级目录。在副本中只移除前三条规则，再从副本目录执行 `node scripts/uni.ts build h5`。恢复映射并用同一命令验证。无需改主工程或依赖文件。

### 数字键盘用鼠标点击时没有输入

**复现环境**　Wot UI X 2.5.1、DCloud 5.39、H5 VDOM、Chrome 159.0.8154.59，视口 390 × 844。使用相同的 H5 构建，分别以鼠标和模拟触控测试。

1. 执行 `npm run wot:dev`，打开[自助取件](http://127.0.0.1:5491/#/pages/wd-keyboard/wd-keyboard)，点击「输入取件码」。
2. 在未启用触控模拟的 Chrome 页面用鼠标点一次数字 2，查看下方已输入位数。
3. 重新进入同一页，在浏览器开发者工具中启用移动设备触控模拟，轻触同一个数字。

| 输入方式 | 预期 | 实测 |
| --- | --- | --- |
| 鼠标单击 | 已输入 1 位 | 仍显示「已输入 0 位」 |
| 触摸 | 已输入 1 位 | 显示「已输入 1 位」 |

**定位与建议**　`wd-keyboard/key/wd-key.vue` 的数字按键绑定触摸事件。维护者可以核对桌面鼠标支持范围，并验证触摸后合成的点击是否会重复输入。当前样例用触控验证取件码和退格，组件清单中的通过仅覆盖这条路径。面向桌面输入时可以使用 `wd-input`，保留系统键盘。此结果与下文的 API 摇树无关。

### H5 API 摇树会影响五个样例

本轮使用 DCloud CLI 5.39（`3.0.0-5030920261208003`）、Chrome 159.0.8154.59 和 390 × 844 触控视口。以同一份隔离工程、同一组页面和断言为基准，只切换 `web.optimization.treeShaking.enable`。两个 H5 VDOM 构建均成功。浏览器检查会捕获页面错误、控制台警告和外部请求，并按样例检查可见内容、操作结果或画布像素。

| 使用场景 | API 摇树 | 样例通过 | 浏览器检查退出码 |
| --- | --- | ---: | ---: |
| 默认隔离工程 | 关闭 | 103 / 103 | 0 |
| 单变量对照 | 开启 | 98 / 103 | 1 |

| 受影响入口 | 开启后的观察 | 复核方向 |
| --- | --- | --- |
| `wd-circle` | 百分比文字可见，但画布无可区分像素，控制台明确报告缺少 `uni.createCanvasContextAsync`。 | `wd-circle/canvas.ts` 第 104–108 行通过局部变量读取 API。 |
| `wd-index-bar`、`wd-index-anchor` | 两页文字都可见，均出现锚点测量不可用的警告。 | `wd-index-bar/measure.ts` 第 84–86 行通过局部变量取得 `createSelectorQuery`，需检查实际测量和定位。 |
| `wd-img-cropper` | 打开后 3 秒内未见 `.wd-img-cropper__img img`。 | 检查窗口尺寸与原图加载，具体缺失的 API 尚未确认。 |
| `wd-watermark` | 提示文字可见，画布无可区分像素。 | 检查画布初始化和首帧绘制，单凭像素结果无法确定具体 API。 |

复测需要项目的浏览器测试依赖和 Chrome。默认检查更新 `docs/site/wot-results.json`。对照检查使用独立目录，保留失败现场，不覆盖默认结果。

```sh
npm run test:wot
npm run test:wot -- --tree-shaking
```

主工程和生成模板的 `manifest.config.ts` 都将 `web.optimization.treeShaking.enable` 固定为 `false`。这样即使项目去掉路由中间件，仍会保留组件动态读取的全局 uni API。它只影响 Web API 裁剪，`uni-app-x.vapor` 仍为 `true`。项目如需重新开启此优化，请先加入对应的像素和交互检查。当前结果只覆盖这 103 个样例及其给定断言，完整业务流程和其他平台需要分别验证。

## 历史反馈与移除补丁的条件

[反馈 #246](https://github.com/wot-ui/wot-ui/issues/246) 和 [PR #247](https://github.com/wot-ui/wot-ui/pull/247) 覆盖三条严格类型诊断。`scripts/apply-wot-fix.ts` 只采用[对应上游提交](https://github.com/wot-ui/wot-ui/commit/04fa53b923caa272e53d591e0a10d8e1b995af7e)的三处改动，并校验修补前后完整文件的 SHA-256。审计只在隔离副本中逆向还原和重放，确认下列三条消失，其余位置及错误码保持一致。

| 2.5.1 原始文件 | 原诊断 | 修改内容 |
| --- | --- | --- |
| `components/wd-cell-group/order.ts` 第 19 行 | `TS2345` | 确认子节点存在后再递归。 |
| `locale/index.ts` 第 28 行 | `TS2322` | 跳过缺失的翻译值。 |
| `styles/theme.ts` 第 48 行 | `TS2322` | 为首个边距值补默认值。 |

[历史公开复现](https://github.com/Squirtles331/wot-ui-x-251-repro/tree/5ac11ea57f00398a46797482f3b57b4a5360a8ea)保留原包及两项独立工程。新发现的诊断尚未对外提交，建议将最小 TS 复现、模板事件类型和运行时问题分开反馈，附版本、配置、命令、期望与实际结果。

升级时先在隔离环境检查新版原包，复核同一批入口、最小复现和 H5 样例。确认对应改动已进入发布包后再移除安装补丁，更新审计脚本中的版本、组件清单和对照逻辑，最后重跑项目的严格检查和目标平台验证。
