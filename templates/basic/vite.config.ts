import { defineConfig, loadEnv } from 'vite'
import uniModule from '@dcloudio/vite-plugin-uni'
import uniComponents from '@uni-helper/vite-plugin-uni-components'
import uniManifest from '@uni-helper/vite-plugin-uni-manifest'
import manifestConfig from './manifest.config'
import { readEndpoint } from './scripts/endpoints.ts'
import { localH5Scripts } from './scripts/h5-options.ts'
import { localDevPlugin } from './scripts/local-dev.ts'
import { querystringPlugin } from './scripts/querystring.ts'

const uniExports: unknown = uniModule
if (!uniExports || typeof uniExports !== 'object' || !('default' in uniExports) || typeof uniExports.default !== 'function') {
  throw new Error('Unexpected official uni plugin export.')
}
const uni = uniExports.default as typeof uniModule

export default defineConfig(async ({ mode }) => {
  const manifest = uniManifest({ outDir: 'src', indent: '\t', insertFinalNewline: true })
  await manifest.prepare({ mode })
  const env = loadEnv(mode, process.cwd(), 'KUNLEAP_')
  return {
    server: { host: '127.0.0.1', cors: false },
    envPrefix: [],
    define: {
      'import.meta.env.KUNLEAP_APP_NAME': JSON.stringify(env.KUNLEAP_APP_NAME?.trim() || manifestConfig.name),
      'import.meta.env.KUNLEAP_API_BASE_URL': JSON.stringify(
        readEndpoint(env.KUNLEAP_API_BASE_URL, process.env.NODE_ENV === 'production'),
      ),
    },
    css: {
      preprocessorOptions: { scss: { api: 'modern', silenceDeprecations: ['legacy-js-api'] } },
    },
    plugins: [
      localDevPlugin(),
      manifest,
      querystringPlugin(),
      uniComponents({
        dirs: ['src/components/global'],
        extensions: ['uvue'],
        include: [/\.uvue($|\?)/],
        types: [],
        dts: 'components.d.ts',
      }),
      uni(),
      (process.env.UNI_PLATFORM === 'h5' || process.env.UNI_PLATFORM === 'web') && localH5Scripts(),
    ],
  }
})
