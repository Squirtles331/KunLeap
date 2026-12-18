import { un } from '@uni-helper/uni-network'

// 每个服务独立配置拦截器、超时和凭据。响应结构只在对应 API 中解析。
export function createService(baseUrl: string, timeout: number = 5000) {
  if (!Number.isFinite(timeout) || timeout <= 0) throw new Error('Invalid service timeout')
  return un.create({ baseUrl, timeout, allowAbsoluteUrls: false })
}
