# KunLeap Basic

使用 Node 24.23.0 和 npm 11.21.3。在此目录执行 `npm ci`、`npm run dev:h5`，访问终端中的本机地址。使用 `npm run build:h5` 生成 dist/build/h5。

入口为 src/pages/index/index.uvue。添加页面后在 src/pages.json 登记。只修改 manifest.config.ts，由插件维护 src/manifest.json。复制 .env.example 为 .env 可改首页名称。模板只含首页、关于、Wot 和全局业务组件，复用完整工程锁文件。H5 为 VDOM 兼容，其他平台和 Vapor 未验证。
