import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createServer, resolveConfig } from 'vite'
import { previewDocs } from '../../scripts/docs.ts'
import { isLocalRequest, localDevPlugin } from '../../scripts/local-dev.ts'

function get(port: number, path: string, headers: IncomingHttpHeaders = {}): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, headers }, response => {
      response.resume()
      resolve(response.statusCode)
    })
    req.setTimeout(3000, () => req.destroy(new Error('Request timeout')))
    req.on('error', reject)
    req.end()
  })
}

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
  assert.equal(await get(port, '/'), 200)
  assert.equal(await get(port, '/', { origin: 'https://example.org' }), 403)
  assert.equal(await get(port, '/', { host: 'unrelated.example.org' }), 403)
  assert.equal(await get(port, '/__open-in-editor'), 404)
  await assert.rejects(
    get(port, '/', { connection: 'upgrade', upgrade: 'websocket', origin: 'https://example.org' }),
    { code: 'ECONNRESET' },
  )
})

test('documentation servers reject external listeners before binding', async () => {
  for (const host of [true, '0.0.0.0', '::', 'example.org']) {
    await assert.rejects(resolveConfig({
      configFile: false, plugins: [localDevPlugin({ docs: true })], server: { host },
    }, 'serve'), /loopback/)
  }
  await assert.rejects(resolveConfig({
    configFile: false, plugins: [localDevPlugin({ docs: true })], server: { hmr: { port: 3333 } },
  }, 'serve'), /HMR/)
  await assert.rejects(previewDocs(['--host', '0.0.0.0']), /loopback/)
  await assert.rejects(previewDocs(['--port', '65536']), /port/)
  await assert.rejects(previewDocs(['--base', '//example.org']), /local path/)
})

test('documentation preview serves built pages on loopback with a base and no SPA fallback', async context => {
  const prefix = join(tmpdir(), 'kunleap-docs-')
  const directory = mkdtempSync(prefix)
  context.after(() => {
    assert.ok(directory.startsWith(prefix))
    rmSync(directory, { recursive: true })
  })
  writeFileSync(join(directory, 'index.html'), '<h1>Home</h1>')
  writeFileSync(join(directory, 'guide.html'), '<h1>Guide</h1>')
  const server = await previewDocs(['--port', '0', '--base', '/KunLeap/'], directory)
  context.after(async () => { await server.close() })
  const address = server.httpServer.address()
  assert.ok(address && typeof address === 'object')
  assert.equal(address.address, '127.0.0.1')
  const port = address.port
  assert.equal(await get(port, '/KunLeap/'), 200)
  assert.equal(await get(port, '/KunLeap/guide.html'), 200)
  assert.equal(await get(port, '/KunLeap/guide'), 200)
  assert.equal(await get(port, '/KunLeap/missing'), 404)
  assert.equal(await get(port, '/KunLeap/', { host: 'unrelated.example.org' }), 403)
  assert.equal(await get(port, '/KunLeap/', { origin: 'https://example.org' }), 403)
})
