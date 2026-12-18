// 同一业务流程的父子组件共用完整示例，文档和浏览器测试均从这里读取。
export const pickup = {
	setup: `const code = ref('')
const opened = ref(false)`,
	template: `<text>自助取件 · 演示码 246810。请使用触屏或浏览器触控模拟。</text>
      <wd-password-input :model-value="code" :focused="opened" :mask="false" @focus="opened = true" />
      <text v-if="code.length !== 6">已输入 {{ code.length }} 位</text>
      <text v-else>{{ code === '246810' ? '请到 8 号柜取件' : '演示码不匹配，请退格修改' }}</text>
      <wd-button text="输入取件码" @click="opened = true" />
      <wd-keyboard v-model="code" v-model:visible="opened" :maxlength="6" title="输入取件码" delete-text="退格" />`,
	action: '.wd-button',
}

export const registration = {
	setup: `import type { FormInstance, FormSchema } from '@wot-ui/x/components/wd-form/types'
const form = ref<FormInstance | null>(null)
const entry = ref({ nickname: '' })
const joined = ref(false)
const schema: FormSchema = {
  validate: () => entry.value.nickname.trim().length >= 2
    ? []
    : [{ path: ['nickname'], message: '请填写至少两个字的昵称' }],
}
async function register(): Promise<void> {
  if (form.value == null) return
  const result = await form.value.validate()
  joined.value = result.valid
}`,
	template: `<text>周六读书会 · 本地模拟报名</text>
      <wd-form ref="form" :model="entry" :schema="schema" validate-trigger="submit">
        <wd-form-item prop="nickname" title="演示昵称">
          <wd-input v-model="entry.nickname" placeholder="请使用虚构昵称" @input="joined = false" />
        </wd-form-item>
      </wd-form>
      <wd-button text="确认报名" @click="register" />
      <text v-if="joined">{{ entry.nickname.trim() }}，已预留读书会座位</text>`,
}

export const catalog = {
	setup: `import { computed } from 'vue'
const stock = ref(0)
const order = ref(0)
const page = ref(1)
const products = [
  { name: '桂花拿铁', price: 22, available: false },
  { name: '冰美式', price: 16, available: true },
  { name: '柠檬茶', price: 12, available: true },
  { name: '红茶', price: 9, available: false },
]
const matches = computed(() => {
  const rows = products.filter(item => stock.value === 0 || item.available)
  if (order.value !== 0) rows.sort((a, b) => (a.price - b.price) * order.value)
  return rows
})
const visible = computed(() => matches.value.slice((page.value - 1) * 2, page.value * 2))`,
	template: `<text>门店饮品 · 共 {{ matches.length }} 款</text>
      <wd-drop-menu>
        <wd-drop-menu-item v-model="stock" :options="[{ label: '全部', value: 0 }, { label: '在售', value: 1 }]" @change="page = 1" />
      </wd-drop-menu>
      <wd-sort-button v-model="order" title="按价格" @change="page = 1" />
      <wd-cell v-for="drink in visible" :key="drink.name" :title="drink.name" :value="drink.available ? '¥' + drink.price : '售罄'" />
      <wd-pagination v-model="page" :total="matches.length" :page-size="2" />`,
}

export const orders = {
	setup: `const state = ref<'error' | 'loading' | 'finished'>('error')
let timer = 0
function retry(): void {
  if (state.value !== 'error') return
  state.value = 'loading'
  timer = setTimeout(() => { state.value = 'finished' }, 900)
}
onUnmounted(() => { clearTimeout(timer) })`,
	template: `<text>最近订单 · 本地模拟断线</text>
      <wd-cell title="冰美式" value="已取餐" />
      <wd-skeleton v-if="state === 'loading'" :loading="true" theme="paragraph" />
      <wd-cell v-if="state === 'finished'" title="柠檬茶" value="已取餐" />
      <wd-loadmore :state="state" error-text="连接中断，点击重试" finished-text="已加载全部订单" @reload="retry">
        <template #loading>
          <wd-loading text="正在恢复订单" />
        </template>
      </wd-loadmore>`,
	action: '.wd-loadmore',
}
