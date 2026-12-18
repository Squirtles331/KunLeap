// 与 npm 开发入口共用官方 CLI 启动器。
process.argv.splice(2, 0, 'dev')
await import('./uni.ts')
