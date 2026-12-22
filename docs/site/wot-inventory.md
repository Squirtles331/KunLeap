# Wot UI X 组件清单

<!-- 由 scripts/wot-inventory.ts 生成，请勿手工维护统计数据。 -->

本项目使用 `@wot-ui/x@2.6.0`。点击组件标签查看[官方文档](https://wot-ui.cn/x/guide/quick-use.html)。103 个标签对应 84 篇组件文档，组合组件共用同一篇。接入前可先查看[已知问题与处理方式](./wot-issues.md)。

## 接入概况

- **业务模板**　23 个源文件直接使用 Wot，共 20 种组件、215 处标签。点击次数可查看文件和行号。
- **隔离样例**　103 项有独立页面。H5 VDOM 通过 103 项、失败 0 项、未运行 0 项。
- **平台范围**　目标为 uni-app x Vapor。Vapor 验收以及微信小程序、Android、iOS 的组件运行状态均为 `NOT_RUN`。H5 结果仅覆盖对应的浏览器样例。

在完整仓库运行 `npm run wot:dev` 后，点击「预览」打开本机隔离页面。`PASS`、`FAIL`、`NOT_RUN` 分别表示给定样例通过、失败和未运行。有链接的状态可查看检查项，缺少记录时保留 `NOT_RUN`。

包内 README 标注 102 个公开组件。此处以 `global.d.ts` 的 103 个全局声明及逐一匹配的 `components/wd-*/wd-*.vue` 源文件为准。

## P0 · 业务已使用，优先回归（20）

| 组件文档 | 业务入口 | 隔离样例 | H5 VDOM |
| --- | --- | --- | --- |
| [`wd-avatar`](https://wot-ui.cn/x/component/avatar.html) | [3 处](#wd-avatar) | [预览](http://127.0.0.1:5491/#/pages/wd-avatar/wd-avatar) | [`PASS`](#sample-wd-avatar) |
| [`wd-button`](https://wot-ui.cn/x/component/button.html) | [82 处](#wd-button) | [预览](http://127.0.0.1:5491/#/pages/wd-button/wd-button) | [`PASS`](#sample-wd-button) |
| [`wd-cell`](https://wot-ui.cn/x/component/cell.html) | [22 处](#wd-cell) | [预览](http://127.0.0.1:5491/#/pages/wd-cell/wd-cell) | [`PASS`](#sample-wd-cell) |
| [`wd-cell-group`](https://wot-ui.cn/x/component/cell.html) | [1 处](#wd-cell-group) | [预览](http://127.0.0.1:5491/#/pages/wd-cell-group/wd-cell-group) | [`PASS`](#sample-wd-cell-group) |
| [`wd-checkbox`](https://wot-ui.cn/x/component/checkbox.html) | [1 处](#wd-checkbox) | [预览](http://127.0.0.1:5491/#/pages/wd-checkbox/wd-checkbox) | [`PASS`](#sample-wd-checkbox) |
| [`wd-circle`](https://wot-ui.cn/x/component/circle.html) | [1 处](#wd-circle) | [预览](http://127.0.0.1:5491/#/pages/wd-circle/wd-circle) | [`PASS`](#sample-wd-circle) |
| [`wd-config-provider`](https://wot-ui.cn/x/component/config-provider.html) | [1 处](#wd-config-provider) | [预览](http://127.0.0.1:5491/#/pages/wd-config-provider/wd-config-provider) | [`PASS`](#sample-wd-config-provider) |
| [`wd-datetime-picker`](https://wot-ui.cn/x/component/datetime-picker.html) | [2 处](#wd-datetime-picker) | [预览](http://127.0.0.1:5491/#/pages/wd-datetime-picker/wd-datetime-picker) | [`PASS`](#sample-wd-datetime-picker) |
| [`wd-empty`](https://wot-ui.cn/x/component/empty.html) | [16 处](#wd-empty) | [预览](http://127.0.0.1:5491/#/pages/wd-empty/wd-empty) | [`PASS`](#sample-wd-empty) |
| [`wd-icon`](https://wot-ui.cn/x/component/icon.html) | [43 处](#wd-icon) | [预览](http://127.0.0.1:5491/#/pages/wd-icon/wd-icon) | [`PASS`](#sample-wd-icon) |
| [`wd-img`](https://wot-ui.cn/x/component/img.html) | [3 处](#wd-img) | [预览](http://127.0.0.1:5491/#/pages/wd-img/wd-img) | [`PASS`](#sample-wd-img) |
| [`wd-input`](https://wot-ui.cn/x/component/input.html) | [7 处](#wd-input) | [预览](http://127.0.0.1:5491/#/pages/wd-input/wd-input) | [`PASS`](#sample-wd-input) |
| [`wd-loading`](https://wot-ui.cn/x/component/loading.html) | [11 处](#wd-loading) | [预览](http://127.0.0.1:5491/#/pages/wd-loading/wd-loading) | [`PASS`](#sample-wd-loading) |
| [`wd-popup`](https://wot-ui.cn/x/component/popup.html) | [2 处](#wd-popup) | [预览](http://127.0.0.1:5491/#/pages/wd-popup/wd-popup) | [`PASS`](#sample-wd-popup) |
| [`wd-radio`](https://wot-ui.cn/x/component/radio.html) | [6 处](#wd-radio) | [预览](http://127.0.0.1:5491/#/pages/wd-radio/wd-radio) | [`PASS`](#sample-wd-radio) |
| [`wd-radio-group`](https://wot-ui.cn/x/component/radio.html) | [2 处](#wd-radio-group) | [预览](http://127.0.0.1:5491/#/pages/wd-radio-group/wd-radio-group) | [`PASS`](#sample-wd-radio-group) |
| [`wd-switch`](https://wot-ui.cn/x/component/switch.html) | [2 处](#wd-switch) | [预览](http://127.0.0.1:5491/#/pages/wd-switch/wd-switch) | [`PASS`](#sample-wd-switch) |
| [`wd-tag`](https://wot-ui.cn/x/component/tag.html) | [1 处](#wd-tag) | [预览](http://127.0.0.1:5491/#/pages/wd-tag/wd-tag) | [`PASS`](#sample-wd-tag) |
| [`wd-text`](https://wot-ui.cn/x/component/text.html) | [8 处](#wd-text) | [预览](http://127.0.0.1:5491/#/pages/wd-text/wd-text) | [`PASS`](#sample-wd-text) |
| [`wd-textarea`](https://wot-ui.cn/x/component/textarea.html) | [1 处](#wd-textarea) | [预览](http://127.0.0.1:5491/#/pages/wd-textarea/wd-textarea) | [`PASS`](#sample-wd-textarea) |

## P1 · 表单、列表与反馈候选（20）

| 组件文档 | 隔离样例 | H5 VDOM |
| --- | --- | --- |
| [`wd-badge`](https://wot-ui.cn/x/component/badge.html) | [预览](http://127.0.0.1:5491/#/pages/wd-badge/wd-badge) | [`PASS`](#sample-wd-badge) |
| [`wd-calendar`](https://wot-ui.cn/x/component/calendar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-calendar/wd-calendar) | [`PASS`](#sample-wd-calendar) |
| [`wd-calendar-view`](https://wot-ui.cn/x/component/calendar-view.html) | [预览](http://127.0.0.1:5491/#/pages/wd-calendar-view/wd-calendar-view) | [`PASS`](#sample-wd-calendar-view) |
| [`wd-checkbox-group`](https://wot-ui.cn/x/component/checkbox.html) | [预览](http://127.0.0.1:5491/#/pages/wd-checkbox-group/wd-checkbox-group) | [`PASS`](#sample-wd-checkbox-group) |
| [`wd-datetime-picker-view`](https://wot-ui.cn/x/component/datetime-picker-view.html) | [预览](http://127.0.0.1:5491/#/pages/wd-datetime-picker-view/wd-datetime-picker-view) | [`PASS`](#sample-wd-datetime-picker-view) |
| [`wd-dialog`](https://wot-ui.cn/x/component/dialog.html) | [预览](http://127.0.0.1:5491/#/pages/wd-dialog/wd-dialog) | [`PASS`](#sample-wd-dialog) |
| [`wd-form`](https://wot-ui.cn/x/component/form.html) | [预览](http://127.0.0.1:5491/#/pages/wd-form/wd-form) | [`PASS`](#sample-wd-form) |
| [`wd-form-item`](https://wot-ui.cn/x/component/form.html) | [预览](http://127.0.0.1:5491/#/pages/wd-form-item/wd-form-item) | [`PASS`](#sample-wd-form-item) |
| [`wd-image-preview`](https://wot-ui.cn/x/component/image-preview.html) | [预览](http://127.0.0.1:5491/#/pages/wd-image-preview/wd-image-preview) | [`PASS`](#sample-wd-image-preview) |
| [`wd-input-number`](https://wot-ui.cn/x/component/input-number.html) | [预览](http://127.0.0.1:5491/#/pages/wd-input-number/wd-input-number) | [`PASS`](#sample-wd-input-number) |
| [`wd-loadmore`](https://wot-ui.cn/x/component/loadmore.html) | [预览](http://127.0.0.1:5491/#/pages/wd-loadmore/wd-loadmore) | [`PASS`](#sample-wd-loadmore) |
| [`wd-pagination`](https://wot-ui.cn/x/component/pagination.html) | [预览](http://127.0.0.1:5491/#/pages/wd-pagination/wd-pagination) | [`PASS`](#sample-wd-pagination) |
| [`wd-picker`](https://wot-ui.cn/x/component/picker.html) | [预览](http://127.0.0.1:5491/#/pages/wd-picker/wd-picker) | [`PASS`](#sample-wd-picker) |
| [`wd-picker-view`](https://wot-ui.cn/x/component/picker-view.html) | [预览](http://127.0.0.1:5491/#/pages/wd-picker-view/wd-picker-view) | [`PASS`](#sample-wd-picker-view) |
| [`wd-search`](https://wot-ui.cn/x/component/search.html) | [预览](http://127.0.0.1:5491/#/pages/wd-search/wd-search) | [`PASS`](#sample-wd-search) |
| [`wd-skeleton`](https://wot-ui.cn/x/component/skeleton.html) | [预览](http://127.0.0.1:5491/#/pages/wd-skeleton/wd-skeleton) | [`PASS`](#sample-wd-skeleton) |
| [`wd-tab`](https://wot-ui.cn/x/component/tabs.html) | [预览](http://127.0.0.1:5491/#/pages/wd-tab/wd-tab) | [`PASS`](#sample-wd-tab) |
| [`wd-tabs`](https://wot-ui.cn/x/component/tabs.html) | [预览](http://127.0.0.1:5491/#/pages/wd-tabs/wd-tabs) | [`PASS`](#sample-wd-tabs) |
| [`wd-toast`](https://wot-ui.cn/x/component/toast.html) | [预览](http://127.0.0.1:5491/#/pages/wd-toast/wd-toast) | [`PASS`](#sample-wd-toast) |
| [`wd-upload`](https://wot-ui.cn/x/component/upload.html) | [预览](http://127.0.0.1:5491/#/pages/wd-upload/wd-upload) | [`PASS`](#sample-wd-upload) |

## P2 · 其余组件，按场景选用（63）

| 组件文档 | 隔离样例 | H5 VDOM |
| --- | --- | --- |
| [`wd-action-sheet`](https://wot-ui.cn/x/component/action-sheet.html) | [预览](http://127.0.0.1:5491/#/pages/wd-action-sheet/wd-action-sheet) | [`PASS`](#sample-wd-action-sheet) |
| [`wd-avatar-group`](https://wot-ui.cn/x/component/avatar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-avatar-group/wd-avatar-group) | [`PASS`](#sample-wd-avatar-group) |
| [`wd-backtop`](https://wot-ui.cn/x/component/backtop.html) | [预览](http://127.0.0.1:5491/#/pages/wd-backtop/wd-backtop) | [`PASS`](#sample-wd-backtop) |
| [`wd-bar-code`](https://wot-ui.cn/x/component/bar-code.html) | [预览](http://127.0.0.1:5491/#/pages/wd-bar-code/wd-bar-code) | [`PASS`](#sample-wd-bar-code) |
| [`wd-card`](https://wot-ui.cn/x/component/card.html) | [预览](http://127.0.0.1:5491/#/pages/wd-card/wd-card) | [`PASS`](#sample-wd-card) |
| [`wd-cascader`](https://wot-ui.cn/x/component/cascader.html) | [预览](http://127.0.0.1:5491/#/pages/wd-cascader/wd-cascader) | [`PASS`](#sample-wd-cascader) |
| [`wd-col`](https://wot-ui.cn/x/component/layout.html) | [预览](http://127.0.0.1:5491/#/pages/wd-col/wd-col) | [`PASS`](#sample-wd-col) |
| [`wd-collapse`](https://wot-ui.cn/x/component/collapse.html) | [预览](http://127.0.0.1:5491/#/pages/wd-collapse/wd-collapse) | [`PASS`](#sample-wd-collapse) |
| [`wd-collapse-item`](https://wot-ui.cn/x/component/collapse.html) | [预览](http://127.0.0.1:5491/#/pages/wd-collapse-item/wd-collapse-item) | [`PASS`](#sample-wd-collapse-item) |
| [`wd-count-down`](https://wot-ui.cn/x/component/count-down.html) | [预览](http://127.0.0.1:5491/#/pages/wd-count-down/wd-count-down) | [`PASS`](#sample-wd-count-down) |
| [`wd-count-to`](https://wot-ui.cn/x/component/count-to.html) | [预览](http://127.0.0.1:5491/#/pages/wd-count-to/wd-count-to) | [`PASS`](#sample-wd-count-to) |
| [`wd-curtain`](https://wot-ui.cn/x/component/curtain.html) | [预览](http://127.0.0.1:5491/#/pages/wd-curtain/wd-curtain) | [`PASS`](#sample-wd-curtain) |
| [`wd-divider`](https://wot-ui.cn/x/component/divider.html) | [预览](http://127.0.0.1:5491/#/pages/wd-divider/wd-divider) | [`PASS`](#sample-wd-divider) |
| [`wd-drop-menu`](https://wot-ui.cn/x/component/drop-menu.html) | [预览](http://127.0.0.1:5491/#/pages/wd-drop-menu/wd-drop-menu) | [`PASS`](#sample-wd-drop-menu) |
| [`wd-drop-menu-item`](https://wot-ui.cn/x/component/drop-menu.html) | [预览](http://127.0.0.1:5491/#/pages/wd-drop-menu-item/wd-drop-menu-item) | [`PASS`](#sample-wd-drop-menu-item) |
| [`wd-fab`](https://wot-ui.cn/x/component/fab.html) | [预览](http://127.0.0.1:5491/#/pages/wd-fab/wd-fab) | [`PASS`](#sample-wd-fab) |
| [`wd-floating-panel`](https://wot-ui.cn/x/component/floating-panel.html) | [预览](http://127.0.0.1:5491/#/pages/wd-floating-panel/wd-floating-panel) | [`PASS`](#sample-wd-floating-panel) |
| [`wd-gap`](https://wot-ui.cn/x/component/gap.html) | [预览](http://127.0.0.1:5491/#/pages/wd-gap/wd-gap) | [`PASS`](#sample-wd-gap) |
| [`wd-grid`](https://wot-ui.cn/x/component/grid.html) | [预览](http://127.0.0.1:5491/#/pages/wd-grid/wd-grid) | [`PASS`](#sample-wd-grid) |
| [`wd-grid-item`](https://wot-ui.cn/x/component/grid.html) | [预览](http://127.0.0.1:5491/#/pages/wd-grid-item/wd-grid-item) | [`PASS`](#sample-wd-grid-item) |
| [`wd-img-cropper`](https://wot-ui.cn/x/component/img-cropper.html) | [预览](http://127.0.0.1:5491/#/pages/wd-img-cropper/wd-img-cropper) | [`PASS`](#sample-wd-img-cropper) |
| [`wd-index-anchor`](https://wot-ui.cn/x/component/index-bar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-index-anchor/wd-index-anchor) | [`PASS`](#sample-wd-index-anchor) |
| [`wd-index-bar`](https://wot-ui.cn/x/component/index-bar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-index-bar/wd-index-bar) | [`PASS`](#sample-wd-index-bar) |
| [`wd-keyboard`](https://wot-ui.cn/x/component/keyboard.html) | [预览](http://127.0.0.1:5491/#/pages/wd-keyboard/wd-keyboard) | [`PASS`](#sample-wd-keyboard) |
| [`wd-navbar`](https://wot-ui.cn/x/component/navbar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-navbar/wd-navbar) | [`PASS`](#sample-wd-navbar) |
| [`wd-navbar-capsule`](https://wot-ui.cn/x/component/navbar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-navbar-capsule/wd-navbar-capsule) | [`PASS`](#sample-wd-navbar-capsule) |
| [`wd-notice-bar`](https://wot-ui.cn/x/component/notice-bar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-notice-bar/wd-notice-bar) | [`PASS`](#sample-wd-notice-bar) |
| [`wd-notify`](https://wot-ui.cn/x/component/notify.html) | [预览](http://127.0.0.1:5491/#/pages/wd-notify/wd-notify) | [`PASS`](#sample-wd-notify) |
| [`wd-overlay`](https://wot-ui.cn/x/component/overlay.html) | [预览](http://127.0.0.1:5491/#/pages/wd-overlay/wd-overlay) | [`PASS`](#sample-wd-overlay) |
| [`wd-password-input`](https://wot-ui.cn/x/component/password-input.html) | [预览](http://127.0.0.1:5491/#/pages/wd-password-input/wd-password-input) | [`PASS`](#sample-wd-password-input) |
| [`wd-popover`](https://wot-ui.cn/x/component/popover.html) | [预览](http://127.0.0.1:5491/#/pages/wd-popover/wd-popover) | [`PASS`](#sample-wd-popover) |
| [`wd-portal-host`](https://wot-ui.cn/x/component/root-portal.html) | [预览](http://127.0.0.1:5491/#/pages/wd-portal-host/wd-portal-host) | [`PASS`](#sample-wd-portal-host) |
| [`wd-progress`](https://wot-ui.cn/x/component/progress.html) | [预览](http://127.0.0.1:5491/#/pages/wd-progress/wd-progress) | [`PASS`](#sample-wd-progress) |
| [`wd-qr-code`](https://wot-ui.cn/x/component/qr-code.html) | [预览](http://127.0.0.1:5491/#/pages/wd-qr-code/wd-qr-code) | [`PASS`](#sample-wd-qr-code) |
| [`wd-rate`](https://wot-ui.cn/x/component/rate.html) | [预览](http://127.0.0.1:5491/#/pages/wd-rate/wd-rate) | [`PASS`](#sample-wd-rate) |
| [`wd-resize`](https://wot-ui.cn/x/component/resize.html) | [预览](http://127.0.0.1:5491/#/pages/wd-resize/wd-resize) | [`PASS`](#sample-wd-resize) |
| [`wd-rich-text`](https://wot-ui.cn/x/component/rich-text.html) | [预览](http://127.0.0.1:5491/#/pages/wd-rich-text/wd-rich-text) | [`PASS`](#sample-wd-rich-text) |
| [`wd-root-portal`](https://wot-ui.cn/x/component/root-portal.html) | [预览](http://127.0.0.1:5491/#/pages/wd-root-portal/wd-root-portal) | [`PASS`](#sample-wd-root-portal) |
| [`wd-row`](https://wot-ui.cn/x/component/layout.html) | [预览](http://127.0.0.1:5491/#/pages/wd-row/wd-row) | [`PASS`](#sample-wd-row) |
| [`wd-segmented`](https://wot-ui.cn/x/component/segmented.html) | [预览](http://127.0.0.1:5491/#/pages/wd-segmented/wd-segmented) | [`PASS`](#sample-wd-segmented) |
| [`wd-select-picker`](https://wot-ui.cn/x/component/select-picker.html) | [预览](http://127.0.0.1:5491/#/pages/wd-select-picker/wd-select-picker) | [`PASS`](#sample-wd-select-picker) |
| [`wd-sidebar`](https://wot-ui.cn/x/component/sidebar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-sidebar/wd-sidebar) | [`PASS`](#sample-wd-sidebar) |
| [`wd-sidebar-item`](https://wot-ui.cn/x/component/sidebar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-sidebar-item/wd-sidebar-item) | [`PASS`](#sample-wd-sidebar-item) |
| [`wd-signature`](https://wot-ui.cn/x/component/signature.html) | [预览](http://127.0.0.1:5491/#/pages/wd-signature/wd-signature) | [`PASS`](#sample-wd-signature) |
| [`wd-slide-verify`](https://wot-ui.cn/x/component/slide-verify.html) | [预览](http://127.0.0.1:5491/#/pages/wd-slide-verify/wd-slide-verify) | [`PASS`](#sample-wd-slide-verify) |
| [`wd-slider`](https://wot-ui.cn/x/component/slider.html) | [预览](http://127.0.0.1:5491/#/pages/wd-slider/wd-slider) | [`PASS`](#sample-wd-slider) |
| [`wd-sort-button`](https://wot-ui.cn/x/component/sort-button.html) | [预览](http://127.0.0.1:5491/#/pages/wd-sort-button/wd-sort-button) | [`PASS`](#sample-wd-sort-button) |
| [`wd-step`](https://wot-ui.cn/x/component/steps.html) | [预览](http://127.0.0.1:5491/#/pages/wd-step/wd-step) | [`PASS`](#sample-wd-step) |
| [`wd-steps`](https://wot-ui.cn/x/component/steps.html) | [预览](http://127.0.0.1:5491/#/pages/wd-steps/wd-steps) | [`PASS`](#sample-wd-steps) |
| [`wd-sticky`](https://wot-ui.cn/x/component/sticky.html) | [预览](http://127.0.0.1:5491/#/pages/wd-sticky/wd-sticky) | [`PASS`](#sample-wd-sticky) |
| [`wd-sticky-box`](https://wot-ui.cn/x/component/sticky.html) | [预览](http://127.0.0.1:5491/#/pages/wd-sticky-box/wd-sticky-box) | [`PASS`](#sample-wd-sticky-box) |
| [`wd-swipe-action`](https://wot-ui.cn/x/component/swipe-action.html) | [预览](http://127.0.0.1:5491/#/pages/wd-swipe-action/wd-swipe-action) | [`PASS`](#sample-wd-swipe-action) |
| [`wd-swiper`](https://wot-ui.cn/x/component/swiper.html) | [预览](http://127.0.0.1:5491/#/pages/wd-swiper/wd-swiper) | [`PASS`](#sample-wd-swiper) |
| [`wd-swiper-nav`](https://wot-ui.cn/x/component/swiper.html) | [预览](http://127.0.0.1:5491/#/pages/wd-swiper-nav/wd-swiper-nav) | [`PASS`](#sample-wd-swiper-nav) |
| [`wd-tabbar`](https://wot-ui.cn/x/component/tabbar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-tabbar/wd-tabbar) | [`PASS`](#sample-wd-tabbar) |
| [`wd-tabbar-item`](https://wot-ui.cn/x/component/tabbar.html) | [预览](http://127.0.0.1:5491/#/pages/wd-tabbar-item/wd-tabbar-item) | [`PASS`](#sample-wd-tabbar-item) |
| [`wd-table`](https://wot-ui.cn/x/component/table.html) | [预览](http://127.0.0.1:5491/#/pages/wd-table/wd-table) | [`PASS`](#sample-wd-table) |
| [`wd-table-column`](https://wot-ui.cn/x/component/table.html) | [预览](http://127.0.0.1:5491/#/pages/wd-table-column/wd-table-column) | [`PASS`](#sample-wd-table-column) |
| [`wd-tooltip`](https://wot-ui.cn/x/component/tooltip.html) | [预览](http://127.0.0.1:5491/#/pages/wd-tooltip/wd-tooltip) | [`PASS`](#sample-wd-tooltip) |
| [`wd-tour`](https://wot-ui.cn/x/component/tour.html) | [预览](http://127.0.0.1:5491/#/pages/wd-tour/wd-tour) | [`PASS`](#sample-wd-tour) |
| [`wd-transition`](https://wot-ui.cn/x/component/transition.html) | [预览](http://127.0.0.1:5491/#/pages/wd-transition/wd-transition) | [`PASS`](#sample-wd-transition) |
| [`wd-video-preview`](https://wot-ui.cn/x/component/video-preview.html) | [预览](http://127.0.0.1:5491/#/pages/wd-video-preview/wd-video-preview) | [`PASS`](#sample-wd-video-preview) |
| [`wd-watermark`](https://wot-ui.cn/x/component/watermark.html) | [预览](http://127.0.0.1:5491/#/pages/wd-watermark/wd-watermark) | [`PASS`](#sample-wd-watermark) |

## 样例验证说明

- <span id="sample-wd-action-sheet"></span>`wd-action-sheet`　`点击后可见 .wd-action-sheet__title · 可用操作`
- <span id="sample-wd-avatar"></span>`wd-avatar`　`可见 .wd-avatar · 陈`
- <span id="sample-wd-avatar-group"></span>`wd-avatar-group`　`可见 .wd-avatar-group .wd-avatar · 陈`
- <span id="sample-wd-backtop"></span>`wd-backtop`　`滚动后可见 .wd-backtop · 点击回到顶部`
- <span id="sample-wd-badge"></span>`wd-badge`　`可见 .wd-badge · 8`
- <span id="sample-wd-bar-code"></span>`wd-bar-code`　`可见 .wd-bar-code canvas · 已检查画布像素`
- <span id="sample-wd-button"></span>`wd-button`　`点击后可见 .wd-button · 已加入 1 项`
- <span id="sample-wd-calendar"></span>`wd-calendar`　`点击后可见 .wd-calendar-view`
- <span id="sample-wd-calendar-view"></span>`wd-calendar-view`　`可见 .wd-calendar-view`
- <span id="sample-wd-card"></span>`wd-card`　`可见 .wd-card · 完成本周阅读`
- <span id="sample-wd-cascader"></span>`wd-cascader`　`点击后可见 .wd-cascader · 浙江`
- <span id="sample-wd-cell"></span>`wd-cell`　`可见 .wd-cell · 陈明`
- <span id="sample-wd-cell-group"></span>`wd-cell-group`　`可见 .wd-cell-group · 杭州`
- <span id="sample-wd-checkbox"></span>`wd-checkbox`　`点击后可见 .wd-checkbox · 当前值 · false`
- <span id="sample-wd-checkbox-group"></span>`wd-checkbox-group`　`可见 .wd-checkbox-group .wd-checkbox`
- <span id="sample-wd-circle"></span>`wd-circle`　`可见 .wd-circle · 72% · 已检查画布像素`
- <span id="sample-wd-col"></span>`wd-col`　`可见 .wd-col · 左栏`
- <span id="sample-wd-collapse"></span>`wd-collapse`　`可见 .wd-collapse`
- <span id="sample-wd-collapse-item"></span>`wd-collapse-item`　`可见 .wd-collapse-item`
- <span id="sample-wd-config-provider"></span>`wd-config-provider`　`可见 .wd-config-provider .wd-button · 圆角按钮`
- <span id="sample-wd-count-down"></span>`wd-count-down`　`可见 .wd-count-down`
- <span id="sample-wd-count-to"></span>`wd-count-to`　`可见 .wd-count-to · 128`
- <span id="sample-wd-curtain"></span>`wd-curtain`　`点击后可见 .wd-curtain`
- <span id="sample-wd-datetime-picker"></span>`wd-datetime-picker`　`点击后可见 .wd-datetime-picker__panel .wd-picker-view__column-item--active`
- <span id="sample-wd-datetime-picker-view"></span>`wd-datetime-picker-view`　`可见 .wd-picker-view__column-item--active`
- <span id="sample-wd-dialog"></span>`wd-dialog`　`点击后可见 .wd-dialog · 明天见`
- <span id="sample-wd-divider"></span>`wd-divider`　`可见 .wd-divider · 本周`
- <span id="sample-wd-drop-menu"></span>`wd-drop-menu`　`可见 .wd-drop-menu · 翻页、筛选在售、按价格排序`
- <span id="sample-wd-drop-menu-item"></span>`wd-drop-menu-item`　`可见 .wd-drop-menu__option · 翻页、筛选在售、按价格排序`
- <span id="sample-wd-empty"></span>`wd-empty`　`可见 .wd-empty · 暂无收藏`
- <span id="sample-wd-fab"></span>`wd-fab`　`可见 .wd-fab__trigger`
- <span id="sample-wd-floating-panel"></span>`wd-floating-panel`　`可见 .wd-floating-panel · 附近门店`
- <span id="sample-wd-form"></span>`wd-form`　`可见 .wd-form input · 空昵称拦截、报名成功`
- <span id="sample-wd-form-item"></span>`wd-form-item`　`可见 .wd-form-item input · 空昵称拦截、报名成功`
- <span id="sample-wd-gap"></span>`wd-gap`　`可见 .wd-gap`
- <span id="sample-wd-grid"></span>`wd-grid`　`可见 .wd-grid · 首页`
- <span id="sample-wd-grid-item"></span>`wd-grid-item`　`可见 .wd-grid-item · 首页`
- <span id="sample-wd-icon"></span>`wd-icon`　`可见 .wd-icon`
- <span id="sample-wd-image-preview"></span>`wd-image-preview`　`点击后可见 .wd-image-preview img · 本地图片已解码`
- <span id="sample-wd-img"></span>`wd-img`　`可见 .wd-img img · 本地图片已解码`
- <span id="sample-wd-img-cropper"></span>`wd-img-cropper`　`点击后可见 .wd-img-cropper__img img · 本地图片已解码`
- <span id="sample-wd-index-anchor"></span>`wd-index-anchor`　`可见 .wd-index-anchor · A`
- <span id="sample-wd-index-bar"></span>`wd-index-bar`　`可见 .wd-index-bar · 安徽`
- <span id="sample-wd-input"></span>`wd-input`　`可见 .wd-input input · 输入并回写`
- <span id="sample-wd-input-number"></span>`wd-input-number`　`可见 .wd-input-number`
- <span id="sample-wd-keyboard"></span>`wd-keyboard`　`点击后可见 .wd-keyboard .wd-key · 错误取件码、退格修改、匹配演示柜号`
- <span id="sample-wd-loading"></span>`wd-loading`　`点击后可见 .wd-loading · 正在恢复订单 · 模拟断线后重试、加载、追加订单`
- <span id="sample-wd-loadmore"></span>`wd-loadmore`　`点击后可见 .wd-loadmore · 模拟断线后重试、加载、追加订单`
- <span id="sample-wd-navbar"></span>`wd-navbar`　`可见 .wd-navbar · 我的日程`
- <span id="sample-wd-navbar-capsule"></span>`wd-navbar-capsule`　`可见 .wd-navbar-capsule`
- <span id="sample-wd-notice-bar"></span>`wd-notice-bar`　`可见 .wd-notice-bar · 门店周六开放`
- <span id="sample-wd-notify"></span>`wd-notify`　`点击后可见 .wd-notify · 提交成功`
- <span id="sample-wd-overlay"></span>`wd-overlay`　`点击后可见 .wd-overlay · 点击关闭遮罩`
- <span id="sample-wd-pagination"></span>`wd-pagination`　`可见 .wd-pagination · 翻页、筛选在售、按价格排序`
- <span id="sample-wd-password-input"></span>`wd-password-input`　`点击后可见 .wd-password-input · 错误取件码、退格修改、匹配演示柜号`
- <span id="sample-wd-picker"></span>`wd-picker`　`点击后可见 .wd-picker-view`
- <span id="sample-wd-picker-view"></span>`wd-picker-view`　`可见 .wd-picker-view`
- <span id="sample-wd-popover"></span>`wd-popover`　`点击后可见 .wd-popover__inner · 复制链接`
- <span id="sample-wd-popup"></span>`wd-popup`　`点击后可见 .wd-popup__panel · 弹出内容 · 关闭弹层`
- <span id="sample-wd-portal-host"></span>`wd-portal-host`　`可见 .wd-portal-host .lab-layer · 已挂载到页面宿主`
- <span id="sample-wd-progress"></span>`wd-progress`　`可见 .wd-progress · 65`
- <span id="sample-wd-qr-code"></span>`wd-qr-code`　`可见 .wd-qr-code canvas · 已检查画布像素`
- <span id="sample-wd-radio"></span>`wd-radio`　`点击后可见 .wd-radio · 当前值 · bus`
- <span id="sample-wd-radio-group"></span>`wd-radio-group`　`点击后可见 .wd-radio-group · 当前值 · bus`
- <span id="sample-wd-rate"></span>`wd-rate`　`可见 .wd-rate`
- <span id="sample-wd-resize"></span>`wd-resize`　`可见 .wd-resize__container · 可调整宽度的内容`
- <span id="sample-wd-rich-text"></span>`wd-rich-text`　`可见 .wd-rich-text · 计划`
- <span id="sample-wd-root-portal"></span>`wd-root-portal`　`可见 .wd-root-portal .lab-layer · 已挂载到页面宿主`
- <span id="sample-wd-row"></span>`wd-row`　`可见 .wd-row · 右栏`
- <span id="sample-wd-search"></span>`wd-search`　`可见 .wd-search input · 输入并回写`
- <span id="sample-wd-segmented"></span>`wd-segmented`　`点击后可见 .wd-segmented · 当前值 · 月`
- <span id="sample-wd-select-picker"></span>`wd-select-picker`　`点击后可见 .wd-select-picker · 杭州`
- <span id="sample-wd-sidebar"></span>`wd-sidebar`　`点击后可见 .wd-sidebar · 当前值 · tea`
- <span id="sample-wd-sidebar-item"></span>`wd-sidebar-item`　`点击后可见 .wd-sidebar-item · 当前值 · tea`
- <span id="sample-wd-signature"></span>`wd-signature`　`可见 .wd-signature canvas · 触控签名 · 已检查画布像素`
- <span id="sample-wd-skeleton"></span>`wd-skeleton`　`点击后可见 .wd-skeleton__row · 模拟断线后重试、加载、追加订单`
- <span id="sample-wd-slide-verify"></span>`wd-slide-verify`　`可见 .wd-slide-verify · 向右滑动`
- <span id="sample-wd-slider"></span>`wd-slider`　`可见 .wd-slider`
- <span id="sample-wd-sort-button"></span>`wd-sort-button`　`可见 .wd-sort-button · 翻页、筛选在售、按价格排序`
- <span id="sample-wd-step"></span>`wd-step`　`可见 .wd-step · 下单`
- <span id="sample-wd-steps"></span>`wd-steps`　`可见 .wd-steps · 配送`
- <span id="sample-wd-sticky"></span>`wd-sticky`　`可见 .wd-sticky · 置顶信息`
- <span id="sample-wd-sticky-box"></span>`wd-sticky-box`　`可见 .wd-sticky-box · 分组信息`
- <span id="sample-wd-swipe-action"></span>`wd-swipe-action`　`可见 .wd-swipe-action · 向左滑动`
- <span id="sample-wd-swiper"></span>`wd-swiper`　`可见 .wd-swiper img · 本地图片已解码`
- <span id="sample-wd-swiper-nav"></span>`wd-swiper-nav`　`可见 .wd-swiper-nav`
- <span id="sample-wd-switch"></span>`wd-switch`　`点击后可见 .wd-switch · 已开启`
- <span id="sample-wd-tab"></span>`wd-tab`　`点击后可见 .wd-tab:has-text("用户访谈") · 当前值 · next`
- <span id="sample-wd-tabbar"></span>`wd-tabbar`　`点击后可见 .wd-tabbar · 当前值 · two`
- <span id="sample-wd-tabbar-item"></span>`wd-tabbar-item`　`点击后可见 .wd-tabbar-item · 当前值 · two`
- <span id="sample-wd-table"></span>`wd-table`　`可见 .wd-table · 杭州`
- <span id="sample-wd-table-column"></span>`wd-table-column`　`可见 .wd-table__value · 杭州`
- <span id="sample-wd-tabs"></span>`wd-tabs`　`点击后可见 .wd-tabs · 当前值 · next`
- <span id="sample-wd-tag"></span>`wd-tag`　`可见 .wd-tag · 已确认`
- <span id="sample-wd-text"></span>`wd-text`　`可见 .wd-text · 一段说明`
- <span id="sample-wd-textarea"></span>`wd-textarea`　`可见 .wd-textarea textarea · 输入并回写`
- <span id="sample-wd-toast"></span>`wd-toast`　`点击后可见 .wd-toast · 操作成功`
- <span id="sample-wd-tooltip"></span>`wd-tooltip`　`点击后可见 .wd-tooltip__inner · 保存后可继续修改`
- <span id="sample-wd-tour"></span>`wd-tour`　`点击后可见 .wd-tour · 先看这里`
- <span id="sample-wd-transition"></span>`wd-transition`　`可见 .wd-transition · 淡入内容`
- <span id="sample-wd-upload"></span>`wd-upload`　`可见 .wd-upload · 本地 PNG 选图、缩略图显示和移除，未上传 · DCloud 警告 · 文件选择器对话框只能在由用户激活时显示`
- <span id="sample-wd-video-preview"></span>`wd-video-preview`　`点击后可见 .wd-video-preview video · 已播放本地视频`
- <span id="sample-wd-watermark"></span>`wd-watermark`　`可见 .wd-watermark canvas · 已检查画布像素`

## 业务使用位置

路径相对于仓库根目录，数字为标签起始行。

### wd-avatar

- `src/layouts/default.uvue`　159
- `src/pages/demo-session/demo-session.uvue`　113
- `src/pages/profile/profile.uvue`　109

### wd-button

- `src/components/WorkspaceOverview.uvue`　242、248、292、300、352、430
- `src/pages/about/about.uvue`　60
- `src/pages/demo-session/components/DemoFilePanel.uvue`　185、205、213、221、223
- `src/pages/demo-session/demo-session.uvue`　127、137、141
- `src/pages/login/components/DemoLoginForm.uvue`　163
- `src/pages/login/login.uvue`　102
- `src/pages/phase0-pages/components/PlaygroundDevice.uvue`　135、140、149、153、160、163
- `src/pages/phase0-pages/components/PlaygroundNotice.uvue`　61、62
- `src/pages/phase0-pages/components/PlaygroundRequests.uvue`　238、250、262、270、279、288、289、307、308、309、323、324、335、336、337
- `src/pages/phase0-pages/components/PlaygroundStorage.uvue`　62、65、66
- `src/pages/phase0-pages/phase0-pages.uvue`　280、288、301、315、383、393
- `src/pages/profile/components/ProfilePreferences.uvue`　109
- `src/pages/profile/profile.uvue`　130、179、197、200
- `src/pages/tasks/TaskFilters.uvue`　205、208、217、227、244、263、274、296、311
- `src/pages/tasks/TaskResults.uvue`　119、128、135、141
- `src/pages/tasks/tasks.uvue`　183、206
- `src/subpackages/task/components/TaskEditor.uvue`　180、198、199、200、206、208
- `src/subpackages/task/detail.uvue`　129、141、149
- `src/subpackages/task/form.uvue`　204、227、236、243

### wd-cell

- `src/pages/about/about.uvue`　39、40、42、43、44、45、49、50、51、52、53、54
- `src/pages/phase0-pages/components/PlaygroundDevice.uvue`　151、152
- `src/pages/phase0-pages/phase0-pages.uvue`　358
- `src/pages/profile/components/ProfilePreferences.uvue`　36、71、94、123、142
- `src/pages/profile/profile.uvue`　145
- `src/pages/tasks/TaskResults.uvue`　61

### wd-cell-group

- `src/pages/about/about.uvue`　38

### wd-checkbox

- `src/components/WorkspaceOverview.uvue`　318

### wd-circle

- `src/components/DashboardSummary.uvue`　26

### wd-config-provider

- `src/layouts/default.uvue`　117

### wd-datetime-picker

- `src/pages/tasks/TaskFilters.uvue`　277
- `src/subpackages/task/components/TaskEditor.uvue`　183

### wd-empty

- `src/components/WorkspaceOverview.uvue`　289、297
- `src/pages/phase0-pages/components/PlaygroundRequests.uvue`　267、274、283、291、298
- `src/pages/phase0-pages/phase0-pages.uvue`　378
- `src/pages/tasks/TaskResults.uvue`　114、123、132
- `src/pages/tasks/tasks.uvue`　203
- `src/subpackages/task/detail.uvue`　138
- `src/subpackages/task/form.uvue`　224、231、240

### wd-icon

- `src/components/DashboardSummary.uvue`　43
- `src/components/DevRouteExplorer.uvue`　116、124、141
- `src/components/WorkspaceOverview.uvue`　236、263、281、335、344、365、385、399、413
- `src/layouts/default.uvue`　126、145、161
- `src/pages/about/about.uvue`　33、46
- `src/pages/demo-session/components/DemoFilePanel.uvue`　176、208
- `src/pages/login/components/DemoLoginForm.uvue`　159、166
- `src/pages/login/login.uvue`　90
- `src/pages/phase0-pages/phase0-pages.uvue`　251、255、259、361
- `src/pages/profile/components/ProfilePreferences.uvue`　46、82、105、126、145
- `src/pages/profile/profile.uvue`　126、156
- `src/pages/tasks/TaskFilters.uvue`　289
- `src/pages/tasks/TaskResults.uvue`　71、72、73、94
- `src/subpackages/task/components/TaskDetails.uvue`　26、41、48、55

### wd-img

- `src/components/WorkspaceOverview.uvue`　231
- `src/pages/login/login.uvue`　85
- `src/pages/profile/profile.uvue`　104

### wd-input

- `src/components/DevRouteExplorer.uvue`　128
- `src/pages/login/components/DemoLoginForm.uvue`　131、145
- `src/pages/phase0-pages/phase0-pages.uvue`　266
- `src/pages/tasks/TaskFilters.uvue`　192
- `src/subpackages/task/components/TaskEditor.uvue`　130、187

### wd-loading

- `src/components/WorkspaceOverview.uvue`　296、317
- `src/pages/demo-session/demo-session.uvue`　142
- `src/pages/login/login.uvue`　99
- `src/pages/phase0-pages/components/PlaygroundRequests.uvue`　265
- `src/pages/profile/profile.uvue`　99
- `src/pages/tasks/TaskResults.uvue`　111、113
- `src/pages/tasks/tasks.uvue`　210
- `src/subpackages/task/detail.uvue`　137
- `src/subpackages/task/form.uvue`　223

### wd-popup

- `src/components/DevRouteExplorer.uvue`　119
- `src/pages/profile/profile.uvue`　191

### wd-radio

- `src/subpackages/task/components/TaskEditor.uvue`　163、164、165、171、172、173

### wd-radio-group

- `src/subpackages/task/components/TaskEditor.uvue`　162、170

### wd-switch

- `src/pages/profile/components/ProfilePreferences.uvue`　52、88

### wd-tag

- `src/components/WorkspaceOverview.uvue`　340

### wd-text

- `src/components/DashboardSummary.uvue`　27、28
- `src/pages/phase0-pages/components/PlaygroundRequests.uvue`　277、294
- `src/pages/phase0-pages/phase0-pages.uvue`　381
- `src/pages/tasks/TaskResults.uvue`　117、126
- `src/subpackages/task/form.uvue`　234

### wd-textarea

- `src/subpackages/task/components/TaskEditor.uvue`　148

## 如何更新

扫描 `src` 下的 `.uvue` 和 `.vue` 文件，按 Vue 模板语法树统计直接标签。每个标签在源码中只计一次，包含条件编译分支。循环渲染次数、注释、普通文本、依赖内部组件和动态组件均不计入。

示例页面来自 `tests/wot-lab`。调整示例或更换依赖后，先按[检查指南](./checks.md)准备浏览器环境，运行 `npm run test:wot` 更新 `docs/site/wot-results.json`。

业务模板或样例结果有变动时，在根目录重新生成清单。检查模式只比较当前文件，不启动浏览器。

```sh
npm run wot:inventory
npm run wot:inventory -- --check
```
