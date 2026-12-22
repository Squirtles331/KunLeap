# 配置与多端构建

## 应用名称与服务地址

鲲鹏沿用 `KUNLEAP_` 环境变量前缀，已有项目可以继续使用原配置。要在本机修改名称和接口地址，可在项目根目录新建 `.env.local`，保存后重启开发服务。

```dotenv
KUNLEAP_APP_NAME=星程笔记
KUNLEAP_API_BASE_URL=https://api.example.com
```

请把示例地址换成自己的服务，或留空以[使用本机数据](./start.md#切换数据来源)。开发、测试和生产配置分别放在 `.env.development`、`.env.test` 和 `.env.production`。客户端配置只放公开值。

`manifest.config.ts` 管理应用名称和平台模块。保留 `uni-app-x.vapor: true`，在 `src/pages.json` 中设置默认导航标题。构建产物位于 `dist/build/<平台>`。

## 选择平台

|目标|开发 / 构建脚本|运行前还需要什么|
|---|---|---|
|H5 VDOM|dev:h5 / build:h5|本机浏览器，测试使用 Chrome。只监听回环地址|
|微信小程序|dev:mp-weixin / build:mp-weixin|将 dist/build/mp-weixin 导入微信开发者工具，确认自己的 AppID、域名和服务端口|
|Android Vapor|dev:app-android / build:app-android|HBuilderX 插件、SDK、已授权设备及包含所需模块的基座|
|iOS Vapor|dev:app-ios / build:app-ios|匹配插件、macOS、Xcode、证书与设备|

上述脚本用 npm run 执行。

## AppID 与微信调试

构建前，按目标平台设置进程环境变量 `KUNLEAP_DCLOUD_APPID` 和 `KUNLEAP_WEIXIN_APPID`。默认值为空，请使用自己有权调试的标识。生成的 `src/manifest.json` 由插件维护，无需提交。

从编辑器运行微信小程序时，也可以在项目根目录的 `.env.local` 中设置 `KUNLEAP_WEIXIN_APPID`。进程环境变量优先。只需填写小程序 AppID，切勿填写 AppSecret。更改后停止并重新运行。若工具提示 AppID 不存在，检查 `dist/dev/mp-weixin/project.config.json` 中的 `appid` 是否仍为 `touristappid`。

若微信工具拦截了 HBuilder 的[本地日志连接](https://uniapp.dcloud.net.cn/tutorial/run/mp-log.html)，可在 `.env.local` 中加一行 `KUNLEAP_WEIXIN_DEV_SKIP_URL_CHECK=true`。该开关会让微信开发者工具跳过当前项目的合法域名、业务域名、TLS 版本和 HTTPS 证书检查，影响所有调试请求。联调正式服务前移除这行并重新运行。默认配置与发行构建均保留校验。

## App 编译环境

在 HBuilderV-Alpha 中打开工程根目录，选择 `src/App.uvue`。使用 npm 编译 App 时，需通过 `UNI_HBUILDERX_PLUGINS` 指向包含 `uni_helpers` 的插件目录。以下 PowerShell 示例从本地设置读取安装路径。

```powershell
$env:UNI_HBUILDERX_PLUGINS = Join-Path $env:HBUILDERX_HOME 'plugins'
npm run doctor
npm run build:app-android
```

`npm run doctor` 会检查本机工具路径。编辑器和 npm CLI 的版本可能不同。H5 使用 VDOM，App 端还需在基座中验证登录、网络、列表、手势和权限。

## 用户主动触发的能力

从工作台进入「框架演示」的设备面板。确认说明后需要手动触发检测，重新进入不会自动读取。开启持久化时，本机只记录用户确认过的说明版本。「清除检测结果」只清空显示，「撤回同意」还会删除确认记录。

图片预览仅使用仓库样例。文件传输入口需要配置服务并登录。H5 可以保存已校验的下载文件，微信和 Android 接入选择及临时下载，iOS 暂仅开放示例下载。详见[文件传输](./network.md#文件传输)。设备信息不得进入诊断导出。

新增相机、相册、定位、分享、剪贴板或应用跳转时逐端检查官方兼容表、用途说明、宿主声明与拒绝路径。没有明确使用场景时不注册权限。先阅读 [DCloud 隐私说明](https://doc.dcloud.net.cn/uni-app-x/tutorial/compliance.html) 与 [模块配置](https://doc.dcloud.net.cn/uni-app-x/collocation/manifest-modules.html)。
