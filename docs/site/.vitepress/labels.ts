export const groups = {
  基础与布局: 'button 按钮 icon 图标 text 文本 config-provider 全局配置 row 行 col 列 gap 间距 divider 分割线 resize 尺寸监听 sticky 吸顶 sticky-box 吸顶容器 root-portal 根节点传送 portal-host 弹层挂载点',
  表单与输入: 'form 表单 form-item 表单项 input 输入框 textarea 多行输入 input-number 计数器 search 搜索框 password-input 密码输入 keyboard 键盘 switch 开关 checkbox 复选框 checkbox-group 复选框组 radio 单选框 radio-group 单选框组 rate 评分 slider 滑块 signature 签名 slide-verify 滑动验证 upload 上传',
  日期与选择: 'calendar 日历 calendar-view 日历面板 datetime-picker 日期时间选择 datetime-picker-view 日期时间面板 picker 选择器 picker-view 选择面板 select-picker 多选面板 cascader 级联选择 segmented 分段选择 drop-menu 下拉菜单 drop-menu-item 菜单项 sort-button 排序按钮',
  导航与定位: 'navbar 导航栏 navbar-capsule 胶囊按钮 tabbar 标签栏 tabbar-item 标签栏项 tabs 标签页 tab 标签面板 sidebar 侧边栏 sidebar-item 侧栏项 index-bar 索引栏 index-anchor 索引锚点 backtop 返回顶部 steps 步骤条 step 步骤 pagination 分页 fab 悬浮按钮',
  信息展示: 'avatar 头像 avatar-group 头像组 badge 徽标 tag 标签 card 卡片 cell 单元格 cell-group 单元格组 grid 宫格 grid-item 宫格项 table 表格 table-column 表格列 collapse 折叠面板 collapse-item 折叠项 circle 环形进度 progress 进度条 count-down 倒计时 count-to 数字滚动 notice-bar 通知栏 rich-text 富文本 watermark 水印',
  图片与媒体: 'img 图片 image-preview 图片预览 img-cropper 图片裁剪 video-preview 视频预览 swiper 轮播图 swiper-nav 轮播指示器 bar-code 条形码 qr-code 二维码',
  反馈与交互: 'loading 加载中 loadmore 加载更多 empty 空状态 skeleton 骨架屏 popup 弹出层 dialog 对话框 toast 轻提示 notify 消息通知 action-sheet 动作面板 overlay 遮罩 curtain 幕帘 floating-panel 浮动面板 popover 气泡菜单 tooltip 文字提示 swipe-action 滑动操作 tour 漫游引导 transition 过渡动画',
}

export const names = new Map<string, string>()
for (const group of Object.values(groups)) {
  const pairs = group.split(' ')
  for (let i = 0; i < pairs.length; i += 2) names.set('wd-' + pairs[i], pairs[i + 1])
}
