# 安全说明

## 本地开发

启动开发服务前请确认代码和依赖来源可信。H5、文档开发和文档预览默认监听 `127.0.0.1`，启动时拒绝外部监听地址。开发服务器还会核对 HTTP 和热更新连接的主机名、请求来源，并禁用打开本机编辑器的入口。不要通过隧道、反向代理、IDE 端口共享或容器端口映射向外开放开发服务。演示结束后停止服务。线上部署只使用构建产物。

DCloud 5.39 的 `@dcloudio/vite-plugin-uni` 要求 Vite 5.2.8。该版本受[开发服务器暴露时可远程执行代码的严重公告](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)影响。仅允许本机访问可减少暴露，无法消除版本风险。不要直接运行未限制监听地址的上游 CLI。

## 依赖审计

完整仓库运行 `npm run check:deps`。CI 分别检查安装树和安全公告，任一步失败都会保留失败状态。审计覆盖根锁文件，QA 工具目录和 DCloud 预置在包内的源码需单独复核。统计总数包含受影响的上层包。

| 依赖链 | 当前限制和建议 |
| --- | --- |
| DCloud → Vite | [编译插件的 peer 版本](https://registry.npmjs.org/@dcloudio%2Fvite-plugin-uni/3.0.0-5030920261208003)固定为 5.2.8。文档开发使用的 VitePress 1.6.4 也依赖 Vite 5。保持本机访问限制，待有共同兼容的安全版本再升级。 |
| DCloud → @intlify/core-base | npm 锁中的 9.1.11 已修复[原型污染问题](https://github.com/advisories/GHSA-p2ph-7g93-hw3m)，仍涉及[属性转义](https://github.com/advisories/GHSA-x8qp-wqqm-57ph)和[混合参数转义](https://github.com/advisories/GHSA-8rc2-428q-7ww3)公告。DCloud 旧入口还使用 11.x 已移除的 API，uni-app x 另有内置副本。只使用可信的翻译文件和模板，避免把未校验内容渲染为 HTML。 |
| 微信编译工具 → Jimp → phin | [重定向请求的敏感头风险](https://github.com/advisories/GHSA-x565-32qp-m3vf)涉及 phin 2.9.3。Jimp 0.10.3 依赖其回调接口。使用受控的本地图片，避免让构建工具携带凭据访问外部图片。 |

当前锁已升级 [esbuild](https://github.com/advisories/GHSA-67mh-4wv8-2f99) 及 [Vue 服务端渲染器](https://github.com/advisories/GHSA-g2v6-rqmx-r4w6)。npm 中 Vue 和渲染器均为 3.5.47，DCloud 自带的 H5 运行时仍为 3.4.21。应用只用目标端实际支持的 API，模板不提供 SSR 服务。不要通过强制降级 DCloud 或放宽 peer 校验消除告警。

## 账号与数据

- Mock 仅使用演示账号与测试文件。所有客户端配置均视为公开信息。真实鉴权、角色与数据权限由后端校验。
- 不提交密钥、证书、真实请求或用户日志。完整仓库可用 `npm run check:security` 扫描受控文本和 Git 历史。此检查不覆盖二进制和已忽略的文件。

## 报告问题

请通过托管平台私信维护者，说明平台、版本、影响和脱敏的复现条件。不要在公开 Issue 或截图中附上凭据、用户数据或可直接利用的细节。若凭据已泄露，先撤销和轮换。
