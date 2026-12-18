import { names, scenarios } from './catalog.ts'
import { examples } from './examples.ts'

export function renderExample(tag: string): string {
	const example = examples[tag]
	if (!example) throw new Error('Unknown Wot UI X example ' + tag)
	const scroll =
		tag === 'wd-backtop'
			? `import { onPageScroll } from '@dcloudio/uni-app'
const offset = ref(0)
onPageScroll(event => { offset.value = event.scrollTop })
`
			: ''
	return `<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { providePagePortal } from '@wot-ui/x/composables/use-page-portal'
${scroll}${example.setup ?? ''}
const portal = providePagePortal()
onUnmounted(() => { portal.dispose() })
</script>

<template>
  <wd-config-provider>
    <view class="lab-case">
      <text class="lab-heading">${tag}</text>
      ${example.template}
    </view>
    <wd-portal-host />
  </wd-config-provider>
</template>

<style>
.lab-case { display: flex; flex-direction: column; padding: 24px; }
.lab-heading { font-size: 20px; font-weight: 600; color: #16453f; margin-bottom: 26px; }
.lab-layer { padding: 40px; background-color: #ffffff; }
</style>
`
}

export function renderDirectory(tags: string[]): string {
	return `<script setup lang="ts">
import { computed, ref } from 'vue'
const keyword = ref('')
const demos = ${JSON.stringify(scenarios.map(scene => ({ title: scene.title, label: scene.goal, tag: scene.tags[0] })))}
const entries = ${JSON.stringify(tags.map(tag => ({ tag, name: names.get(tag) })))}
const results = computed(() => {
  const term = keyword.value.trim().toLowerCase()
  return entries.filter(item => item.tag.includes(term) || item.name.includes(term))
})
function visit(tag: string): void {
  uni.navigateTo({ url: '/pages/' + tag + '/' + tag })
}
</script>
<template>
  <view class="lab-index">
    <wd-text text="Wot UI X 组件实验室" size="22px" bold />
    <wd-search v-model="keyword" placeholder="输入中文名称或 wd- 标签" placeholder-left hide-cancel />
    <wd-cell-group v-if="keyword.trim().length === 0" title="按功能体验" custom-class="lab-scenes">
      <wd-cell v-for="scene in demos" :key="scene.tag" :title="scene.title" :label="scene.label" clickable is-link @click="visit(scene.tag)" />
    </wd-cell-group>
    <wd-cell-group v-if="results.length > 0" :title="'全部组件 · ' + results.length" custom-class="lab-components">
      <wd-cell v-for="item in results" :key="item.tag" :title="item.name" :value="item.tag" clickable is-link @click="visit(item.tag)" />
    </wd-cell-group>
    <wd-empty v-else tip="没有匹配的组件" />
  </view>
</template>
<style>
.lab-index { padding: 20px; }
</style>`
}
