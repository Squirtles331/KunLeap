import assert from 'node:assert/strict'
import test from 'node:test'
import { deviceNoticeText, deviceNoticeVersion, updateDeviceNotice } from '../../src/pages/phase0-pages/privacy.ts'
import type { DeviceNoticeStore } from '../../src/pages/phase0-pages/privacy.ts'

const key = 'kunleap:playground:device-notice'

test('device confirmation persists only its version, expires on change and removes only its own key', () => {
  const values = new Map([['preference', 'dark']])
  const store: DeviceNoticeStore = {
    read: name => values.get(name) ?? '',
    write: (name, version) => { values.set(name, version) },
    remove: name => { values.delete(name) },
  }
  assert.equal(updateDeviceNotice(store, 'load'), 'pending')
  assert.equal(values.size, 1)
  for (const previous of ['0.9', '1.0', 'true', deviceNoticeVersion + ' ', '{"accepted":true}']) {
    values.set(key, previous)
    assert.equal(updateDeviceNotice(store, 'load'), 'changed')
    assert.equal(values.get(key), previous)
  }
  assert.equal(updateDeviceNotice(store, 'confirm'), 'saved')
  assert.deepEqual([...values], [['preference', 'dark'], [key, deviceNoticeVersion]])
  assert.equal(updateDeviceNotice(store, 'load'), 'saved')
  assert.equal(updateDeviceNotice(store, 'withdraw'), 'withdrawn')
  assert.deepEqual([...values], [['preference', 'dark']])
  assert.equal(updateDeviceNotice(store, 'load'), 'pending')
})

test('disabling storage keeps confirmation in the panel only and changes the notice in both languages', () => {
  assert.equal(updateDeviceNotice(null, 'confirm'), 'temporary')
  assert.equal(updateDeviceNotice(null, 'load'), 'pending')
  assert.equal(updateDeviceNotice(null, 'withdraw'), 'withdrawn')
  assert.match(deviceNoticeText(false, false), /仅在当前面板有效/)
  assert.match(deviceNoticeText(true, false), /only in this panel/)
  assert.match(deviceNoticeText(false, true), /版本号/)
  assert.match(deviceNoticeText(true, true), /notice version/)
})

test('device confirmation reports storage failures and verifies writes and removals', () => {
  const blocked = (): never => { throw new Error('Unavailable') }
  const store: DeviceNoticeStore = { read: blocked, write: blocked, remove: blocked }
  assert.equal(updateDeviceNotice(store, 'load'), 'read-error')
  assert.equal(updateDeviceNotice(store, 'confirm'), 'write-error')
  assert.equal(updateDeviceNotice(store, 'withdraw'), 'remove-error')
  const stale: DeviceNoticeStore = { read: () => 'old', write: () => {}, remove: () => {} }
  assert.equal(updateDeviceNotice(stale, 'confirm'), 'write-error')
  assert.equal(updateDeviceNotice(stale, 'withdraw'), 'remove-error')
})
