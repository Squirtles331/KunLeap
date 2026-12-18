// 与 npm 构建入口共用官方 CLI 启动器。
process.argv.splice(2, 0, 'build')
await import('./uni.ts')
