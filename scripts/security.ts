import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'

// 不回显命中内容、地址、上下文或提交信息。以文件或提交短哈希定位人工复核点。
const patterns = [
  ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ['provider-key', /(?:\bAKIA[A-Z0-9]{16}\b|\bgh[pousr]_\w{30,}|github_pat_\w{30,}|\bsk-[\w-]{32,})/],
  ['credential', /(?:password|passwd|secret|access[_-]?token|api[_-]?key)["']?\s*[:=]\s*["'][^\s"'$]{16,}["']|https?:\/\/[^/\s:@]+:[^/\s@]+@/i],
  ['private-host', /(?:https?|wss?):\/\/(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|[\w.-]+\.(?:internal|corp|lan)\b)/i],
] as const

export function findings(text: string): string[] {
  return patterns.filter(([, pattern]) => pattern.test(text)).map(([name]) => name)
}
if (import.meta.main) {
  const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 })
  const files = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).split('\0').filter(Boolean)
  const hits = new Set<string>()
  let inspected = 0
  function scan(location: string, content: string): void {
    for (const category of findings(content)) hits.add(category + ' ' + location)
  }
  for (const file of files) {
    if (!existsSync(file) || !statSync(file).isFile()) continue
    const data = readFileSync(file)
    if (data.includes(0)) continue
    scan(file, data.toString('utf8'))
    inspected++
  }
  const history = git(['log', '--all', '--no-ext-diff', '--no-textconv', '--format=commit:%H', '-p', '-U0'])
  let commit = ''
  let count = 0
  for (const line of history.split('\n')) {
    if (/^commit:[a-f\d]{40,64}$/.test(line)) {
      commit = line.slice(7, 17)
      count++
    } else if (line.startsWith('+') && !line.startsWith('+++ ')) scan(commit, line)
  }
  process.stdout.write(JSON.stringify({ textFiles: inspected, historyEntries: count, review: [...hits] }, null, 2) + '\n')
  if (hits.size) process.exitCode = 1
}
