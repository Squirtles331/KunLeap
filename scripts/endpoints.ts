// 不把可能包含凭据的输入拼进构建日志。
export function readEndpoint(value: string | undefined, production: boolean, localTest = false): string {
  const input = value?.trim() ?? ''
  if (!input) return ''
  const invalid = new Error('KUNLEAP_API_BASE_URL must be an absolute HTTP(S) URL without credentials, query or fragment.')
  if (!/^https?:\/\/[^/]/i.test(input) || /[\\?#\s]/.test(input)) throw invalid
  let url: URL
  try { url = new URL(input) } catch { throw invalid }
  if (url.username || url.password || !url.hostname) throw invalid
  const host = url.hostname.replace(/\.$/, '')
  const loopback = host === 'localhost' || host.endsWith('.localhost') || host.startsWith('127.') && /^127\.\d+\.\d+\.\d+$/.test(host)
    || host === '[::1]' || /^\[::ffff:7f[\da-f]{2}:/.test(host)
  if (localTest && !['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname)) throw new Error('KUNLEAP_LOCAL_TEST only accepts loopback services.')
  if (production && !localTest && (url.protocol !== 'https:' || loopback)) {
    throw new Error('Use a non-loopback HTTPS endpoint for production, or leave it empty.')
  }
  return url.href.replace(/\/+$/, '')
}
