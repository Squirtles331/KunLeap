# 目录、配置和插件

|位置|职责与修改方法|
|---|---|
|scripts/uni.ts|调用上游 Manifest 生成和 DCloud CLI，转发参数与退出码，两个 App 目标开启 Vapor|
|manifest.config.ts|修改名称、平台模块和版本来源。src/manifest.json 由上游生成，保留 vapor 为 true|
|src/pages.json|手工登记主包、分包、Tab、easycom 和 session 中间件。不要同时启用 Pages 扫描|
|vite.config.ts|按模式读取白名单。先处理 Manifest 和平台文件，再处理组件、Web 自动导入及 Uno，uni 后装载中间件|
|src/main.ts、App.uvue|创建 Vue 应用、激活守卫、启动偏好、生命周期和异常事件|
|src/pages、subpackages|页面和私有组件，详情表单在 task 分包|
|src/components、layouts|跨页的业务展示与显式布局|
|src/api、network、stores、locale|响应读入、实例、状态与语言|
|tests、templates|本机 HTTP、Node 和 Chrome 验证，导出用固定清单|

## 自定义环境

开发用 .env.development，测试用 .env.test，发布用 .env.production。需要独立模式时创建 .env.staging，执行 `npm run dev:h5 -- --mode staging` 与 `npm run doctor -- staging`。同名的进程环境变量可能覆盖文件，重启服务生效。

只把公开值放入客户端。KUNLEAP_APP_NAME 控制可见名称，KUNLEAP_API_BASE_URL 留空时，完整工程的 npm run dev 启用本机 HTTP Mock，dev:h5 与普通构建使用本机事项。KUNLEAP_MOCK 由启动脚本管理，无需写入环境文件。服务必须是绝对 HTTP(S) 地址，不接受凭据、查询串和片段，生产用非回环 HTTPS。KUNLEAP_LOCAL_TEST 只留给独立 H5 测试产物。

以下开关严格接受 true / false。KUNLEAP_UNOCSS 控制 Web 四类布局工具，KUNLEAP_PLATFORM_FILES 控制分包平台文件，KUNLEAP_UNI_USE 控制 Web 作用域清理来源，KUNLEAP_DEMO_LOCALE 控制语言，KUNLEAP_DEMO_PERSISTENCE 控制演示偏好与本机数据。普通生产包不持久化演示刷新凭据。

App 的 UTS 构建移除 CommonJS 转换时，scripts/querystring.ts 调用工具链已锁定的 esbuild，把 fast-querystring 的 stringify 入口转换为 ESM。插件不修改依赖文件。更换工具链时重新验证此入口。
