export function getAppVersion(): string {
  const info = uni.getAppBaseInfo()
  return info.appWgtVersion || info.appVersion || '未提供'
}
