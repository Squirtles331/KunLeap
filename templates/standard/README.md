# KunLeap Standard

使用 Node 24.23.0 和 npm 11.21.3。执行 `npm ci`，然后 `npm run demo`，浏览器打开 http://127.0.0.1:5190 。TEST 数据在内存中，编辑账号 editor / demo-editor，只读账号 reader / demo-reader。登录后可以查看统计、搜索、新建或编辑事项、切换主题和退出。

`npm run dev:h5` 默认本地预览。自定义公开 API 地址请复制 .env.example 为 .env 后修改 KUNLEAP_API_BASE_URL，重启生效。默认中文，不含会话文件页。权限检查保持开启。修改 src/pages.json 登记页面，修改 manifest.config.ts 配置清单。执行 `npm run build:h5` 构建。H5 为 VDOM 兼容，其他平台和 Vapor 未验证。
