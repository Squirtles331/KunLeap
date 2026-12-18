import type { avatarProps } from '@wot-ui/x/components/wd-avatar/types'
import type { textProps } from '@wot-ui/x/components/wd-text/types'
import type { datetimePickerProps, DatetimePickerEmits, DatetimePickerExpose } from '@wot-ui/x/components/wd-datetime-picker/types'
import type { DefineComponent, ExtractPublicPropTypes, NativeElements, StyleValue } from 'vue'
import 'vue/jsx-runtime'
import type { IUniError as NativeUniError } from '@dcloudio/uni-app-x/types/native/IUniError'
import '@dcloudio/uni-app-x/types/uni/uts-plugin-api/lib/uni-exit/utssdk/global'

// uni.exit 的官方声明依赖原生错误全局类型，直接引用其真实定义。
declare global {
  type IUniError = NativeUniError
}

// HBuilderV hbuilderx-language-services/htmlservice/server/data/uni_vue_tag/{button,input,textarea}.json
// 仅补原生模板实际使用的属性。事件只引用模板所用的 detail 字段。
interface NativeButtonAttributes {
  'form-type'?: 'submit' | 'reset'
  'hover-class'?: string
  'hover-start-time'?: number
  'hover-stay-time'?: number
  'hover-stop-propagation'?: boolean
  'open-type'?: 'feedback' | 'share' | 'getUserInfo' | 'contact' | 'getPhoneNumber' | 'getRealtimePhoneNumber' | 'launchApp' | 'openSetting' | 'chooseAvatar' | 'agreePrivacyAuthorization'
  'session-from'?: string
  'send-message-title'?: string
  'send-message-path'?: string
  'send-message-img'?: string
  'show-message-card'?: boolean
  'app-parameter'?: string
}
interface NativeFieldAttributes {
  'placeholder-style'?: string
  'placeholder-class'?: string
  focus?: boolean
  'confirm-hold'?: boolean
  cursor?: number
  'cursor-spacing'?: number
  'selection-start'?: number
  'selection-end'?: number
  'adjust-position'?: boolean
  'hold-keyboard'?: boolean
  // @dcloudio/uni-app-x/types/native/UniInputConfirmEvent.d.ts、UniInputKeyboardHeightChangeEvent.d.ts
  onConfirm?: (event: { detail: { value: string } }) => void
  onKeyboardheightchange?: (event: { detail: { height: number; duration: number } }) => void
}
type ConfirmType = 'send' | 'search' | 'next' | 'go' | 'done'
// 日期控件的公开 props、事件和实例直接来自 Wot。全量 .vue 源码另由组件库审计覆盖。
type DatePickerListeners = {
  [Event in keyof DatetimePickerEmits as `on${Capitalize<Event>}`]?: (...args: DatetimePickerEmits[Event]) => void
}
type DatePickerAttributes = ExtractPublicPropTypes<typeof datetimePickerProps> & DatePickerListeners
type NativeImageMode = 'scaleToFill' | 'aspectFit' | 'aspectFill' | 'widthFix' | 'heightFix'
  | 'top' | 'bottom' | 'center' | 'left' | 'right' | 'top left' | 'top right' | 'bottom left' | 'bottom right'
declare module 'vue/jsx-runtime' {
  namespace JSX {
    interface IntrinsicElements {
      image: NativeElements['image'] & {
        src: string
        mode?: NativeImageMode
        'lazy-load'?: boolean
        'show-menu-by-longpress'?: boolean
      }
      text: NativeElements['text'] & { 'max-lines'?: number }
      button: NativeElements['button'] & NativeButtonAttributes
      input: NativeElements['input'] & NativeFieldAttributes & {
        password?: boolean
        'confirm-type'?: ConfirmType
        'always-embed'?: boolean
        // WEB 的 ignoreCompositionEvent 见 @dcloudio/uni-h5/dist-x/uni-h5.es.js。
        'ignore-composition-event'?: boolean
      }
      textarea: NativeElements['textarea'] & NativeFieldAttributes & {
        'auto-focus'?: boolean
        'auto-height'?: boolean
        'confirm-type'?: ConfirmType | 'return'
        fixed?: boolean
        'show-confirm-bar'?: boolean
        'disable-default-padding'?: boolean
        // @dcloudio/uni-app-x/types/native/UniTextareaLineChangeEvent.d.ts
        onLinechange?: (event: { detail: { lineCount: number; heightRpx: number; height: number } }) => void
      }
    }
  }
}
// 与 @dcloudio/uni-components/lib-x-vapor/uniloading/uniloading.vue 的 props 一致。
declare module 'vue' {
  interface GlobalComponents {
    Loading: DefineComponent<{ paused?: boolean; bold?: boolean; iosSpinner?: boolean }>
    // vue-tsc 同时检查 APP 分支。声明项目使用的 uni 内置组件属性和滚动事件。
    PickerView: DefineComponent<{
      value?: number[]
      indicatorStyle?: string
      maskStyle?: string
      maskTopStyle?: string
      maskBottomStyle?: string
      immediateChange?: boolean
      onChange?: (event: { detail: { value: number[] } }) => void
      onPickstart?: () => void
      onPickend?: () => void
    }>
    PickerViewColumn: DefineComponent
    ScrollView: DefineComponent<{
      style?: StyleValue
      scrollTop?: number
      scrollY?: boolean
      onScroll?: (event: { detail: { scrollTop: number } }) => void
      onScrolltolower?: () => void
    }>
    // 与 pages.json 的 easycom 路径一致，直接读取上游组件契约。
    // 使用上游 avatarProps 和组件的两个事件，sizes.ts 的下标诊断在 wot:audit 中复测。
    WdAvatar: DefineComponent<ExtractPublicPropTypes<typeof avatarProps> & {
      onClick?: () => void
      onError?: (event: unknown) => void
    }>
    WdEmpty: typeof import('@wot-ui/x/components/wd-empty/wd-empty.vue')['default']
    WdTag: typeof import('@wot-ui/x/components/wd-tag/wd-tag.vue')['default']
    WdCheckbox: typeof import('@wot-ui/x/components/wd-checkbox/wd-checkbox.vue')['default']
    WdCircle: typeof import('@wot-ui/x/components/wd-circle/wd-circle.vue')['default']
    WdText: DefineComponent<typeof textProps>
    WdDatetimePicker: DefineComponent<DatePickerAttributes, DatetimePickerExpose>
    WdImg: typeof import('@wot-ui/x/components/wd-img/wd-img.vue')['default']
    WdButton: typeof import('@wot-ui/x/components/wd-button/wd-button.vue')['default']
    WdCell: typeof import('@wot-ui/x/components/wd-cell/wd-cell.vue')['default']
    WdCellGroup: typeof import('@wot-ui/x/components/wd-cell-group/wd-cell-group.vue')['default']
    WdConfigProvider: typeof import('@wot-ui/x/components/wd-config-provider/wd-config-provider.vue')['default']
    WdIcon: typeof import('@wot-ui/x/components/wd-icon/wd-icon.vue')['default']
    WdInput: typeof import('@wot-ui/x/components/wd-input/wd-input.vue')['default']
    WdLoading: typeof import('@wot-ui/x/components/wd-loading/wd-loading.vue')['default']
    WdPopup: typeof import('@wot-ui/x/components/wd-popup/wd-popup.vue')['default']
    WdRadio: typeof import('@wot-ui/x/components/wd-radio/wd-radio.vue')['default']
    WdRadioGroup: typeof import('@wot-ui/x/components/wd-radio-group/wd-radio-group.vue')['default']
    WdSwitch: typeof import('@wot-ui/x/components/wd-switch/wd-switch.vue')['default']
    WdTextarea: typeof import('@wot-ui/x/components/wd-textarea/wd-textarea.vue')['default']
  }
}
