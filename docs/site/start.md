# 快速开始

鲲鹏是面向 uni-app x Vapor 的跨端开发框架。下面用 H5 运行仓库里的事项应用，体验编辑者和只读用户看到的不同界面。整个过程只用本机的测试数据。

想直接开始自己的应用，可以跳到[选择模板](./templates.md)或跟着[我的笔记](./first-page.md)创建一个单页工程。

## 启动事项应用

准备 Node.js 24.15 及以上的 24.x 版本和 npm 11。从 [Gitee](https://gitee.com/songtonngxue/kun-lear) 或 [GitHub](https://github.com/Squirtles331/KunLeap) 克隆仓库。已经下载源码的读者可从第三行开始，在仓库根目录执行。

```sh
git clone https://gitee.com/songtonngxue/kun-lear.git
cd kun-lear
npm ci --strict-peer-deps
npm run doctor
npm run dev
```

> Ubuntu 等使用 glibc 的 Linux x64 环境请使用[对应的安装命令](#linux-x64-安装提示)。首次运行时，`doctor` 可能提示尚未生成 `src/manifest.json`，启动或构建时会自动生成。

服务地址留空时，`npm run dev` 会启动 [H5 工作台](http://127.0.0.1:5190/) 和本机 HTTP Mock。看到 **Mock** 标记后，点「进入工作台」。如果已有自己的服务配置，先停止进程，再运行 `npm run demo` 即可临时指定 Mock。

## 用两个角色看同一条事项

登录页会提示下列账号，请手动填写。只在 Mock 模式使用这些凭据。

| 角色 | 账号 | 密码 |
| --- | --- | --- |
| 编辑者 | `editor` | `demo-editor` |
| 只读用户 | `reader` | `demo-reader` |

1. 用编辑者登录，在工作台选择明天的日期，新建一条「整理会议记录」并保存。
2. 回到工作台，选中明天，确认新事项出现在列表里。
3. 进入「个人中心」退出登录，改用只读账号，搜索刚才的标题。你可以打开详情，但无法编辑。

两个账号共享同一份事项列表。按 `Ctrl+C` 结束服务后，新增事项、文件和会话都会清空。

## 切换数据来源

| 目的 | 启动方式 |
| --- | --- |
| 体验登录、文件和请求失败 | 在完整仓库运行 `npm run demo` |
| 离线使用本机事项 | 清空 `KUNLEAP_API_BASE_URL`，运行 `npm run dev:h5` |
| 对接自己的后端 | 在 `.env.local` 设置 `KUNLEAP_API_BASE_URL`，重启 `npm run dev` |

接入自己的服务后，登录页会隐藏测试账号。请求失败时会显示错误。接下来可以查看[接口与会话](./network.md)，或按[平台说明](./platforms.md)构建微信小程序和 App。H5 使用 VDOM，Vapor 需要在目标平台单独验证。

## Linux x64 安装提示

在 glibc Linux x64 上安装仓库或导出的工程时，使用下面的命令指定编译器依赖。如果遇到 `Cannot find module '@dcloudio/uts-linux-x64-gnu'`，第二行可以检查模块是否已安装。

```sh
npm ci --strict-peer-deps --libc=gnu
node -p "require.resolve('@dcloudio/uts-linux-x64-gnu')"
```
