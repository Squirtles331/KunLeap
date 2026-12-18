import assert from 'node:assert/strict'
import { request } from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import test from 'node:test'
import { createServer } from 'vite'
import { isLocalRequest, localDevPlugin } from '../../scripts/local-dev.ts'

test('H5 permits loopback and only the current browser origin', () => {
  for (const host of ['127.0.0.1:5190', 'localhost:5173', '[::1]:5350']) {
    assert.ok(isLocalRequest({ host }))
    assert.ok(isLocalRequest({ host, origin: 'http://' + host }))
    assert.ok(isLocalRequest({ host, origin: 'https://' + host }))
    assert.ok(!isLocalRequest({ host, origin: 'null' }))
    assert.ok(!isLocalRequest({ host, 'sec-fetch-site': 'cross-site' }))
    assert.ok(!isLocalRequest({ host, 'sec-fetch-site': 'same-site' }))
  }
  for (const host of ['', 'localhost.example.org', '127.0.0.1.example.org', 'example.org', '0.0.0.0']) {
    assert.ok(!isLocalRequest({ host }))
  }
})

test('Vite serves local requests and blocks unrelated origins and editor launches', async context => {
  const vite = await createServer({
    configFile: false,
    logLevel: 'silent',
    plugins: [localDevPlugin()],
    server: { host: '127.0.0.1', port: 0, cors: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  context.after(async () => { await vite.close() })
  await vite.listen()
  const address = vite.httpServer?.address()
  assert.ok(address && typeof address === 'object')
  const port = address.port
  function get(path: string, headers: IncomingHttpHeaders): Promise<number | undefined> {
    return new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, path, headers }, response => {
        response.resume()
        resolve(response.statusCode)
      })
      req.on('error', reject)
      req.end()
    })
  }
  assert.equal(await get('/', {}), 200)
  assert.equal(await get('/', { origin: 'https://example.org' }), 403)
  assert.equal(await get('/', { host: 'unrelated.example.org' }), 403)
  assert.equal(await get('/__open-in-editor', {}), 404)
})
