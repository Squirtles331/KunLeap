import { createHash, randomUUID } from 'node:crypto'
import {
	closeSync,
	fstatSync,
	lstatSync,
	openSync,
	readFileSync,
	renameSync,
	unlinkSync,
	writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Wot UI X (MIT, Copyright (c) 2023 weisheng)，保留安装包中的 license.md。
// 仅摘取 https://github.com/wot-ui/wot-ui/pull/247 的三个源码改动。
// https://github.com/wot-ui/wot-ui/commit/04fa53b923caa272e53d591e0a10d8e1b995af7e
// 2.6.0 已合入，以下旧补丁仅用于隔离测试和前后诊断对照，禁止用于安装。
export const fixes = [
	{
		file: 'components/wd-cell-group/order.ts',
		before: '7eda78b5efe3406f2cb447df33aa95b53317773ef83569c8e999b9d66b4e15a9',
		after: '0255b854c002e914f93a902355af043749d84f97914b21b1684a95801c1179be',
		from: '    for (let i = 0; i < node.children.length; i++) visit(node.children[i])',
		to: [
			'    for (let i = 0; i < node.children.length; i++) {',
			'      const child = node.children[i]',
			'      if (child) visit(child)',
			'    }',
		].join('\n'),
	},
	{
		file: 'locale/index.ts',
		before: '3461fda644b0c2d2b4508b7151b54f3a0ee077b25386268ae044e54ed1ccb0b2',
		after: 'd77b34cc91e7f4615e17654fb0e0200fb0420522e4988d4a2ba43c0cbdaa2f65',
		from: '    const value = source[key]',
		to: '    const value = source[key]\n    if (value === undefined) continue',
	},
	{
		file: 'styles/theme.ts',
		before: 'f65c6ab90613cce063607784902beb306ad1e5293028a32928d7cbe8fb9d8d41',
		after: '41731163900b208a7dec67bde76129f13d65302e6bae1a2c698ae6489827d1f8',
		from: '  const [top, right = top, bottom = top, left = right]',
		to: "  const [top = '', right = top, bottom = top, left = right]",
	},
]

const root = fileURLToPath(new URL('../', import.meta.url))
const directory = 'node_modules/@wot-ui/x/'

function read(relative: string): Buffer {
	let path = root
	for (const part of relative.split('/')) {
		path = join(path, part)
		if (lstatSync(path).isSymbolicLink()) throw new Error('Refusing linked path: ' + relative)
	}
	const info = lstatSync(path)
	if (!info.isFile() || info.nlink !== 1) throw new Error('Expected a regular unlinked file: ' + relative)
	return readFileSync(path)
}

function digest(data: Buffer): string {
	return createHash('sha256').update(data).digest('hex')
}

function applyFixes(): void {
	const project: { dependencies?: Record<string, string> } = JSON.parse(
		read('package.json').toString('utf8'),
	)
	const pkg: { name?: string; version?: string } = JSON.parse(
		read(directory + 'package.json').toString('utf8'),
	)
	if (
		project?.dependencies?.['@wot-ui/x'] !== '2.5.1' ||
		pkg?.name !== '@wot-ui/x' ||
		pkg.version !== '2.5.1'
	) {
		throw new Error('Wot UI X PR #247 is restricted to @wot-ui/x@2.5.1. Review the installed version.')
	}

	// 先核对全部输入和输出。已有部分文件匹配时，仅补齐其余文件。
	const pending = []
	for (const fix of fixes) {
		const relative = directory + fix.file
		const source = read(relative)
		const hash = digest(source)
		if (hash === fix.after) continue
		if (hash !== fix.before) throw new Error('Unexpected Wot UI X source: ' + relative)
		const output = Buffer.from(source.toString('utf8').replace(fix.from, fix.to))
		if (digest(output) !== fix.after) throw new Error('Wot UI X patch mismatch: ' + relative)
		pending.push({ relative, fix, output })
	}
	for (const { relative, fix, output } of pending) {
		const temporary = relative + '.' + randomUUID() + '.tmp'
		const path = join(root, temporary)
		const fd = openSync(path, 'wx')
		const created = fstatSync(fd)
		try {
			writeFileSync(fd, output)
			if (digest(read(temporary)) !== fix.after || digest(read(relative)) !== fix.before) {
				throw new Error('Wot UI X files changed during installation: ' + relative)
			}
			renameSync(path, join(root, relative))
		} finally {
			closeSync(fd)
			// 只清理本次打开的临时文件，不删除被并发操作替换的路径。
			const current = lstatSync(path, { throwIfNoEntry: false })
			if (current?.dev === created.dev && current.ino === created.ino) unlinkSync(path)
		}
	}
	process.stdout.write('[Wot UI X] PR #247 verified, files updated: ' + pending.length + '\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) applyFixes()
