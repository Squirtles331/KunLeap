// 仅缓存可公开的字符串，时间戳后的内容按原样保留。不得用于认证。
function storageKey(key: string): string {
  if (key.length === 0 || key.length > 128) throw new Error('Invalid cache key')
  return 'kunleap:cache:v1:' + key
}

export function putCache(key: string, value: string, ttlMs: number): void {
  if (!Number.isInteger(ttlMs) || ttlMs <= 0 || ttlMs > 31536000000) throw new Error('Invalid cache TTL')
  uni.setStorageSync(storageKey(key), (Date.now() + ttlMs).toString() + ':' + value)
}

export function removeCache(key: string): void {
  uni.removeStorageSync(storageKey(key))
}

export function readCache(key: string): string | null {
  const raw = uni.getStorageSync(storageKey(key))
  if (typeof raw !== 'string' || raw.length === 0) return null
  const entry = raw as string
  const split = entry.indexOf(':')
  const expiry = Number(entry.substring(0, split))
  if (split < 1 || !Number.isInteger(expiry) || expiry <= Date.now()) {
    removeCache(key)
    return null
  }
  return entry.substring(split + 1)
}
