import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mockEnabled, mockOrigin, planDevelopment } from '../../scripts/mock.ts'

test('dev starts a loopback Mock only when the selected mode has no service', () => {
  assert.deepEqual(planDevelopment([], true, () => undefined), {
    mock: true, args: ['--host', '127.0.0.1', '--port', '5190', '--strictPort'],
  })
  for (const args of [['--mode', 'qa'], ['--mode=qa']]) {
    assert.deepEqual(planDevelopment(args, true, mode => mode === 'qa' ? 'https://example.org' : ''), { mock: false, args })
  }
  assert.throws(() => planDevelopment([], true, () => 'bad-url'))
  assert.equal(planDevelopment([], false, () => 'https://example.org').mock, true)
  assert.equal(planDevelopment(['--port', '5173'], true, () => '').mock, true)
  for (const args of [['--host', '0.0.0.0'], ['--host'], ['--port=9999'], ['--mode=qa', '--mode=dev']]) {
    assert.throws(() => planDevelopment(args, true, () => ''))
  }
})

test('Mock account hints and scenarios are restricted to the dedicated H5 service', () => {
  assert.equal(mockEnabled(undefined, mockOrigin, true, false, false), false)
  assert.equal(mockEnabled('false', 'https://example.org', true, true, false), false)
  assert.equal(mockEnabled('true', mockOrigin, true, false, false), true)
  assert.equal(mockEnabled('true', mockOrigin, true, true, true), true)
  assert.throws(() => mockEnabled('true', mockOrigin, true, true, false))
  assert.throws(() => mockEnabled('true', mockOrigin, false, false, false))
  for (const url of ['', 'https://example.org', mockOrigin + '/api', 'http://127.0.0.1:5193']) {
    assert.throws(() => mockEnabled('true', url, true, false, false))
  }
})
