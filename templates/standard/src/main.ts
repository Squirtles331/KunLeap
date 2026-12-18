// #ifdef WEB
import 'uno.css'
// #endif
import { createSSRApp } from 'vue'
import type { App as VueApp } from 'vue'
import App from './App.uvue'

type AppEntry = { app: VueApp }

export function createApp(): AppEntry {
  const app = createSSRApp(App)
  return { app }
}
