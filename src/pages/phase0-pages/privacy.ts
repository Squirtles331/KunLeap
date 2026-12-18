// 替换设备检测说明时同步更新版本号。此记录仅用于展示，不能触发检测或授权其他操作。
export const deviceNoticeVersion = '1.0'
const noticeKey = 'kunleap:playground:device-notice'

export function deviceNoticeText(english: boolean, persistent: boolean): string {
  if (english) {
    const purpose = 'KunLeap uses this optional check to help you test the display on your device. Results stay in this panel until you clear them or switch tabs. Skipping the check leaves other features available.'
    return purpose + (persistent
      ? ' Only the notice version is saved on this device. A new version needs your confirmation. Withdrawing clears the record and results.'
      : ' Confirmation lasts only in this panel. Withdrawing clears the results.')
  }
  const purpose = 'KunLeap 的设备检测示例用于检查当前设备的显示环境。结果仅在本面板展示，可手动清除，切换页签后也会清空。跳过检测不影响其他功能。'
  return purpose + (persistent
    ? '本机仅保存你确认的说明版本号，版本更新后需重新确认。撤回同意会清除记录和检测结果。'
    : '本次确认仅在当前面板有效，撤回同意会清除检测结果。')
}

export type DeviceNoticeStore = {
  read: (key: string) => string
  write: (key: string, version: string) => void
  remove: (key: string) => void
}
type NoticeAction = 'load' | 'confirm' | 'withdraw'
type NoticeState = 'pending' | 'changed' | 'saved' | 'temporary' | 'withdrawn' | 'read-error' | 'write-error' | 'remove-error'

export function updateDeviceNotice(store: DeviceNoticeStore | null, action: NoticeAction): NoticeState {
  if (store === null) {
    if (action === 'confirm') return 'temporary'
    return action === 'withdraw' ? 'withdrawn' : 'pending'
  }
  try {
    if (action === 'withdraw') {
      store.remove(noticeKey)
      return store.read(noticeKey) === '' ? 'withdrawn' : 'remove-error'
    }
    if (action === 'confirm') {
      store.write(noticeKey, deviceNoticeVersion)
      return store.read(noticeKey) === deviceNoticeVersion ? 'saved' : 'write-error'
    }
    const version = store.read(noticeKey)
    if (version === '') return 'pending'
    return version === deviceNoticeVersion ? 'saved' : 'changed'
  } catch {
    if (action === 'withdraw') return 'remove-error'
    return action === 'confirm' ? 'write-error' : 'read-error'
  }
}
