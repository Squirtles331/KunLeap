import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import uniModule from '@dcloudio/vite-plugin-uni'
import uniManifest from '@uni-helper/vite-plugin-uni-manifest'
import uniMiddleware from '@uni-helper/vite-plugin-uni-middleware'
import uniComponents from '@uni-helper/vite-plugin-uni-components'
import autoImport from 'unplugin-auto-import/vite'
import manifestConfig from './manifest.config'
import { pages } from './src/pages.json'
import { localDevPlugin } from './scripts/local-dev.ts'
import { querystringPlugin } from './scripts/querystring.ts'
import { readEndpoint } from './scripts/endpoints.ts'
import { mockEnabled } from './scripts/mock.ts'
import { localH5Scripts, readH5Options } from './scripts/h5-options.ts'

// The locked DCloud release is CommonJS and places the plugin on exports.default.
const uniExports: unknown = uniModule
if (typeof uniExports !== 'object' || uniExports === null ||
    !('default' in uniExports) || typeof uniExports.default !== 'function') {
  throw new Error('Unexpected official uni plugin export.')
}
const uni = uniExports.default as typeof uniModule

export default defineConfig(async ({ mode, command }) => {
  const manifest = uniManifest({ outDir: 'src', indent: '\t', insertFinalNewline: true })
  await manifest.prepare({ mode })
  const isH5 = process.env.UNI_PLATFORM === 'h5' || process.env.UNI_PLATFORM === 'web'
  const isMobile = process.env.UNI_PLATFORM === 'mp-weixin' || process.env.UNI_UTS_PLATFORM === 'app-android' || process.env.UNI_UTS_PLATFORM === 'app-ios'
  const isSupported = isH5 || isMobile
  const env = loadEnv(mode, process.cwd(), 'KUNLEAP_')
  const withSessionPage = pages.some(page => page.path === 'pages/demo-session/demo-session')
  if (!withSessionPage) env.KUNLEAP_DEMO_LOCALE ??= 'false'
  const options = readH5Options(env)
  const appName = env.KUNLEAP_APP_NAME?.trim() || manifestConfig.name
  const production = command === 'build' || process.env.NODE_ENV === 'production'
  const localTest = process.env.KUNLEAP_LOCAL_TEST === 'true'
  if (production && localTest && (!isH5 || resolve(process.env.UNI_OUTPUT_DIR ?? '') !== resolve('.cache/e2e-h5'))) {
    throw new Error('KUNLEAP_LOCAL_TEST is reserved for the isolated H5 test build.')
  }
  const apiBaseUrl = readEndpoint(env.KUNLEAP_API_BASE_URL, production, localTest)
  const useMock = mockEnabled(process.env.KUNLEAP_MOCK, apiBaseUrl, isH5, production, localTest)
  // Platform 在加载模块时会修改 CLI 的解析器，关闭时也不能导入。
  const platform = isSupported && options.platformFiles &&
    (await import('@uni-helper/vite-plugin-uni-platform')).default
  const uno = isH5 && options.unoCSS && (await import('unocss/vite')).default
  const mini = uno && (await import('unocss/preset-mini')).default
  return {
    server: {
      host: '127.0.0.1',
      cors: false,
      // 忽略隔离测试工程和文档产物，避免后台验证触发当前编辑页面刷新。
      watch: { ignored: ['.cache', 'docs/site/.vitepress/dist'].map(dir => resolve(dir).replaceAll('\\', '/') + '/**') },
      // 首次直达受限页会连续加载列表和登录页，开发服务提前转换依赖。
      warmup: { clientFiles: isH5 ? ['./src/main.ts', './src/pages/tasks/tasks.uvue', './src/pages/login/login.uvue'] : [] },
    },
    envPrefix: [],
    // 首次打开分包或列表时再预构建会触发整页刷新，打断登录及正在进行的请求。
    optimizeDeps: {
      // 保持滚动锁提供者与 Wot 弹层使用同一模块实例，避免注入键被预构建两次。
      exclude: ['@wot-ui/x/composables/use-page-scroll-lock'],
      include: isH5 ? [
        '@uni-helper/uni-network',
        '@uni-helper/uni-promises',
        ...(options.uniUse ? ['@uni-helper/uni-use'] : []),
      ] : [],
    },
    resolve: {
      alias: {
        ...(!uno && { 'uno.css': fileURLToPath(new URL('./src/styles/h5-layout.css', import.meta.url)) }),
        '#task-scope': isH5 && options.uniUse
          ? fileURLToPath(new URL('./src/pages/tasks/list-scope.ts', import.meta.url))
          : 'vue',
      },
    },
    define: {
      'import.meta.env.KUNLEAP_APP_NAME': JSON.stringify(appName),
      'import.meta.env.KUNLEAP_API_BASE_URL': JSON.stringify(apiBaseUrl),
      'import.meta.env.KUNLEAP_MOCK': useMock,
      'import.meta.env.KUNLEAP_PERSIST_SESSION': options.persistence && (!production || localTest),
      'import.meta.env.KUNLEAP_SESSION_PAGE': withSessionPage,
      'import.meta.env.KUNLEAP_UNOCSS': isH5 && options.unoCSS,
      'import.meta.env.KUNLEAP_PLATFORM_FILES': isSupported && options.platformFiles,
      'import.meta.env.KUNLEAP_UNI_USE': isH5 && options.uniUse,
      'import.meta.env.KUNLEAP_DEMO_LOCALE': isSupported && options.locale,
      'import.meta.env.KUNLEAP_DEMO_PERSISTENCE': isSupported && options.persistence,
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern',
          silenceDeprecations: ['legacy-js-api'],
        },
      },
    },
    plugins: [
      localDevPlugin(),
      manifest,
      querystringPlugin(),
      platform && platform({ include: '**/src/subpackages/task/platform*.ts' }),
      isSupported && uniComponents({
        dirs: ['src/components/global'],
        extensions: ['uvue'],
        include: [/\.uvue($|\?)/],
        types: [],
        dts: 'components.d.ts',
      }),
      isH5 && autoImport({
        imports: [{ vue: ['ref', 'computed'] }],
        parser: 'acorn',
        include: [/\.ts$/, /\.u?vue($|\?)/],
        dts: 'src/auto-imports.d.ts',
        dtsMode: 'overwrite',
      }),
      uno && mini && uno({
        presets: [mini({ prefix: 'kl-', preflight: false, arbitraryVariants: false })],
        content: { pipeline: { include: [/\/src\/.*\.uvue($|\?)/], exclude: [/node_modules/] } },
        blocklist: [/^(?!kl-(?:flex|flex-row|items-center|justify-between)$)/],
      }),
      uni(),
      isH5 && localH5Scripts(),
      isSupported && withSessionPage && uniMiddleware({
        programRoot: fileURLToPath(new URL('./src', import.meta.url)),
        middlewareDir: 'middleware',
        pagesJsonPath: 'pages.json',
      }),
    ],
  }
})
