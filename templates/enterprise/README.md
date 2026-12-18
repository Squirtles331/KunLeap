# KunLeap Enterprise

使用 Node 24.23.0 和 npm 11.21.3。执行 `npm ci` 和 `npm run demo`，访问 http://127.0.0.1:5190 。使用 editor / demo-editor 或 reader / demo-reader 登录 TEST 服务，体验事项、角色、文件传输、主题和语言。数据仅保存在本次服务进程中。

`npm run dev:h5` 默认本地预览。按需复制 .env.*.example 为相应 .env.* 文件并填写公开地址，不要提交凭证。修改 src/pages.json 登记页面，修改 manifest.config.ts 配置清单。执行 `npm run build:h5` 构建。H5 为 VDOM 兼容，其他平台和 Vapor 未验证。生产接入必须在服务端完成鉴权并另行审查存储和依赖风险。
