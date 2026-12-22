# 请求、会话与 Mock

## 独立服务

在 `.env.local` 中配置[服务地址](./platforms.md#应用名称与服务地址)，再按[笔记接口示例](./templates.md#openapi-与-swagger)生成 `src/api/note-service.ts`。在 `src/pages/notes/notes.uvue` 中可以这样读取一条笔记。

```ts
import { createService } from '../../network/client'
import { getNote } from '../../api/note-service'

const notes = createService(import.meta.env.KUNLEAP_API_BASE_URL)
const load = async (id: string): Promise<string> => {
  const note = await getNote(notes, { id })
  return note.title
}
```

每个服务调用一次 `createService`，复用 uni-network 实例，默认超时 5 秒。服务自己的拦截器、登录协议和响应校验放在对应的业务模块。笔记样本仅定义接口，实际请求需要后端提供 `GET /notes/{id}`。

## 复现失败与恢复

在完整仓库、Standard 或 Enterprise 中运行 `npm run demo`，用[测试账号](./start.md#用两个角色看同一条事项)登录。本机服务地址为 `http://127.0.0.1:5192/demo/v1`。

打开首页「框架演示」的「请求」页签。未登录时点「发送请求」会提示登录，登录后返回本页。下表均调用已鉴权的 `GET /tasks`。除令牌过期外，场景参数只影响该次请求，重试按钮按普通列表重新读取。

|按钮|本机服务行为|观察点|
|---|---|---|
|空列表|`mock=empty` 返回空分页|正常读取后数据仍在|
|服务异常|`mock=unavailable` 返回 HTTP 503|显示服务暂不可用，可手动重试|
|响应异常|`mock=invalid` 返回 HTTP 200 和负总数|拒绝非法响应|
|慢请求|`mock=slow` 延迟 1800 ms|点「取消请求」或切换页签中止传输|
|超时测试|同一慢请求，客户端单次超时设为 600 ms|出现超时反馈，普通请求恢复默认超时|
|令牌过期|`mock=expired` 只使当前访问令牌失效|401 后刷新一次，去掉场景参数重读一次|

想观察分段响应，在「框架演示」搜索 `http sse`，点「启动 HTTP 流」。H5 会从本机 Mock 依次读到「你好，鲲鹏」、进度和结束事件。「SSE · 离线模拟」使用预设文本，切换面板时会停止播放。

## 登录过期与草稿恢复

`src/api/demo-tasks.ts` 调用 `src/stores/demo-session.ts` 的 `withAccess`。多个并发读取遇到登录过期时共享一次刷新，刷新后每个读取最多重试一次。

- **编辑中刷新成功**　输入保留，核对内容后手动点「保存事项」。新建和修改请求不会自动重发。
- **需要重新登录**　原编辑账号重新登录后可回到表单。换账号或失去编辑权限时清除草稿。草稿只在当前表单页的内存中保留。
- **退出登录**　先在本机使会话失效，再通知服务端。生产环境下，演示应用仅在内存中保存令牌。

## 文件传输

在完整仓库或 Enterprise 中，从「框架演示」进入「会话与文件传输」。编辑者选中文件后会立即上传，请使用不超过 2 MiB 的虚构文件。回执通过校验后，可以下载同一个文件。只读用户可以下载示例文件。

H5 下载后可点「保存到本机」。微信和 Android 只提供临时下载，iOS 目前只开放示例下载。取消操作无法撤回已经发送的字节。接口实现见 `src/api/demo-files.ts`。

## 普通缓存和诊断

```ts
import { putCache, readCache, removeCache } from '../../stores/cache'

putCache('view-mode', 'compact', 60000)
const mode = readCache('view-mode')
removeCache('view-mode')
```

TTL 单位毫秒，最长 365 天，过期在读取时移除此键。存储不可用由调用方捕获。演示事项损坏时保留原值并提示仅内存生效。

`src/config/diagnostics.ts` 仅保留最近 80 条内存事件，默认不上传。

## 公开公告的缓存和重试

在本机 Mock 的请求面板里读取公告，等内容显示后再读一次，可观察到第二次命中内存缓存。缓存保留 30 秒，离开面板时清空。「刷新公告」会跳过缓存。只有这条公开 GET 请求在遇到 503 时自动重试一次。
