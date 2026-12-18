# 实战 · 我的笔记

用一个独立的 Clean 工程练习页面生成、Wot 输入控件及路由跳转。只需要浏览器和本机 Node 环境。完成后会得到一个可以录入条目并拒绝重复项的列表页。

## 1. 创建项目

在已经执行过 `npm ci` 的完整仓库根目录运行。请使用尚不存在的目标目录。

```sh
npm run create -- ../my-app --template clean --name "我的应用"
cd ../my-app
npm ci
```

生成后有独立的 `package.json` 与锁文件。后面的页面命令都在 `my-app` 内执行。

## 2. 预览并登记路由

```sh
npm run generate -- list notes --title "我的笔记" --dry-run
```

检查输出的 `file` 为 `src/pages/notes/notes.uvue`，`route` 为 `/pages/notes/notes`。此时文件尚未写入。确认后执行以下命令。

```sh
npm run generate -- list notes --title "我的笔记"
npm run routes -- --check
npm run dev
```

路由检查应包含首页和笔记页。再次生成同名页面会被拒绝，以免覆盖你已经编辑的内容。

## 3. 操作列表

在终端给出的本机地址后加上 `/#/pages/notes/notes`。如果地址已带结尾斜杠，只需拼接 `#/pages/notes/notes`。

1. 在输入框输入「会议记录」，点击「添加」。页面从「暂无条目」切换为第一条记录。
2. 输入同样的内容，添加按钮会禁用。只输入空格也不能提交。
3. 再输入「采购清单」，确认两条记录都能看到。刷新页面后内存中的列表会重置。

打开生成的 `notes.uvue`。输入、按钮和列表项分别由 `wd-input`、`wd-button`、`wd-cell` 提供。用 `ref` 保存输入值和数组，提交前去除首尾空格并检查重复项。要保存记录请继续阅读[网络与存储](./network.md)。

## 4. 从首页跳转

在 `src/pages/index/index.uvue` 现有的脚本块中补充以下导入与函数。

```ts
import { navigate } from '../../config/navigation'

function openNotes(): void {
  navigate('/pages/notes/notes')
}
```

在首页现有模板的单元格组下方插入按钮。

```vue
<wd-button text="打开我的笔记" block @click="openNotes" />
```

保存后回到首页验证跳转，然后执行 `npm run typecheck` 和 `npm run build:h5`。导航读取 `src/pages.json`，不要重复注册。要改用分包请参考[分包页面生成](./templates.md#将页面放进分包)。

## 5. 用真实接口替换内存数组

请在**完整仓库**内试用随附的 JSON 样本。Clean 工程没有复制演示服务或测试夹具。

```sh
npm run api:generate -- tests/fixtures/openapi.json note-service
```

生成的 `src/api/note-service.ts` 导出 `getNote` 和 `saveNote`。生成器负责构造参数、发出请求并校验响应。请按[独立服务](./network.md#独立服务)传入客户端实例。示例 JSON 只描述接口，不会自动启动一台笔记服务器。
