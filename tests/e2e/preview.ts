import { preview } from 'vite'

preview({
	configFile: false,
	build: { outDir: '.cache/e2e-h5' },
	preview: { host: '127.0.0.1', port: 5190, strictPort: true },
}).catch((error: unknown) => {
	console.error('H5 preview failed', error instanceof Error ? error.message : 'unknown error')
	process.exitCode = 1
})
