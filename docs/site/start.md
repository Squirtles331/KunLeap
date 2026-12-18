# 环境和启动

本轮使用 Node 24.23.0 和 npm 11.21.3。锁中部分 uni-helper 插件要求 Node 24.x 至少 24.15.0。

## Linux x64 安装提示

Ubuntu 等使用 glibc 的 Linux x64 系统，请把下文及生成项目中的安装命令换成 `npm ci --strict-peer-deps --libc=gnu`。DCloud 5.39 把编译器的 libc 标成 `gnu`，默认安装可能跳过它。若提示 `Cannot find module '@dcloudio/uts-linux-x64-gnu'`，执行以下命令再重新构建。其他系统沿用默认安装命令。

```sh
npm ci --strict-peer-deps --libc=gnu
node -p "require.resolve('@dcloudio/uts-linux-x64-gnu')"
```

## 选择工作目录

要直接体验完整仓库，请留在含 `package-lock.json` 的根目录。要单独开发新应用，先在源码根目录执行以下命令。

```sh
npm run create -- ../notes-demo --name "星程笔记"
cd ../notes-demo
```

默认创建 Standard。想从空白首页开始，可在创建时加 `--template clean`。四种模板的内容、预览方法和命名规则见[选择起点和生成代码](./templates.md)。

## 安装和启动

在选好的目录运行以下命令。首次启动前，`doctor` 可能提示 `src/manifest.json` 尚未生成。启动器会从 `manifest.config.ts` 生成该文件。

```sh
node --version
npm --version
npm ci --strict-peer-deps
npm run doctor
npm run routes -- --check
npm run dev
```

Clean 和 Basic 只启动 H5，请打开终端显示的地址。下文的登录、事项和框架演示适用于完整仓库、Standard 与 Enterprise。

默认无需配置后端。打开 [H5 工作台](http://127.0.0.1:5190/)，确认顶部显示 Mock，点「进入工作台」。账号和密码初始均为空。仅在 Mock 模式下，输入框上方会显示两组公开示例。手动输入编辑者的账号和密码 `editor` / `demo-editor`，点「登录」后可新增事项。要体验只读权限，请退出后手动输入 `reader` / `demo-reader`。

进入「框架演示」可测试失败和恢复。服务只在本机 5192 端口监听，按 Ctrl+C 结束后，内存中的事项、文件与会话清空。

想快速定位示例，在「搜索能力或页面」输入 `TTL`，点「限时缓存」。想查找注册路由，在带 `DefaultLayout` 顶栏的 H5 开发页按 `Ctrl+K` 或 `Cmd+K`。详细操作见[页面、路由与布局](./pages.md)。

## HBuilderV-Alpha

在编辑器打开项目根目录，选择 `src/App.uvue`。在集成终端执行上述 npm 命令。工程锁定 DCloud 5.39，编辑器内置的编译器版本可能不同。运行菜单和插件要求见 [HBuilder V 运行文档](https://doc.dcloud.net.cn/hbuilderv/run/)。

## 启动本机 HTTP 演示

`npm run dev` 读取当前模式的 `KUNLEAP_API_BASE_URL`。留空时自动启动 Mock，已配置时使用该地址。地址无效或 5192 被占用时会报错，不会自动连接未知服务。Mock 页面使用 5190 或 5173 端口，限制为本机回环地址。

- 临时忽略配置并试用演示服务，可用 `npm run demo`。
- 只使用本机事项，可清空服务地址后执行 `npm run dev:h5`，按终端打印的地址打开。此时无需登录，上传与远程会话不可用。
- 接入兼容服务时在 `.env.development` 配置地址并重启 `npm run dev`。登录页将隐藏示例账号密码，演示页将隐藏 HTTP Mock 场景。不要向真实服务发送示例凭据。

[演示场景与登录说明](./network.md)

## 生产模式构建

```sh
npm run build:h5
npm run build:mp-weixin
npm run build:app-android
npm run build:app-ios
```

产物在 dist/build 对应平台目录。App 需要可用的 HBuilderX 插件，详见[平台准备](./platforms.md)。无授权和运行证据时只用于本地检查。
