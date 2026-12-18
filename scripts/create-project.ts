import { lstatSync, realpathSync } from 'node:fs'
import { basename, dirname, parse, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { exportCleanProject } from './clean-demo.ts'
import { exportTemplate } from './templates.ts'

const usage = `用法  node scripts/create-project.ts <新目录> [--template clean|basic|standard|enterprise] [--name <显示名称>] [--dry-run]

  clean       空白首页与最小工程依赖
  basic       首页、关于与 Wot UI X
  standard    工作台、事项和本机 Mock（默认）
  enterprise  额外包含角色、会话和文件演示

示例  node scripts/create-project.ts my-app --name "我的应用" --dry-run`

function projectDirectory(input: string): string {
	// 同级目录 ../my-app 可用，拒绝设备路径、保留名、歧义路径和链接跳转。
	if (!input || input.startsWith('-') || /^(?:[\\/]{2}|[A-Za-z]:[^\\/])/.test(input)) {
		throw new Error('请指定本地的新项目目录')
	}
	const parts = input.slice(parse(input).root.length).split(sep === '\\' ? /[\\/]/ : '/')
	let child = false
	for (const part of parts) {
		if (!part || part === '.') continue
		if (part === '..' && !child) continue
		if (
			/[<>:"|?*\\\p{Cc}]|[ .]$/u.test(part) ||
			/^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i.test(part) ||
			/^(?:\.git|node_modules)$/i.test(part)
		) {
			throw new Error('目标路径含保留名称或无效字符')
		}
		child = true
	}
	const target = resolve(input)
	const parent = dirname(target)
	if (!child || basename(target).startsWith('.')) throw new Error('请选择新的普通目录')
	const root = fileURLToPath(new URL('../', import.meta.url))
	const first = relative(root, target).split(sep)[0]
	if (first && /^(?:src|scripts|templates|tests|docs)$/i.test(first)) {
		throw new Error('不能在当前框架的源码目录内创建项目')
	}
	if (
		!lstatSync(parent, { throwIfNoEntry: false })?.isDirectory() ||
		relative(parent, realpathSync(parent)) !== ''
	) {
		throw new Error('请使用已存在且不含符号链接的父目录')
	}
	if (lstatSync(target, { throwIfNoEntry: false })) throw new Error('目标已存在，请换用新目录')
	return target
}

export function createProject(args: string[]) {
	const { values, positionals, tokens } = parseArgs({
		args,
		allowPositionals: true,
		tokens: true,
		options: {
			template: { type: 'string', default: 'standard' },
			name: { type: 'string' },
			'dry-run': { type: 'boolean', default: false },
		},
	})
	const flags = tokens.filter(token => token.kind === 'option').map(token => token.name)
	if (new Set(flags).size !== flags.length) throw new Error('同一选项只能指定一次')
	if (positionals.length !== 1 || !positionals[0]) throw new Error(usage)
	const directory = projectDirectory(positionals[0])
	const options = { displayName: values.name?.trim(), dryRun: values['dry-run'] }
	const template = values.template
	const files =
		template === 'clean'
			? exportCleanProject(directory, options)
			: exportTemplate(template, directory, options)
	return { directory, template, ...options, files, nextSteps: ['npm ci', 'npm run dev'] }
}

if (import.meta.main) {
	const args = process.argv.slice(2)
	if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
		console.log(usage)
	} else {
		try {
			const result = createProject(args)
			if (result.dryRun) console.log(JSON.stringify(result, null, 2))
			else {
				console.log(`已使用 ${result.template} 模板创建项目 ${result.directory}`)
				console.log('进入该目录，依次运行')
				for (const step of result.nextSteps) console.log('  ' + step)
				console.log('在浏览器中打开终端显示的本机地址。')
			}
		} catch (error) {
			console.error(error instanceof Error ? error.message : '项目创建失败')
			process.exitCode = 1
		}
	}
}
