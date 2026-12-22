# 常见问题

## 启动时提示缺少依赖

先在含 `package-lock.json` 的根目录执行 `npm run doctor`。核对 Node、npm 和本地安装版本。依赖与锁文件不符时执行 `npm ci --strict-peer-deps`。在 Linux x64 上找不到 UTS 编译器时，参见[安装提示](./start.md#linux-x64-安装提示)。

如果缺少 VitePress、ESLint 或 Playwright，在完整仓库运行 `npm run qa:setup`。创建的业务工程只带开发应用所需的脚本。

## 登录页没有测试账号

检查页面是否显示 **Mock**。`npm run dev` 会优先使用配置的服务地址。要临时切换到测试服务，停止当前开发进程，确认本机 5190 和 5192 端口空闲，再运行 `npm run demo`。账号见[快速开始](./start.md#用两个角色看同一条事项)。

## 重启后找不到刚创建的事项

Mock 把事项保存在服务进程的内存里，重启会恢复初始样本。服务地址留空时，`npm run dev:h5` 使用独立的本机数据。排查时先确认[数据来源](./start.md#切换数据来源)，避免误删其他数据。

## 新页面已经生成，为什么首页没有入口

生成器会创建文件并登记路由，首页入口由你决定。运行 `npm run routes -- --check` 核对页面注册，再给首页添加跳转按钮。可以先用 `/#/pages/notes/notes` 验证[笔记页](./first-page.md#从首页跳转)。

## 组件预览打不开

交互示例运行在你的电脑上。在完整仓库准备好 QA 工具后执行 `npm run wot:dev`，再打开[本机组件目录](http://127.0.0.1:5491/)。组件编译和交互异常见[问题与复现](./wot-issues.md)。

## 如何验证改动

在完整仓库安装 QA 工具后，运行 `npm run check` 检查代码、路由、单元测试和类型。涉及登录与事项操作时，另运行 `npm run test:h5`。H5 回归使用本机 Mock，测试前先停止占用相同端口的开发服务。

更多用例见[测试指南](https://github.com/Squirtles331/KunLeap/blob/master/tests/README.md)。微信和 App 需要按[平台配置](./platforms.md)分别验证。
