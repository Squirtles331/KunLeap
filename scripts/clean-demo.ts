import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import pkg from '../package.json' with { type: 'json' }
import type { ProjectOptions } from './templates.ts'
import { copySources, projectFiles, projectScripts } from './templates.ts'

// 仅复用 Basic 中与示例页面无关的启动配置。
const basic = ['vite.config.ts', '.env.example', 'src/env.d.ts', 'src/main.ts', 'src/App.uvue']
const clean = ['README.md', 'src/pages.json', 'src/pages/index/index.uvue', 'tsconfig.json']
const files = [...projectFiles.filter(file => !clean.includes(file)), ...basic, ...clean]
const dependencies = Object.fromEntries(
	Object.entries(pkg.dependencies).filter(
		([name]) =>
			name.startsWith('@dcloudio/') || ['vue', '@wot-ui/x', '@uni-helper/uni-network'].includes(name),
	),
)
const devDependencies = Object.fromEntries(
	Object.entries(pkg.devDependencies).filter(([name]) =>
		[
			'@dcloudio/uni-uts-v1',
			'@types/node',
			'@uni-helper/vite-plugin-uni-components',
			'@uni-helper/vite-plugin-uni-manifest',
			'sass',
			'tslib',
			'typescript',
			'vue-tsc',
		].includes(name),
	),
)
const manifest = {
	name: pkg.name,
	version: pkg.version,
	private: true,
	license: pkg.license,
	type: pkg.type,
	engines: pkg.engines,
	scripts: projectScripts,
	dependencies,
	devDependencies,
	overrides: Object.fromEntries(
		Object.entries(pkg.overrides).filter(([name]) => !name.startsWith('@uni-helper/uni-use@')),
	),
}

export function previewCleanProject() {
	return { files: [...files, 'package.json'].sort(), dependencies, devDependencies }
}

export function exportCleanProject(output: string, options: ProjectOptions = {}): string[] {
	copySources(
		output,
		files,
		file => {
			if (basic.includes(file)) return join('templates/basic', file)
			if (clean.includes(file)) return join('templates/clean', file)
			return file
		},
		options,
	)
	const outputFiles = previewCleanProject().files
	if (options.dryRun) return outputFiles
	writeFileSync(join(output, 'package.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
	// 由 npm 自身裁剪新目录的锁文件。离线、禁止生命周期脚本，不修改来源工程。
	const npm = process.env.npm_execpath
	const args = [
		'install',
		'--package-lock-only',
		'--offline',
		'--ignore-scripts',
		'--strict-peer-deps',
		'--no-audit',
		'--no-fund',
	]
	const npmCli =
		npm ??
		(process.platform === 'win32'
			? join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')
			: null)
	execFileSync(npmCli === null ? 'npm' : process.execPath, npmCli === null ? args : [npmCli, ...args], {
		cwd: output,
		stdio: 'inherit',
		windowsHide: true,
	})
	return outputFiles
}

if (import.meta.main) {
	const [directory, ...extra] = process.argv.slice(2)
	if (!directory || extra.length > 0 || (directory.startsWith('-') && directory !== '--dry-run')) {
		throw new Error('Usage: npm run clean:demo -- <new-directory> | --dry-run')
	}
	if (directory === '--dry-run') process.stdout.write(JSON.stringify(previewCleanProject(), null, 2) + '\n')
	else exportCleanProject(resolve(directory))
}
