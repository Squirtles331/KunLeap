import { ref } from 'vue'
// #ifdef WEB || APP-ANDROID || APP-IOS || MP-WEIXIN
import Locale from '@wot-ui/x/locale/index'
import enUS from '@wot-ui/x/locale/lang/en-US'
// #endif

export const demoEnglish = ref<boolean>(false)
// #ifdef WEB || APP-ANDROID || APP-IOS || MP-WEIXIN
export const demoLocaleEnabled: boolean = import.meta.env.KUNLEAP_DEMO_LOCALE

type DemoRoute = 'login' | 'session' | 'dashboard' | 'tasks' | 'profile'

const navigationText: Record<DemoRoute, [string, string, number | null]> = {
  login: ['演示登录', 'Demo sign-in', null],
  session: ['演示会话', 'Demo session', null],
  dashboard: ['工作台', 'Dashboard', 0],
  tasks: ['事项', 'Tasks', 1],
  profile: ['个人中心', 'Profile', 2],
}

export function demoErrorText(kind: string, chinese: string, english: boolean): string {
  if (!english) return chinese
  switch (kind) {
    case 'INVALID_INPUT': return 'The request is invalid'
    case 'INVALID_CREDENTIALS': return 'Incorrect account or password'
    case 'UNAUTHENTICATED': return 'Please sign in again'
    case 'ACCESS_EXPIRED': return 'Your session has expired'
    case 'FORBIDDEN': return 'You do not have permission to do this'
    case 'NOT_FOUND': return 'The requested record was not found'
    case 'INVALID_FILE': return 'Please choose a valid demo file'
    case 'FILE_MISMATCH': return 'The upload receipt does not match the selected file. Choose it again.'
    case 'INVALID_DOWNLOAD': return 'The downloaded file did not match. Download it again.'
    case 'INVALID_RESPONSE': return 'Invalid response from the demo service'
    case 'FILE_TOO_LARGE': return 'The file exceeds 2 MiB'
    case 'UNAVAILABLE': return 'The demo service is unavailable'
    case 'TASK_REJECTED': return 'The demo service rejected this task'
    case 'CANCELLED': return 'Operation cancelled'
    case 'OFFLINE': return 'You are offline'
    case 'TIMEOUT': return 'The request timed out'
    default: return 'The request failed. Try again.'
  }
}

function applyDemoLanguage(english: boolean): void {
  demoEnglish.value = english
  if (english) {
    Locale.use('en-US', enUS)
  } else {
    Locale.use('zh-CN')
  }
}

export function changeDemoLanguage(english: boolean): void {
  if (!demoLocaleEnabled) return
  applyDemoLanguage(english)
  // #ifdef WEB || MP-WEIXIN
  // H5 的 setLocale 还会写入框架缓存。仅内存模式只更新业务文案和 Wot。
  if (import.meta.env.KUNLEAP_DEMO_PERSISTENCE) {
    uni.setLocale(english ? 'en' : 'zh-Hans')
  }
  // #endif
}

export function syncDemoNavigation(route: DemoRoute): void {
  const labels = navigationText[route]
  const languageIndex = demoEnglish.value ? 1 : 0
  uni.setNavigationBarTitle({ title: labels[languageIndex], fail: () => {} })
  if (labels[2] !== null) {
    for (const [chinese, english, index] of Object.values(navigationText)) {
      if (index !== null) {
        uni.setTabBarItem({ index, text: languageIndex === 1 ? english : chinese, fail: () => {} })
      }
    }
  }
}

export function restoreDemoLanguage(): void {
  if (!demoLocaleEnabled || !import.meta.env.KUNLEAP_DEMO_PERSISTENCE) {
    applyDemoLanguage(false)
    return
  }
  try {
    const saved = uni.getStorageSync('kunleap-demo-language')
    if (saved === 'en-US' || saved === 'zh-CN') {
      changeDemoLanguage(saved === 'en-US')
      return
    }
  } catch {
    // 存储不可用时继续使用当前应用语言。
  }
  let language = ''
  // #ifdef APP-ANDROID || APP-IOS
  language = uni.getAppBaseInfo().appLanguage ?? ''
  // #endif
  // #ifdef WEB || MP-WEIXIN
  language = uni.getLocale()
  // #endif
  applyDemoLanguage(language === 'en' || language.startsWith('en-'))
}

// #endif
