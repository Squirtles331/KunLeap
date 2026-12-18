import routes from '../pages.json'
import { recordEvent } from './diagnostics'
import { describeRoutes } from './route-list'

const entries = describeRoutes(routes)
let pending = false

function navigationFailed(code: number): void {
  recordEvent('navigation', 'warn', code)
  uni.showToast({ title: code === 404 ? '页面不存在' : '页面暂时无法打开', icon: 'none' })
}

// 仅接受已登记的应用内地址，Tab 页面不能携带查询参数。
export function navigate(url: string, onFailure: (() => void) | null = null): void {
  if (pending) {
    onFailure?.()
    return
  }
  const query = url.indexOf('?')
  const path = query < 0 ? url : url.substring(0, query)
  const entry = entries.find(item => item.path === path)
  if (entry == null || url.includes('#') || (entry.tab && query >= 0)) {
    onFailure?.()
    navigationFailed(404)
    return
  }
  const stack = getCurrentPages()
  const current = stack.length > 0 ? stack[stack.length - 1] : null
  if (current != null && query < 0 && '/' + current.route === path) {
    onFailure?.()
    return
  }
  pending = true
  const complete = (): void => { pending = false }
  const fail = (): void => {
    onFailure?.()
    navigationFailed(500)
  }
  try {
    if (entry.tab) uni.switchTab({ url, fail, complete })
    else uni.navigateTo({ url, fail, complete })
  } catch {
    complete()
    fail()
  }
}
