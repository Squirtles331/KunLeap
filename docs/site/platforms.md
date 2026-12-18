# 平台与设备

|目标|开发 / 构建脚本|运行前还需要什么|
|---|---|---|
|H5 VDOM|dev:h5 / build:h5|本机浏览器，测试使用 Chrome。只监听回环地址|
|微信小程序|dev:mp-weixin / build:mp-weixin|将 dist/build/mp-weixin 导入微信开发者工具，确认自己的 AppID、域名和服务端口|
|Android Vapor|dev:app-android / build:app-android|HBuilderX 插件、SDK、已授权设备及包含所需模块的基座|
|iOS Vapor|dev:app-ios / build:app-ios|匹配插件、macOS、Xcode、证书与设备|

上述脚本用 npm run 执行。

构建前，按目标平台设置进程环境变量 `KUNLEAP_DCLOUD_APPID` 和 `KUNLEAP_WEIXIN_APPID`。默认值为空，必须使用自己有权调试的标识。更改后重新构建。生成的 `src/manifest.json` 由插件维护，无需提交。微信默认启用合法域名校验。

Windows PowerShell 示例从本地设置读取实际安装路径。

```powershell
$env:UNI_HBUILDERX_PLUGINS = Join-Path $env:HBUILDERX_HOME 'plugins'
npm run doctor
npm run build:app-android
```

开发时使用 HBuilderV-Alpha，设置 HBUILDERV_HOME 指向安装目录。编辑器的 bin/cli version 返回 DCloud 版本，编辑器外壳版本单独显示。Doctor 通过 HBUILDERX_HOME、WECHAT_DEVTOOLS_HOME、ANDROID_HOME 或 ANDROID_SDK_ROOT 查看工具。文件版本与 IDE 内实际版本可能不同。App CLI 必须能找到 uni_helpers。保留蒸汽模式和 nativecode 日志。构建结束还要在基座验证登录、网络、列表、手势和权限。正式包检查模块扫描清单。

## 用户主动触发的能力

首页「框架演示」进入设备面板。读取窗口/网络须用户点击，扫码在微信分支，Web 提示不可用，App 未启用的模块显示降级。图片预览仅使用仓库样例。文件传输入口需要配置服务并登录。H5 可以保存已校验的下载文件，微信和 Android 接入选择及临时下载，iOS 暂仅开放示例下载。详见[文件传输](./network.md#文件传输)。设备信息不得进入诊断导出。

新增相机、相册、定位、分享、剪贴板或应用跳转时逐端检查官方兼容表、用途说明、宿主声明与拒绝路径。没有明确使用场景时不注册权限。先阅读 [DCloud 隐私说明](https://doc.dcloud.net.cn/uni-app-x/tutorial/compliance.html) 与 [模块配置](https://doc.dcloud.net.cn/uni-app-x/collocation/manifest-modules.html)。
