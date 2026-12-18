import assert from 'node:assert/strict'
import test from 'node:test'
import { readH5Options } from '../../scripts/h5-options.ts'

const defaults = {
  unoCSS: true, platformFiles: true, uniUse: true, locale: true, persistence: true,
}

test('H5 defaults and the public option allowlist do not expose unrelated values', () => {
  assert.deepEqual(readH5Options({}), defaults)
  assert.deepEqual(readH5Options({ KUNLEAP_OTHER: 'private' }), defaults)
})

test('H5 options can be turned off independently or together', () => {
  const keys = {
    KUNLEAP_UNOCSS: 'unoCSS',
    KUNLEAP_PLATFORM_FILES: 'platformFiles',
    KUNLEAP_UNI_USE: 'uniUse',
    KUNLEAP_DEMO_LOCALE: 'locale',
    KUNLEAP_DEMO_PERSISTENCE: 'persistence',
  }
  const disabled: Record<string, string> = {}
  for (const [key, name] of Object.entries(keys)) {
    assert.deepEqual(readH5Options({ [key]: ' true ' }), defaults)
    assert.deepEqual(readH5Options({ [key]: 'false' }), { ...defaults, [name]: false })
    disabled[key] = 'false'
  }
  assert.deepEqual(readH5Options(disabled), {
    unoCSS: false, platformFiles: false, uniUse: false, locale: false, persistence: false,
  })
})

test('an invalid feature flag fails without echoing the supplied value', () => {
  for (const value of ['', 'yes', '0', 'FALSE', 'unexpected']) {
    assert.throws(() => readH5Options({ KUNLEAP_UNOCSS: value }), {
      message: 'KUNLEAP_UNOCSS must be true or false.',
    })
  }
})
