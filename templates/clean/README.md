# KunLeap 纯净工程

建议使用 Node 24.23.0 和 npm 11.21.3。运行 `npm ci` 后用 `npm run dev:h5` 启动，终端会给出访问地址。运行 `npm run build:h5` 生成 H5 产物。H5 采用 VDOM 兼容模式，微信、Android、iOS 和原生 Vapor 需分别编译验证。

首页在 `src/pages/index/index.uvue`。将 `.env.example` 复制为 `.env` 设置公开名称和服务地址，客户端不能保存密钥。路由由 `src/pages.json` 管理，通过进程变量 `KUNLEAP_DCLOUD_APPID` 和 `KUNLEAP_WEIXIN_APPID` 配置应用标识，启动器负责生成清单。

`npm run generate -- list notes` 会新建并注册列表页。其他类型包括 `page`、`detail`、`form`、`component`、`composable`、`api` 和 `store`。`npm run api:generate -- schema.json notes` 依据本地接口定义生成模块。已有文件会阻止生成。变更后请运行 `npm run typecheck` 和目标端编译。
