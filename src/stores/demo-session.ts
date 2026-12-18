import { computed, reactive, shallowRef } from 'vue'
import { DemoError, demoEndpoint, demoError, sendDemoJson } from '../network/demo'
import type { DemoSession, DemoUser } from '../types/demo-task'
import { readDemoSession, readLogoutResult } from '../api/demo-response'
import { changeDemoLanguage, demoLocaleEnabled } from '../locale/demo-language'

type SessionStatus = 'signed-out' | 'signing-in' | 'refreshing' | 'signed-in'
type DemoTheme = 'light' | 'dark'
const persistDemo: boolean = import.meta.env.KUNLEAP_DEMO_PERSISTENCE

function createDemoSession() {
  const user = shallowRef<DemoUser | null>(null)
  const status = shallowRef<SessionStatus>('signed-out')
  const storageWarning = shallowRef('')
  const theme = shallowRef<DemoTheme>('light')
  const following = shallowRef(false)
  const canEdit = computed(() => user.value?.role === 'editor')
  const refreshKey = 'kunleap-demo-refresh:' + demoEndpoint
  let accessToken = ''
  let refreshToken = ''
  let epoch = 0
  let refreshing: Promise<string> | null = null
  let restored = false

  function writeStorage(key: string, value: string): void {
    // 仅内存模式不写入新数据，显式登录或退出仍清除同一服务的旧登录凭据。
    if ((!persistDemo || (key === refreshKey && !import.meta.env.KUNLEAP_PERSIST_SESSION)) && value.length > 0) return
    try {
      if (value.length > 0) uni.setStorageSync(key, value)
      else uni.removeStorageSync(key)
    } catch {
      storageWarning.value = '本地存储不可用'
    }
  }

  function readStorage(key: string): string {
    if (!persistDemo || (key === refreshKey && !import.meta.env.KUNLEAP_PERSIST_SESSION)) return ''
    try {
      const value: unknown = uni.getStorageSync(key)
      return typeof value === 'string' ? value : ''
    } catch {
      storageWarning.value = '本地存储不可用'
      return ''
    }
  }

  // #ifdef WEB
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const syncTheme = (): void => { theme.value = media.matches ? 'dark' : 'light' }
  // #endif
  function followTheme(enable: boolean): void {
    // #ifdef WEB
    following.value = enable
    media.removeEventListener('change', syncTheme)
    if (enable) {
      media.addEventListener('change', syncTheme)
      syncTheme()
    }
    writeStorage('kunleap-demo-theme', enable ? 'auto' : theme.value)
    // #endif
  }

  function setTheme(nextTheme: DemoTheme): void {
    if (following.value) followTheme(false)
    theme.value = nextTheme
    writeStorage('kunleap-demo-theme', nextTheme)
  }

  function setLanguage(english: boolean): void {
    if (!demoLocaleEnabled) return
    try {
      changeDemoLanguage(english)
    } catch {
      storageWarning.value = '本地存储不可用'
    }
    writeStorage('kunleap-demo-language', english ? 'en-US' : 'zh-CN')
  }

  function invalidate(): void {
    epoch++
    accessToken = ''
    refreshToken = ''
    refreshing = null
    user.value = null
    status.value = 'signed-out'
    writeStorage(refreshKey, '')
  }

  function assertCurrent(expectedEpoch: number): void {
    if (epoch !== expectedEpoch) throw new DemoError('cancelled', 'SESSION_CHANGED', '会话已变化')
  }

  function save(next: DemoSession): string {
    if (!next || typeof next.accessToken !== 'string' || !next.accessToken ||
        typeof next.refreshToken !== 'string' || !next.refreshToken || !next.user ||
        typeof next.user.id !== 'string' || typeof next.user.name !== 'string' ||
        (next.user.role !== 'editor' && next.user.role !== 'reader')) {
      throw new DemoError('business', 'INVALID_RESPONSE', '会话响应无效')
    }
    accessToken = next.accessToken
    refreshToken = next.refreshToken
    user.value = next.user
    status.value = 'signed-in'
    writeStorage(refreshKey, refreshToken)
    return accessToken
  }

  async function signIn(username: string, password: string): Promise<void> {
    if (status.value === 'signing-in') return
    invalidate()
    restored = true
    status.value = 'signing-in'
    const started = epoch
    try {
      const next = await sendDemoJson({
        url: '/session/login', method: 'POST', data: { username, password },
      }, readDemoSession)
      assertCurrent(started)
      save(next)
    } catch (error: unknown) {
      if (epoch === started) invalidate()
      throw error
    }
  }

  function refresh(): Promise<string> {
    if (refreshing) return refreshing
    if (!refreshToken) return Promise.reject(new DemoError('http', 'UNAUTHENTICATED', '请先登录', 401))
    const started = epoch
    const owner = user.value
    status.value = 'refreshing'
    const data = { refreshToken }
    refreshing = sendDemoJson({ url: '/session/refresh', method: 'POST', data }, readDemoSession)
      .then((next) => {
        assertCurrent(started)
        // 已有会话的刷新不能切换用户，避免把旧请求重放到其他账号。
        if (owner != null && next.user.id !== owner.id) {
          throw new DemoError('http', 'UNAUTHENTICATED', '请重新登录', 401)
        }
        return save(next)
      })
      .catch((error: unknown) => {
        if (epoch === started) invalidate()
        throw error
      })
      .finally(() => {
        if (epoch === started) refreshing = null
      })
    return refreshing
  }

  async function restore(): Promise<void> {
    if (!restored) {
      restored = true
      const storedTheme = readStorage('kunleap-demo-theme')
      theme.value = storedTheme === 'dark' ? 'dark' : 'light'
      if (storedTheme === 'auto') followTheme(true)
      if (demoEndpoint) refreshToken = readStorage(refreshKey)
      if (refreshToken) {
        try { await refresh() } catch { /* Failed refresh already clears the session. */ }
      }
      return
    }
    if (refreshing) {
      try { await refreshing } catch { /* Failed refresh already clears the session. */ }
    }
  }

  async function signOut(): Promise<void> {
    const previous = refreshToken
    restored = true
    invalidate()
    if (previous) await sendDemoJson({
      url: '/session/logout', method: 'POST', data: { refreshToken: previous },
    }, readLogoutResult)
  }

  async function withAccess<T>(operation: (token: string) => Promise<T>, replayRead = false): Promise<T> {
    const started = epoch
    await restore()
    assertCurrent(started)
    if (!accessToken) throw new DemoError('http', 'UNAUTHENTICATED', '请先登录', 401)
    const sentToken = accessToken
    try {
      const result = await operation(sentToken)
      assertCurrent(started)
      return result
    } catch (error: unknown) {
      assertCurrent(started)
      const failure = demoError(error)
      if (failure.status !== 401) throw failure
      if (sentToken === accessToken && (refreshing || failure.kind === 'ACCESS_EXPIRED')) {
        await refresh()
        assertCurrent(started)
      } else if (sentToken === accessToken) {
        invalidate()
        throw failure
      }
      if (!replayRead) throw failure
      try {
        const result = await operation(accessToken)
        assertCurrent(started)
        return result
      } catch (retryError: unknown) {
        const retryFailure = demoError(retryError)
        if (epoch === started && retryFailure.status === 401) invalidate()
        throw retryFailure
      }
    }
  }

  // restore 可能等待其他请求发起的刷新，实际发送前再次核对编辑权限。
  function withEditor<T>(operation: (token: string) => Promise<T>): Promise<T> {
    return withAccess(token => {
      if (!canEdit.value) throw new DemoError('http', 'FORBIDDEN', '当前账户没有操作权限', 403)
      return operation(token)
    })
  }

  return reactive({ user, status, canEdit, storageWarning, theme, following, followTheme, setTheme, setLanguage, restore, signIn, signOut, withAccess, withEditor })
}

// H5 客户端的页面与业务接口共用同一会话，令牌保留在闭包内。
const demoSession = createDemoSession()

export function useDemoSession(): ReturnType<typeof createDemoSession> {
  return demoSession
}
