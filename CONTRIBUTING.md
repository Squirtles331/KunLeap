# 贡献指南

提交前请确认你有权在 [MIT 许可](LICENSE)下分享代码和素材。不要提交第三方私有代码、真实凭据、签名文件或用户数据。阅读 [行为准则](CODE_OF_CONDUCT.md) 和 [安全说明](SECURITY.md)。

1. 打开问题，写明版本、目标端、实际渲染模式、复现步骤和期望。先复现，再写能失败的回归测试。
2. 用 Node 24.23 与 npm 11，执行 npm ci 和 npm run qa:setup。确认 git status。只修改关联文件，保留手工路由与上游生成物的所有权。
3. 提交采用 `fix(session): prevent stale refresh`、`feat(playground): show cache expiry` 或 docs、test、chore 前缀。一次提交处理一个可回退变化。
4. 执行 npm run check、相关构建与浏览器测试、npm run check:security 和 npm run check:deps。改文档执行 npm run docs:build。列出失败和未运行项，包括已知基线。
5. GitHub 使用仓库 PR 模板。Gitee 按[协作说明](.gitee/CONTRIBUTING.md)发起合并请求。附脱敏日志、依赖与许可差异、回退办法。维护者按受影响平台复测。

新增依赖、升级编译器、修改授权或发布均先取得维护者确认。
