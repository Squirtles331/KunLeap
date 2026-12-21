import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { ref } from 'vue'

// 使用项目编译器的条件编译规则。模拟的 App 宿主刻意不提供 Web 的语言和窗口 API。
const require = createRequire(import.meta.url)
const compiler: {
  initPreContext: (platform: string, flags: object, target: string, isX: boolean) => void
  preUVueJs: (source: string, file: string) => string
} = require('@dcloudio/uni-cli-shared/dist/preprocess')

function appSource(file: string): string {
  const source = readFileSync('src/' + file, 'utf8').split('</script>')[0]!
  return compiler.preUVueJs(source, file)
}

function loadLanguage(saved: string | null, appLanguage: string, persistent = true) {
  const source = appSource('locale/demo-language.ts').replaceAll('import.meta.env.', 'flags.')
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const locale = { current: '', use(name: string) { this.current = name } }
  const api = {} as {
    demoEnglish: { value: boolean }
    restoreDemoLanguage: () => void
    changeDemoLanguage: (english: boolean) => void
  }
  runInNewContext(js, {
    exports: api,
    require: (name: string) => name === 'vue' ? { ref } : { __esModule: true, default: locale },
    flags: { KUNLEAP_DEMO_LOCALE: true, KUNLEAP_DEMO_PERSISTENCE: persistent },
    uni: {
      getAppBaseInfo: () => ({ appLanguage }),
      getStorageSync: () => {
        if (saved === null) throw new Error('storage unavailable')
        return saved
      },
    },
  })
  api.restoreDemoLanguage()
  return { api, locale }
}

for (const platform of ['app-android', 'app-ios']) {
  test(platform + ' restores saved language, handles unavailable storage and switches Wot locale', () => {
    compiler.initPreContext('app', {}, platform, true)
    const { api, locale } = loadLanguage('en-US', 'zh-Hans')
    assert.equal(api.demoEnglish.value, true)
    assert.equal(locale.current, 'en-US')
    api.changeDemoLanguage(false)
    assert.equal(locale.current, 'zh-CN')
    assert.equal(loadLanguage('zh-CN', 'en').api.demoEnglish.value, false)
    assert.equal(loadLanguage(null, 'en-US').api.demoEnglish.value, true)
    assert.equal(loadLanguage('', 'zh-Hans').api.demoEnglish.value, false)
    assert.equal(loadLanguage('en-US', 'en', false).api.demoEnglish.value, false)
    assert.doesNotMatch(appSource('stores/local-tasks.ts'), /uni\.getLocale\(/)
  })

  test(platform + ' uses page resize hooks without global window listeners', () => {
    compiler.initPreContext('app', {}, platform, true)
    for (const file of ['layouts/default', 'components/WorkspaceOverview', 'pages/login/login',
      'pages/tasks/tasks', 'pages/phase0-pages/phase0-pages']) {
      const script = appSource(file + '.uvue')
      assert.doesNotMatch(script, /uni\.(?:on|off)WindowResize\(/, file)
      assert.match(script, /\bonResize\(/, file)
    }
  })
}
