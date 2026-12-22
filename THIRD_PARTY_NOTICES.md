# 第三方声明

鲲鹏的自有源码和配套插图采用 [MIT 许可证](LICENSE)。第三方组件、编译工具和原生 SDK 保留各自的许可与署名。依赖由 npm 安装，具体版本和来源见 `package-lock.json`。不同模板安装的依赖集合有所不同。

## Wot UI X

Wot UI X 2.6.0 已包含维护者 [PR #247](https://github.com/wot-ui/wot-ui/pull/247) 的三处修复。安装直接使用官方发布包。仓库的隔离回归测试保留[上游提交](https://github.com/wot-ui/wot-ui/commit/04fa53b923caa272e53d591e0a10d8e1b995af7e)中的修改片段，版权归 weisheng 所有，见 [MIT 原文](licenses/wot-ui-x/LICENSE)。

## 主要依赖

| 组件 | 版本 | 许可 |
| --- | --- | --- |
| DCloud uni-app、uni-app-plus、uni-h5、uni-mp-weixin、vite-plugin-uni、uni-uts-v1 | 3.0.0-5030920261208003 | Apache-2.0 |
| Wot UI X、Vue、@vue/server-renderer | 2.6.0、3.5.47、3.5.47 | MIT |
| @intlify/core-base、@intlify/message-resolver | 9.1.11 | MIT |
| esbuild（DCloud 与 Vite 使用） | 0.25.12 | MIT |
| uni-helper 的 uni-network、uni-promises、uni-use | 1.3.0、0.6.2、0.21.0 | MIT |
| uni-helper 的 Components、Manifest、Middleware、Platform 插件 | 0.5.0、0.8.0、0.2.0、0.3.0 | MIT |
| dayjs、es-toolkit | 1.11.23、1.53.2 | MIT |
| TypeScript、tslib | 6.0.3、2.9.1 | Apache-2.0、0BSD |
| @types/node、sass、unocss、unplugin-auto-import、vue-tsc | 24.19.4、1.108.2、0.65.4、21.1.0、3.4.1 | MIT |

App 构建使用 esbuild 转换 fast-querystring 的入口。发布应用前按实际打包结果核对传递依赖、平台 SDK、字体及另行加入的素材，保留随附许可和声明。
