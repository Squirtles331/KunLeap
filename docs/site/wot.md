# 接入 Wot UI X

在 KunLeap 页面里直接写 `wd-` 标签。应用和四种模板共用一套 Wot UI X 版本、组件解析规则和主题来源。要找现成代码，可以从文档站侧栏的「全部组件示例」进入，或查看[组件清单](./wot-inventory.md)中的业务文件和行号。

## 先运行一个例子

在完整仓库根目录运行以下命令。已经安装过依赖和开发工具时，只需运行最后一行。

```sh
npm ci
npm run qa:setup
npm run wot:dev
```

打开[本机组件目录](http://127.0.0.1:5491/)，选择 [wd-button](http://127.0.0.1:5491/#/pages/wd-button/wd-button)，点击「加入清单」。数字应从 0 变成 1。示例在独立的 H5 工程里编译，仅监听本机，无需登录或启动业务后端。结束预览按 `Ctrl+C`。

下面是放进已有页面的最小写法。把状态和事件放在本页，按钮直接使用组件库的 `text`、`disabled` 和 `click`。

```vue
<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
function add(): void {
  count.value += 1
}
</script>

<template>
  <wd-button text="加入清单" :disabled="count >= 3" @click="add" />
  <wd-text :text="'已加入 ' + count + ' 项'" />
</template>
```

测试时点击三次，计数达到 3 后按钮禁用。实际写入接口时，提交期间还应禁用重复点击，失败后保留用户输入。

## 按功能体验

打开[组件目录](http://127.0.0.1:5491/)，可以直接在上方选择业务场景，也可以按中文名称或标签搜索。四个场景都使用本地模拟数据，重进页面会恢复初始状态。

- **[门店饮品](http://127.0.0.1:5491/#/pages/wd-drop-menu/wd-drop-menu)**　翻到第二页，改为「在售」，观察页码回到第一页。点「按价格」，查看两款饮品的顺序。
- **[读书会报名](http://127.0.0.1:5491/#/pages/wd-form/wd-form)**　先空白提交，再用「小鹿」等虚构昵称报名，检查字段错误何时消失。
- **[自助取件](http://127.0.0.1:5491/#/pages/wd-keyboard/wd-keyboard)**　在触屏或浏览器移动设备模拟中输入 `246819`，退格后改成 `246810`，应看到 8 号柜。这个演示码只用于取件流程，应用登录仍需手动输入账号和密码。桌面鼠标的局限见[输入方式对照](./wot-issues.md#数字键盘用鼠标点击时没有输入)。
- **[订单断线恢复](http://127.0.0.1:5491/#/pages/wd-loadmore/wd-loadmore)**　重试时已有的冰美式仍在列表中，恢复后追加柠檬茶，并提示订单已经全部加载。

可查看[四个场景的源码](https://github.com/Squirtles331/KunLeap/blob/master/tests/wot-lab/scenarios.ts)和[逐项验收条件](./wot-plan.md#按场景验收)。

## easycom 如何解析标签

`src/pages.json` 已有下面的配置。普通组件按目录名匹配，键盘、表格、富文本内部用到的子组件需要更具体的路径。这三条规则要放在通配符前面。升级依赖时检查这些内部文件是否移动。

```json
{
  "easycom": {
    "autoscan": true,
    "custom": {
      "^wd-key$": "@wot-ui/x/components/wd-keyboard/key/wd-key.vue",
      "^wd-table-header$": "@wot-ui/x/components/wd-table/header.vue",
      "^wd-rich-text-(node|run|media|table)$": "@wot-ui/x/components/wd-rich-text/render/wd-rich-text-$1.vue",
      "^wd-(.*)": "@wot-ui/x/components/wd-$1/wd-$1.vue"
    }
  }
}
```

`src/easycom-types.d.ts` 给编辑器和 `vue-tsc` 提供类型。引入新的标签时，优先从上游组件导出它的类型，再检查属性、事件和插槽。当前日期选择器、头像和文本采用上游公开的属性或事件契约。全库源码的检查结果独立收录在[问题与复现](./wot-issues.md)。

## 业务里怎么选

| 需求 | 组件配合 | 示例位置 |
| --- | --- | --- |
| 登录和密码显示 | `wd-input`、`wd-icon`、`wd-button` | `src/pages/login/login.uvue` |
| 事项筛选、选择到期日 | `wd-datetime-picker`、`wd-radio-group` | `src/pages/tasks/TaskFilters.uvue` 与事项编辑表单 |
| 加载、重试和空列表 | `wd-loading`、`wd-empty`、`wd-button` | `src/pages/tasks/TaskResults.uvue` |
| 日程进度与快捷完成 | `wd-circle`、`wd-checkbox`、`wd-tag` | `src/components/DashboardSummary.uvue`、`WorkspaceOverview.uvue` |
| 头像、封面和偏好 | `wd-avatar`、`wd-img`、`wd-cell`、`wd-switch` | `src/pages/profile/profile.uvue` |

外观由 `wd-config-provider` 统一提供。页面负责业务状态，直接组合已有组件。`view`、`text` 和 `scroll-view` 承载 uni-app x 的布局、文字与滚动。应用里保留的日程、筛选和表单等业务模块，都可以沿着清单中的文件路径找到。

个人中心的头像加载失败时会显示用户名首字。用户退出后如果已经离开当前页，原来的退出请求即使稍后返回，也不会把用户从新页面带回登录页。

### 弹层和日期

在切换账号、返回页面或取消选择时，确认上一轮状态已清理。日期筛选只在 `confirm` 回调中更新查询条件。`src/types/task-date.ts` 按本地日期在时间戳和日期字符串之间转换，避免跨时区偏移一天。

弹层示例在页面创建 `providePagePortal()` 并注册 `wd-portal-host`，卸载时执行 `dispose()`。复制示例到已有页面前先确认页面是否已有宿主，避免重复挂载。图片、裁剪和视频示例还会用到实验室提供的本地素材。

### 运行环境

保留 `manifest.config.ts` 中的 `uni-app-x.vapor` 和 `web.optimization.treeShaking.enable: false`。手动打开 H5 API 摇树后，圆环、水印、图片裁剪和索引定位都需要重新测试。详见[五个对照样例](./wot-issues.md)。

## 如何复测

```sh
npm run test:wot
npm run wot:inventory
npm run wot:inventory -- --check
npm run docs:build
```

- `test:wot` 在本机 Chrome 中逐页运行样例，记录到 `docs/site/wot-results.json`。按页面检查文字、事件、媒体或画布像素，具体断言见清单。
- `wot:inventory` 从安装包的声明、源码文件、业务模板和实测结果生成 Markdown。加 `--check` 只比对，不改文件。
- `docs:build` 读取同一份样例源码生成可搜索的文档。实验室不加入业务路由，也不会复制到生成的新项目。
- `npm run wot:audit` 独立检查上游完整源码。当前版本有严格类型诊断，命令会返回非零并保留报告。处理方式见[复现步骤](./wot-issues.md)。

[组件对接计划](./wot-plan.md) · [Wot UI X 官方快速上手](https://wot-ui.cn/x/guide/quick-use.html)
