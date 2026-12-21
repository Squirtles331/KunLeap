import { readFileSync } from 'node:fs'

type Advisory = { severity: string; url: string }
type Finding = { nodes: string[]; via: (Advisory | string)[] }
type Counts = { critical: number; high: number; moderate: number; low: number; info: number; total: number }
type Report = { auditReportVersion: number; vulnerabilities: Record<string, Finding>; metadata: { vulnerabilities: Counts } }
type Packages = Record<string, { version?: string }>

// npm 的 via 字符串表示上游依赖，只有对象指向具体公告。汇总只负责显示，退出码由 npm audit 提供。
export function auditSummary(report: Report, packages: Packages): string {
  const counts = report.metadata?.vulnerabilities
  if (report.auditReportVersion !== 2 || !counts || !report.vulnerabilities) {
    throw new Error('未获得 npm 审计报告，请检查上一阶段的网络和 registry 日志。')
  }
  const lines = [
    '## npm 依赖审计',
    '',
    `受影响的包共 ${counts.total} 个，含传递依赖。严重 ${counts.critical}，高 ${counts.high}，中 ${counts.moderate}，低 ${counts.low}，提示 ${counts.info}。`,
  ]
  if (counts.total === 0) return lines.join('\n')
  lines.push('', '| 公告涉及的包 | 锁定版本 | 级别 | 安全公告 |', '| --- | --- | --- | --- |')
  const levels = ['critical', 'high', 'moderate', 'low', 'info']
  for (const level of levels) {
    for (const [name, finding] of Object.entries(report.vulnerabilities)) {
      const issues = finding.via.filter(item => typeof item !== 'string').filter(item => item.severity === level)
      if (!issues.length) continue
      const versions = new Set(finding.nodes.map(path => packages[path]?.version ?? '未知'))
      const links = issues.map(({ url }) => {
        const id = /^https:\/\/github\.com\/advisories\/(GHSA-[a-z0-9-]+)$/.exec(url)?.[1]
        return id ? '[' + id + '](' + url + ')' : '见原始报告'
      })
      // PR 中的包名和版本来自待检查的锁文件，避免向 Actions 摘要注入标记。
      const clean = (text: string) => text.replace(/[^a-zA-Z0-9@/.+_-]/g, '')
      lines.push(`| \`${clean(name)}\` | ${[...versions].map(clean).join('、')} | ${level} | ${links.join(' ')} |`)
    }
  }
  return lines.join('\n')
}

if (import.meta.main) {
  const path = process.argv[2]
  if (!path) throw new Error('Expected an npm audit --json report path')
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))
  console.log(auditSummary(JSON.parse(readFileSync(path, 'utf8')), lock.packages))
}
