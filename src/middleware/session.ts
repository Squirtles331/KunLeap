import { defineMiddleware } from '@uni-helper/vite-plugin-uni-middleware/runtime'
import { useDemoSession } from '../stores/demo-session'

// 只保护演示会话页。登录页默认回到这里，服务端仍独立校验每次请求。
export default defineMiddleware(async () => {
  const session = useDemoSession()
  await session.restore()
  if (session.user === null) return '/pages/login/login'
  return true
})
