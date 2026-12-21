# 更新日志

## 未发布

- 升级 npm Vue 和服务端渲染器至 3.5.47，更新 Vite 与 DCloud 使用的 esbuild 至 0.25.12，保留 DCloud 5.39。
- 文档开发和本地预览只接受回环地址。CI 分开显示依赖树检查与 [npm 审计](SECURITY.md)，审计失败时保留失败状态。

## 0.1.0

- 提供 Clean、Basic、Standard、Enterprise 四种项目模板，支持按需生成页面、分包与接口。
- 内置本机 HTTP Mock、登录和角色权限示例、事项日程与分页、文件传输及流式响应演示。
- 接入 DCloud 5.39、Wot UI X 2.5.1、严格类型检查和 Chrome 回归测试。
- H5 在 Chrome 以 VDOM 运行。微信小程序、Android 和 iOS 目前验证到资源编译。
- 自有代码和素材采用 MIT 许可证。开发工具链的使用限制见[安全说明](SECURITY.md)。
