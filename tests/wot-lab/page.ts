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
const tags = ${JSON.stringify(tags)}
function visit(tag: string): void {
  uni.navigateTo({ url: '/pages/' + tag + '/' + tag })
}
</script>
<template>
  <view class="lab-index">
    <text class="lab-title">Wot UI X · ${tags.length} 个独立示例</text>
    <wd-cell v-for="tag in tags" :key="tag" :title="tag" clickable is-link @click="visit(tag)" />
  </view>
</template>
<style>
.lab-index { padding: 20px; }
.lab-title { color: #16453f; font-size: 21px; font-weight: 600; margin-bottom: 16px; }
</style>`
}
