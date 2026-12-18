import uniHelper from './.cache/qa/node_modules/@uni-helper/eslint-config/dist/index.mjs'

export default uniHelper(
	{
		// 交给 Prettier 处理排版。条件编译块中的 import 必须保持原位。
		stylistic: false,
		perfectionist: false,
		test: false, // 使用 node:test 和 Playwright，不能改写成 Vitest。
		typescript: true,
		uniJson: false,
		ignores: ['src/auto-imports.d.ts', 'components.d.ts'],
	},
	{
		rules: {
			'ts/consistent-type-definitions': ['error', 'type'],
			'ts/no-explicit-any': 'error',
			'node/prefer-global/process': ['error', 'always'],
			'node/prefer-global/buffer': ['error', 'always'],
			'prefer-template': 'off',
			'regexp/prefer-w': 'off',
			'regexp/use-ignore-case': 'off',
		},
	},
	{
		files: ['**/*.d.ts'],
		rules: { 'ts/consistent-type-definitions': ['error', 'interface'] },
	},
	{
		files: ['**/*.uvue'],
		rules: {
			'vue/block-order': 'off',
			'vue/define-macros-order': 'off',
			'vue/first-attribute-linebreak': 'off',
			'vue/html-closing-bracket-newline': 'off',
			'vue/singleline-html-element-content-newline': 'off',
			'vue/prefer-template': 'off',
		},
	},
	{
		// 同一模块的平台专用 API 需要单独包在 #ifdef 中。
		files: ['src/App.uvue', 'src/subpackages/task/detail.uvue'],
		rules: { 'import/no-duplicates': 'off' },
	},
	{
		files: ['tests/fixtures/**/*.ts'],
		rules: { 'no-console': ['error', { allow: ['log', 'warn', 'error'] }] },
	},
)
