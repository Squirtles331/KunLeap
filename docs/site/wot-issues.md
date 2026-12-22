# Wot UI X 接入问题与复现

## 2.6.0 的变化

[2.6.0](https://github.com/wot-ui/wot-ui/releases/tag/v2.6.0) 已合入 PR #247，安装使用原包。键盘、表格和富文本的内部组件也已避开 easycom 通配规则，应用和模板只需要[一条公开组件映射](./wot.md#easycom-如何解析标签)。

本版 103 个 H5 VDOM 样例全部通过，详见[实测清单](./wot-inventory.md)。`npm run wot:audit` 对 634 个源码文件做严格检查，隔离副本临时回退上述三处修复时有 458 条诊断，恢复官方内容后有 455 条，其中 TypeScript 文件 287 条、Vue 文件 168 条。审计保留退出码 2。

## 数字键盘用鼠标点击时没有输入

在[自助取件示例](./components/wd-keyboard.md)中，请用触屏或 Chrome 的触控模拟测试输入和退格。组件清单记录的是这条操作路径。需要支持桌面键盘时，可以改用 `wd-input`。

## 圆环或水印没有显示

先检查 `manifest.config.ts` 中的 `web.optimization.treeShaking.enable` 是否为 `false`，重新构建后再核对生成的 `src/manifest.json`。要比较摇树前后的行为，可以在完整仓库运行 `npm run test:wot -- --tree-shaking`。这次对照不会覆盖默认配置的实测清单。

## 如何定位类型错误

先运行 `npm run typecheck:upstream`，检查应用实际引用的组件及声明。需要检查整个组件库时运行 `npm run wot:audit`，对照 `.cache/wot-audit/` 下的文件路径和错误码。浏览器交互和类型检查分别验证。

旧版本的诊断表、补丁和最小复现保存在仓库的 [2.5.1 测试记录](https://github.com/Squirtles331/KunLeap/blob/master/tests/wot-audit/wot-2.5.1.md)。
