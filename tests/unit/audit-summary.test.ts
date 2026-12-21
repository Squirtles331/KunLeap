import assert from 'node:assert/strict'
import test from 'node:test'
import { auditSummary } from '../../scripts/audit-summary.ts'

const clear = { total: 0, critical: 0, high: 0, moderate: 0, low: 0, info: 0 }

test('npm summary separates direct advisories from affected parents and looks up nested versions', () => {
  const url = 'https://github.com/advisories/GHSA-p4f5-76q4-ffq7'
  const text = auditSummary({
    auditReportVersion: 2,
    metadata: { vulnerabilities: { ...clear, total: 2, critical: 1, moderate: 1 } },
    vulnerabilities: {
      parent: { nodes: ['node_modules/parent'], via: ['vite'] },
      vite: {
        nodes: ['node_modules/parent/node_modules/vite'],
        via: [{ severity: 'low', url: 'https://example.org' }, { severity: 'critical', url }],
      },
    },
  }, { 'node_modules/parent/node_modules/vite': { version: '5.2.8' } })
  assert.match(text, /共 2 个/)
  assert.ok(text.includes('5.2.8 | critical | [GHSA-p4f5-76q4-ffq7](' + url + ')'))
  assert.ok(text.indexOf('critical') < text.indexOf('low'))
  assert.ok(!text.includes('example.org'))
  assert.ok(!text.includes('parent'))
})

test('an unavailable npm report is never summarized as zero findings', () => {
  const report = { auditReportVersion: 2, metadata: { vulnerabilities: clear }, vulnerabilities: {} }
  assert.match(auditSummary(report, {}), /共 0 个/)
  assert.throws(() => auditSummary({ ...report, auditReportVersion: 1 }, {}), /审计报告/)
})
