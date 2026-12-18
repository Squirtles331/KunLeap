import { once } from 'node:events'
import { loadEnv } from 'vite'
import { createDemoService } from '../tests/fixtures/demo-task/server.ts'
import { mockOrigin, planDevelopment } from './mock.ts'

const args = process.argv.slice(2)
const automatic = args[0] === '--auto'
if (automatic) args.shift()
const plan = planDevelopment(
	args,
	automatic,
	mode => loadEnv(mode, process.cwd(), 'KUNLEAP_').KUNLEAP_API_BASE_URL,
)
process.env.KUNLEAP_MOCK = String(plan.mock)
if (plan.mock) {
	// 先绑定回环端口，冲突时直接失败，不能把演示凭据交给占用端口的未知服务。
	const { server } = createDemoService()
	server.listen(5192, '127.0.0.1')
	await once(server, 'listening')
	server.unref()
	process.env.KUNLEAP_API_BASE_URL = mockOrigin
	console.log('[Mock] ' + mockOrigin + '/demo/v1 · 本机内存数据，服务退出后清空')
} else {
	console.log('[API] 使用已配置的服务，未启动 Mock')
}
process.argv.splice(2, process.argv.length - 2, 'dev', 'h5', ...plan.args)
await import('./uni.ts')
