export const groups = {
	基础与布局:
		'button 按钮 icon 图标 text 文本 config-provider 全局配置 row 行 col 列 gap 间距 divider 分割线 resize 尺寸监听 sticky 吸顶 sticky-box 吸顶容器 root-portal 根节点传送 portal-host 弹层挂载点',
	表单与输入:
		'form 表单 form-item 表单项 input 输入框 textarea 多行输入 input-number 计数器 search 搜索框 password-input 密码输入 keyboard 键盘 switch 开关 checkbox 复选框 checkbox-group 复选框组 radio 单选框 radio-group 单选框组 rate 评分 slider 滑块 signature 签名 slide-verify 滑动验证 upload 上传',
	日期与选择:
		'calendar 日历 calendar-view 日历面板 datetime-picker 日期时间选择 datetime-picker-view 日期时间面板 picker 选择器 picker-view 选择面板 select-picker 多选面板 cascader 级联选择 segmented 分段选择 drop-menu 下拉菜单 drop-menu-item 菜单项 sort-button 排序按钮',
	导航与定位:
		'navbar 导航栏 navbar-capsule 胶囊按钮 tabbar 标签栏 tabbar-item 标签栏项 tabs 标签页 tab 标签面板 sidebar 侧边栏 sidebar-item 侧栏项 index-bar 索引栏 index-anchor 索引锚点 backtop 返回顶部 steps 步骤条 step 步骤 pagination 分页 fab 悬浮按钮',
	信息展示:
		'avatar 头像 avatar-group 头像组 badge 徽标 tag 标签 card 卡片 cell 单元格 cell-group 单元格组 grid 宫格 grid-item 宫格项 table 表格 table-column 表格列 collapse 折叠面板 collapse-item 折叠项 circle 环形进度 progress 进度条 count-down 倒计时 count-to 数字滚动 notice-bar 通知栏 rich-text 富文本 watermark 水印',
	图片与媒体:
		'img 图片 image-preview 图片预览 img-cropper 图片裁剪 video-preview 视频预览 swiper 轮播图 swiper-nav 轮播指示器 bar-code 条形码 qr-code 二维码',
	反馈与交互:
		'loading 加载中 loadmore 加载更多 empty 空状态 skeleton 骨架屏 popup 弹出层 dialog 对话框 toast 轻提示 notify 消息通知 action-sheet 动作面板 overlay 遮罩 curtain 幕帘 floating-panel 浮动面板 popover 气泡菜单 tooltip 文字提示 swipe-action 滑动操作 tour 漫游引导 transition 过渡动画',
}

export const names = new Map<string, string>()
for (const group of Object.values(groups)) {
	const pairs = group.split(' ')
	for (let i = 0; i < pairs.length; i += 2) {
		const tag = 'wd-' + pairs[i]
		const name = pairs[i + 1]
		if (!name || names.has(tag)) throw new Error('请核对组件名称和分组 ' + tag)
		names.set(tag, name)
	}
}

// 文档站和本地示例共用业务场景。一个场景的不同入口打开相同的可操作流程。
export const scenarios = [
	{
		title: '门店饮品',
		goal: '按库存筛选、比较价格和翻页',
		tags: ['wd-drop-menu', 'wd-drop-menu-item', 'wd-sort-button', 'wd-pagination'],
		steps: '翻到第 2 页，选择「在售」。列表应回到首页且只剩两款饮品。点击「按价格」，观察冰美式和柠檬茶的顺序。',
		reason: '商品的上下架状态决定可见范围，价格只改变顺序。先筛选，再排序，最后按页切片，条件变化就把页码重置为 1。',
	},
	{
		title: '读书会报名',
		goal: '校验昵称并给出报名结果',
		tags: ['wd-form', 'wd-form-item'],
		steps: '先空白提交，查看昵称下方的校验提示。再填写虚构昵称「小鹿」并确认报名。修改昵称，旧的成功提示随即消失。',
		reason: '表单在提交时统一校验，具体字段展示自己的错误。只有本次校验成功才显示报名结果。',
	},
	{
		title: '自助取件',
		goal: '输入六位数字并修正错误',
		tags: ['wd-keyboard', 'wd-password-input'],
		steps: '用触屏或浏览器移动设备模拟打开数字键盘。输入 246819，看到不匹配后退格，再输入 0。正确结果是「请到 8 号柜取件」。',
		reason: '六位取件码需要清楚显示输入进度，并允许退格重输。示例只比较本地固定演示码。真实取件要在服务端校验，普通账号登录继续使用文本和密码输入框。',
	},
	{
		title: '订单断线恢复',
		goal: '保留已加载订单并重试',
		tags: ['wd-loadmore', 'wd-skeleton', 'wd-loading'],
		steps: '点击列表底部的重试。冰美式应一直可见。恢复完成后，柠檬茶只追加一次，列表底部显示「已加载全部订单」。',
		reason: '已有的订单仍可阅读。只为尚未返回的行预留位置，并在列表底部说明重试与结束状态。示例用本地定时器模拟请求。',
	},
]
