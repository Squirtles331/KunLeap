// 仅供隔离的组件实验页和文档使用。proof 指向组件实际输出，避免把页面容器误判成组件。
export type Example = {
	template: string
	setup?: string
	proof?: string
	text?: string
	action?: string
	outcome?: string
}

function sample(template: string, proof?: string, text?: string): Example {
	return { template, proof, text }
}

function field(template: string, initial: string, proof?: string): Example {
	return { template, setup: 'const value = ref(' + initial + ')', proof }
}

function choice(
	template: string,
	initial: string,
	action: string,
	expected: string,
	proof?: string,
): Example {
	return {
		...field(template + '\n<text>当前值 · {{ value }}</text>', initial, proof),
		action,
		outcome: '当前值 · ' + expected,
	}
}

function overlay(template: string, proof?: string, text?: string): Example {
	return {
		setup: 'const opened = ref(false)',
		template: '<wd-button class="lab-open" text="打开示例" @click="opened = true" />\n' + template,
		action: '.lab-open',
		proof,
		text,
	}
}

function service(name: string, method: string, call: string, proof: string, text?: string): Example {
	return {
		setup:
			'import { ' +
			method +
			" } from '@wot-ui/x/components/wd-" +
			name +
			"/index'\nconst api = " +
			method +
			'()',
		template: '<wd-button class="lab-open" text="打开示例" @click="' + call + '" />\n<wd-' + name + ' />',
		action: '.lab-open',
		proof,
		text,
	}
}

const avatarGroup = '<wd-avatar-group><wd-avatar text="陈" /><wd-avatar text="李" /></wd-avatar-group>'
const collapse =
	'<wd-collapse v-model="value"><wd-collapse-item name="a" title="营业时间"><text>周一至周五</text></wd-collapse-item></wd-collapse>'
const form =
	'<wd-form :model="value"><wd-form-item prop="name" title="姓名"><wd-input v-model="value.name" /></wd-form-item></wd-form>'
const grid =
	'<wd-grid :column="2"><wd-grid-item icon="home" text="首页" /><wd-grid-item icon="plus" text="新建" /></wd-grid>'
const indexBar =
	'<wd-index-bar><wd-index-anchor index="A" /><wd-cell title="安徽" /><wd-index-anchor index="B" /><wd-cell title="北京" /></wd-index-bar>'
const radio =
	'<wd-radio-group v-model="value"><wd-radio value="train"><text>高铁</text></wd-radio><wd-radio value="bus"><text>巴士</text></wd-radio></wd-radio-group>'
const row =
	'<wd-row :gutter="8"><wd-col :span="12"><text>左栏</text></wd-col><wd-col :span="12"><text>右栏</text></wd-col></wd-row>'
const sidebar =
	'<wd-sidebar v-model="value"><wd-sidebar-item label="咖啡" value="coffee" /><wd-sidebar-item label="果茶" value="tea" /></wd-sidebar>'
const steps = '<wd-steps :active="1"><wd-step title="下单" /><wd-step title="配送" /></wd-steps>'
const tabbar =
	'<wd-tabbar v-model="value" :fixed="false"><wd-tabbar-item title="首页" name="one" icon="home" /><wd-tabbar-item title="消息" name="two" icon="chat" /></wd-tabbar>'
const tabs =
	'<wd-tabs v-model="value"><wd-tab title="周一" name="day"><text>项目例会</text></wd-tab><wd-tab title="周二" name="next"><text>用户访谈</text></wd-tab></wd-tabs>'
const table = `<wd-table :data="[{ city: '杭州', count: 18 }, { city: '宁波', count: 9 }]"><wd-table-column prop="city" label="城市" /><wd-table-column prop="count" label="数量" /></wd-table>`
const menu = `<wd-drop-menu><wd-drop-menu-item v-model="value" :options="[{ label: '全部', value: 0 }, { label: '在售', value: 1 }]" /></wd-drop-menu>`
const columns = `[{ label: '杭州', value: 'hz' }, { label: '宁波', value: 'nb' }]`
const portal = '<wd-root-portal><view class="lab-layer"><text>已挂载到页面宿主</text></view></wd-root-portal>'
const calendar = 'const value = ref(Date.now())'
const datePicker = (template: string, proof: string): Example => ({
	...overlay(template, proof),
	setup: calendar + '\nconst opened = ref(false)',
})

export const examples: Record<string, Example> = {
	'wd-action-sheet': overlay(
		`<wd-action-sheet v-model="opened" :actions="[{ name: '复制' }, { name: '收藏' }]" title="可用操作" />`,
		'.wd-action-sheet__title',
		'可用操作',
	),
	'wd-avatar': sample('<wd-avatar text="陈" />', '.wd-avatar', '陈'),
	'wd-avatar-group': sample(avatarGroup, '.wd-avatar-group .wd-avatar', '陈'),
	'wd-backtop': sample(
		'<view style="height: 1400px"><text>长内容，向下滚动后返回顶部</text></view><wd-backtop :scroll-top="offset" text="顶部" />',
		'.wd-backtop',
	),
	'wd-badge': sample(
		'<wd-badge :value="8"><wd-icon name="bell" :size="28" /></wd-badge>',
		'.wd-badge',
		'8',
	),
	'wd-bar-code': sample('<wd-bar-code value="KL2026" />', '.wd-bar-code canvas'),
	'wd-button': {
		...field('<wd-button text="加入清单" @click="value++" /><text>已加入 {{ value }} 项</text>', '0'),
		action: '.wd-button',
		outcome: '已加入 1 项',
	},
	'wd-calendar': datePicker(
		'<wd-calendar v-model="value" v-model:visible="opened" title="选择日期" />',
		'.wd-calendar-view',
	),
	'wd-calendar-view': { template: '<wd-calendar-view v-model="value" />', setup: calendar },
	'wd-card': sample(
		'<wd-card title="计划"><text>完成本周阅读</text></wd-card>',
		'.wd-card',
		'完成本周阅读',
	),
	'wd-cascader': overlay(
		`<wd-cascader v-model:visible="opened" :options="[{ value: 'zj', text: '浙江', children: [{ value: 'hz', text: '杭州' }] }]" title="选择地区" />`,
		'.wd-cascader',
		'浙江',
	),
	'wd-cell': sample('<wd-cell title="收件人" value="陈明" />', '.wd-cell', '陈明'),
	'wd-cell-group': sample(
		'<wd-cell-group title="联系方式"><wd-cell title="城市" value="杭州" /></wd-cell-group>',
		'.wd-cell-group',
		'杭州',
	),
	'wd-checkbox': choice(
		'<wd-checkbox v-model="value"><text>保留草稿</text></wd-checkbox>',
		'true',
		'.wd-checkbox',
		'false',
	),
	'wd-checkbox-group': field(
		'<wd-checkbox-group v-model="value"><wd-checkbox name="a"><text>周一</text></wd-checkbox><wd-checkbox name="b"><text>周二</text></wd-checkbox></wd-checkbox-group>',
		"['a']",
		'.wd-checkbox-group .wd-checkbox',
	),
	'wd-circle': sample('<wd-circle :model-value="72" text="72%" />', '.wd-circle', '72%'),
	'wd-col': sample(row, '.wd-col', '左栏'),
	'wd-collapse': field(collapse, "['a']"),
	'wd-collapse-item': field(collapse, "['a']"),
	'wd-config-provider': sample(
		'<wd-config-provider :button="{ round: true }"><wd-button text="圆角按钮" /></wd-config-provider>',
		'.wd-config-provider .wd-button',
		'圆角按钮',
	),
	'wd-count-down': sample('<wd-count-down :time="90000" format="mm:ss" />'),
	'wd-count-to': sample('<wd-count-to :end-val="128" :duration="250" />', '.wd-count-to', '128'),
	'wd-curtain': overlay('<wd-curtain v-model="opened" src="/static/coast.png" />', '.wd-curtain'),
	'wd-datetime-picker': datePicker(
		'<wd-datetime-picker v-model="value" v-model:visible="opened" title="预约时段" />',
		'.wd-datetime-picker__panel .wd-picker-view__column-item--active',
	),
	'wd-datetime-picker-view': {
		template: '<wd-datetime-picker-view v-model="value" />',
		setup: calendar,
		proof: '.wd-picker-view__column-item--active',
	},
	'wd-dialog': service(
		'dialog',
		'useDialog',
		"api.alert('明天见').catch(() => {})",
		'.wd-dialog',
		'明天见',
	),
	'wd-divider': sample('<wd-divider>本周</wd-divider>', '.wd-divider', '本周'),
	'wd-drop-menu': field(menu, '0'),
	'wd-drop-menu-item': {
		...field(menu, '0', '.wd-drop-menu__option'),
		action: '.wd-drop-menu__option',
		outcome: '在售',
	},
	'wd-empty': sample('<wd-empty tip="暂无收藏" />', '.wd-empty', '暂无收藏'),
	'wd-fab': sample('<wd-fab><wd-button text="新增" /></wd-fab>', '.wd-fab__trigger'),
	'wd-floating-panel': sample(
		'<wd-floating-panel :height="180" :anchors="[180,360]"><text>附近门店</text></wd-floating-panel>',
		'.wd-floating-panel',
		'附近门店',
	),
	'wd-form': field(form, "{ name: '小陈' }", '.wd-form input'),
	'wd-form-item': field(form, "{ name: '小陈' }", '.wd-form-item input'),
	'wd-gap': sample('<text>上方内容</text><wd-gap :height="28" bg-color="#bbded9" /><text>下方内容</text>'),
	'wd-grid': sample(grid, '.wd-grid', '首页'),
	'wd-grid-item': sample(grid, '.wd-grid-item', '首页'),
	'wd-icon': sample('<wd-icon name="check-circle-fill" color="#087b68" :size="32" />'),
	'wd-image-preview': service(
		'image-preview',
		'useImagePreview',
		"api.previewImage(['/static/coast.png', '/static/portrait.png'])",
		'.wd-image-preview img',
	),
	'wd-img': sample('<wd-img src="/static/portrait.png" :width="88" :height="88" round />', '.wd-img img'),
	'wd-img-cropper': overlay(
		'<wd-img-cropper v-model="opened" img-src="/static/portrait.png" />',
		'.wd-img-cropper__img img',
	),
	'wd-index-anchor': sample(indexBar, '.wd-index-anchor', 'A'),
	'wd-index-bar': sample(indexBar, '.wd-index-bar', '安徽'),
	'wd-input': field(
		'<wd-input v-model="value" placeholder="填写姓名" clearable /><text>已填写 · {{ value }}</text>',
		"'小陈'",
		'.wd-input input',
	),
	'wd-input-number': field('<wd-input-number v-model="value" :min="1" :max="12" />', '3'),
	'wd-keyboard': overlay(
		'<wd-keyboard v-model:visible="opened" title="输入编号" />',
		'.wd-keyboard .wd-key',
	),
	'wd-loading': sample('<wd-loading text="正在加载" />', '.wd-loading', '正在加载'),
	'wd-loadmore': sample(
		'<wd-loadmore state="finished" finished-text="已经到底了" />',
		'.wd-loadmore',
		'已经到底了',
	),
	'wd-navbar': sample('<wd-navbar title="我的日程" left-arrow />', '.wd-navbar', '我的日程'),
	'wd-navbar-capsule': sample(
		'<wd-navbar title="我的日程"><template #left><wd-navbar-capsule /></template></wd-navbar>',
	),
	'wd-notice-bar': sample(
		'<wd-notice-bar text="门店周六开放" :scrollable="false" />',
		'.wd-notice-bar',
		'门店周六开放',
	),
	'wd-notify': service(
		'notify',
		'useNotify',
		"api.showNotify({ message: '提交成功', duration: 7000 })",
		'.wd-notify',
		'提交成功',
	),
	'wd-overlay': overlay(
		'<wd-overlay :show="opened" @click="opened = false"><view class="lab-layer"><text>点击关闭遮罩</text></view></wd-overlay>',
		'.wd-overlay',
		'点击关闭遮罩',
	),
	'wd-pagination': field('<wd-pagination v-model="value" :total="56" :page-size="10" />', '1'),
	'wd-password-input': field('<wd-password-input v-model="value" info="六位数字" />', "'123'"),
	'wd-picker': overlay(
		`<wd-picker v-model:visible="opened" :columns="${columns}" title="城市" />`,
		'.wd-picker-view',
	),
	'wd-picker-view': field(`<wd-picker-view v-model="value" :columns="${columns}" />`, "['hz']"),
	'wd-popover': {
		...field(
			'<wd-popover v-model="value" content="复制链接"><wd-button text="分享" /></wd-popover>',
			'false',
			'.wd-popover__inner',
		),
		action: '.wd-popover__target',
		text: '复制链接',
	},
	'wd-popup': overlay(
		'<wd-popup v-model="opened" position="center" closable><view class="lab-layer"><text>弹出内容</text></view></wd-popup>',
		'.wd-popup__panel',
		'弹出内容',
	),
	'wd-portal-host': sample(portal, '.wd-portal-host .lab-layer', '已挂载到页面宿主'),
	'wd-progress': sample('<wd-progress :percentage="65" :duration="200" />', '.wd-progress', '65'),
	'wd-qr-code': sample('<wd-qr-code text="KunLeap offline" :size="180" />', '.wd-qr-code canvas'),
	'wd-radio': choice(radio, "'train'", '.wd-radio:has-text("巴士")', 'bus'),
	'wd-radio-group': choice(radio, "'train'", '.wd-radio:has-text("巴士")', 'bus'),
	'wd-rate': field('<wd-rate v-model="value" :num="5" />', '4'),
	'wd-resize': sample(
		'<wd-resize><view class="lab-layer"><text>可调整宽度的内容</text></view></wd-resize>',
		'.wd-resize__container',
		'可调整宽度的内容',
	),
	'wd-rich-text': sample(
		`<wd-rich-text content="<p>本周<strong>计划</strong></p>" />`,
		'.wd-rich-text',
		'计划',
	),
	'wd-root-portal': sample(portal, '.wd-root-portal .lab-layer', '已挂载到页面宿主'),
	'wd-row': sample(row, '.wd-row', '右栏'),
	'wd-search': field(
		'<wd-search v-model="value" placeholder="搜索城市" /><text>已填写 · {{ value }}</text>',
		"'杭州'",
		'.wd-search input',
	),
	'wd-segmented': choice(
		`<wd-segmented v-model:value="value" :options="['日', '周', '月']" />`,
		"'周'",
		'.wd-segmented__item:has-text("月")',
		'月',
	),
	'wd-select-picker': {
		...overlay(
			`<wd-select-picker v-model="value" v-model:visible="opened" :columns="${columns}" title="城市" />`,
			'.wd-select-picker',
			'杭州',
		),
		setup: "const opened = ref(false)\nconst value = ref(['hz'])",
	},
	'wd-sidebar': choice(sidebar, "'coffee'", '.wd-sidebar-item:has-text("果茶")', 'tea'),
	'wd-sidebar-item': choice(sidebar, "'coffee'", '.wd-sidebar-item:has-text("果茶")', 'tea'),
	'wd-signature': sample('<wd-signature :height="200" />', '.wd-signature canvas'),
	'wd-skeleton': sample('<wd-skeleton :loading="true" theme="paragraph" />', '.wd-skeleton__row'),
	'wd-slide-verify': sample('<wd-slide-verify text="向右滑动" />', '.wd-slide-verify', '向右滑动'),
	'wd-slider': field('<wd-slider v-model="value" :min="0" :max="100" />', '40'),
	'wd-sort-button': field('<wd-sort-button v-model="value" title="按价格" />', '0'),
	'wd-step': sample(steps, '.wd-step', '下单'),
	'wd-steps': sample(steps, '.wd-steps', '配送'),
	'wd-sticky': sample(
		'<wd-sticky><wd-cell title="置顶信息" /></wd-sticky><view style="height: 1300px" />',
		'.wd-sticky',
		'置顶信息',
	),
	'wd-sticky-box': sample(
		'<wd-sticky-box><wd-sticky><wd-cell title="分组信息" /></wd-sticky><view style="height: 1300px" /></wd-sticky-box>',
		'.wd-sticky-box',
		'分组信息',
	),
	'wd-swipe-action': sample(
		'<wd-swipe-action><wd-cell title="向左滑动" /><template #right><wd-button text="收藏" /></template></wd-swipe-action>',
		'.wd-swipe-action',
		'向左滑动',
	),
	'wd-swiper': sample(
		`<wd-swiper :list="['/static/coast.png', '/static/portrait.png']" :height="180" :autoplay="false" />`,
		'.wd-swiper img',
	),
	'wd-swiper-nav': sample('<wd-swiper-nav :total="4" :current="1" />'),
	'wd-switch': {
		...field("<wd-switch v-model=\"value\" /><text>{{ value ? '已开启' : '已关闭' }}</text>", 'false'),
		action: '.wd-switch',
		outcome: '已开启',
	},
	'wd-tab': choice(
		tabs,
		"'day'",
		'.wd-tabs__nav-item:has-text("周二")',
		'next',
		'.wd-tab:has-text("用户访谈")',
	),
	'wd-tabbar': choice(tabbar, "'one'", '.wd-tabbar-item:has-text("消息")', 'two'),
	'wd-tabbar-item': choice(tabbar, "'one'", '.wd-tabbar-item:has-text("消息")', 'two'),
	'wd-table': sample(table, '.wd-table', '杭州'),
	'wd-table-column': sample(table, '.wd-table__value', '杭州'),
	'wd-tabs': choice(tabs, "'day'", '.wd-tabs__nav-item:has-text("周二")', 'next'),
	'wd-tag': sample('<wd-tag>已确认</wd-tag>', '.wd-tag', '已确认'),
	'wd-text': sample('<wd-text text="一段说明" />', '.wd-text', '一段说明'),
	'wd-textarea': field(
		'<wd-textarea v-model="value" :maxlength="80" show-word-limit /><text>已填写 · {{ value }}</text>',
		"'行程备注'",
		'.wd-textarea textarea',
	),
	'wd-toast': service(
		'toast',
		'useToast',
		"api.show({ msg: '操作成功', duration: 7000 })",
		'.wd-toast',
		'操作成功',
	),
	'wd-tooltip': {
		...field(
			'<wd-tooltip v-model="value" content="保存后可继续修改"><wd-button text="提示" /></wd-tooltip>',
			'false',
			'.wd-tooltip__inner',
		),
		action: '.wd-tooltip__target',
		text: '保存后可继续修改',
	},
	'wd-tour': overlay(
		`<view id="guide"><text>第一站</text></view><wd-tour v-model="opened" :steps="[{ element: '#guide', content: '先看这里' }]" />`,
		'.wd-tour',
		'先看这里',
	),
	'wd-transition': sample(
		'<wd-transition :show="true"><text>淡入内容</text></wd-transition>',
		'.wd-transition',
		'淡入内容',
	),
	'wd-upload': sample('<wd-upload :auto-upload="false" :limit="2" />'),
	'wd-video-preview': service(
		'video-preview',
		'useVideoPreview',
		"api.previewVideo({ url: '/static/sample.webm', poster: '/static/coast.png', title: '离线样片' })",
		'.wd-video-preview video',
	),
	'wd-watermark': sample(
		'<view style="position: relative; height: 220px"><text>本地内容</text><wd-watermark content="仅供预览" :full-screen="false" /></view>',
		'.wd-watermark canvas',
	),
}
