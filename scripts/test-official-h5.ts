import { spawnSync } from 'node:child_process'
import { isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'

// 使用已完成自动化测试初始化的 HBuilderX，不自动下载插件或改写 Jest 配置。
const cli = process.env.HBUILDERX_CLI
if (!cli || !isAbsolute(cli))
	throw new Error('Set HBUILDERX_CLI to the absolute path of HBuilderX cli first.')
const project = fileURLToPath(new URL('../', import.meta.url))
const result = spawnSync(cli, ['uniapp.test', 'web-chrome', '--project', project], {
	cwd: project,
	stdio: 'inherit',
	shell: false,
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
