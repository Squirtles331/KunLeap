/// <reference types="vite/client" />
/// <reference types="@dcloudio/types" />
/// <reference types="@uni-helper/vite-plugin-uni-middleware/client" />

interface ImportMetaEnv {
  readonly KUNLEAP_APP_NAME: string
  readonly KUNLEAP_API_BASE_URL: string
  readonly KUNLEAP_MOCK: boolean
  readonly KUNLEAP_PERSIST_SESSION: boolean
  readonly KUNLEAP_SESSION_PAGE: boolean
  readonly KUNLEAP_UNOCSS: boolean
  readonly KUNLEAP_PLATFORM_FILES: boolean
  readonly KUNLEAP_UNI_USE: boolean
  readonly KUNLEAP_DEMO_LOCALE: boolean
  readonly KUNLEAP_DEMO_PERSISTENCE: boolean
}
