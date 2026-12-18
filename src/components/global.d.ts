import 'vue'

// 在首次启动前也能从真实组件读取 props，此时插件还未生成 components.d.ts。
declare module 'vue' {
  interface GlobalComponents {
    KlBuildInfo: typeof import('./global/KlBuildInfo.uvue')['default']
  }
}
