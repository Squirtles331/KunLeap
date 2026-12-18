import type { Plugin } from 'vite'

type H5Options = {
  unoCSS: boolean
  platformFiles: boolean
  uniUse: boolean
  locale: boolean
  persistence: boolean
}

// 仅识别约定的公开开关，避免把字符串 "false" 当成启用。
export function readH5Options(env: Record<string, string>): H5Options {
  function enabled(key: string): boolean {
    const value = env[key]?.trim()
    if (value === undefined || value === 'true') return true
    if (value === 'false') return false
    throw new Error(`${key} must be true or false.`)
  }

  return {
    unoCSS: enabled('KUNLEAP_UNOCSS'),
    platformFiles: enabled('KUNLEAP_PLATFORM_FILES'),
    uniUse: enabled('KUNLEAP_UNI_USE'),
    locale: enabled('KUNLEAP_DEMO_LOCALE'),
    persistence: enabled('KUNLEAP_DEMO_PERSISTENCE'),
  }
}

export function localH5Scripts(): Plugin {
  // 当前业务不采集人脸信息。DCloud 按整个 bundle 的符号判断，通用 API 表也会命中。
  // 只过滤编译器注入的这个外部依赖，不影响开发服务、路由守卫或本地模块。
  return {
    name: 'kunleap:h5-local-html',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_output, bundle) {
        const page = bundle['index.html']
        if (page?.type !== 'asset' || typeof page.source !== 'string') return
        const unused = '<script src="https://cn-shanghai-aliyun-cloudauth.oss-cn-shanghai.aliyuncs.com/web_sdk_js/jsvm_all.js"></script>'
        page.source = page.source.replace(unused, '')
      },
    },
  }
}
