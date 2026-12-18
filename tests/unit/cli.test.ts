import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import type { SpawnSyncReturns } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripTypeScriptTypes } from 'node:module'
import test from 'node:test'
import type { TestContext } from 'node:test'

type LauncherFixture = { root: string; caller: string; wrapper: string; output: string; marker: string }
type FixtureOptions = { withCli?: boolean; signalCli?: boolean }
type ProbeOutput = { mock: true; args: string[]; cwd: string; inputDir: string; execPath: string; inheritedValue: string }
type ChildExit = { code: number | null; receivedSignal: NodeJS.Signals | null }

const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url))
const fixtureRoot = path.join(repositoryRoot, 'tests/fixtures/cli-probe')
const scratchRoot = path.join(fixtureRoot, '.scratch')
const actualWrapper = path.join(repositoryRoot, 'scripts/uni.ts')
const mockCli = path.join(fixtureRoot, 'mock-uni.ts')

async function createRepository(context: TestContext, options: FixtureOptions = {}): Promise<LauncherFixture> {
  await mkdir(scratchRoot, { recursive: true })
  const temporaryRoot = await mkdtemp(path.join(scratchRoot, 'launcher with spaces '))
  context.after(async () => {
    const relative = path.relative(scratchRoot, temporaryRoot)
    assert.ok(relative && !relative.startsWith('..') && !path.isAbsolute(relative),
      'cleanup remains inside this test fixture')
    await rm(temporaryRoot, { recursive: true })
  })

  const root = path.join(temporaryRoot, 'project with spaces')
  const caller = path.join(temporaryRoot, 'unrelated caller with spaces')
  const scripts = path.join(root, 'scripts')
  const packageRoot = path.join(root, 'node_modules/@dcloudio/vite-plugin-uni')
  await mkdir(scripts, { recursive: true })
  await mkdir(path.join(root, 'src'), { recursive: true })
  await mkdir(caller, { recursive: true })
  await writeFile(path.join(root, 'package.json'), JSON.stringify({
    name: 'mock-launcher-fixture', private: true, type: 'module',
  }))
  await copyFile(actualWrapper, path.join(scripts, 'uni.ts'))

  if (options.withCli !== false) {
    await mkdir(path.join(packageRoot, 'bin'), { recursive: true })
    await writeFile(path.join(packageRoot, 'package.json'), JSON.stringify({
      name: '@dcloudio/vite-plugin-uni',
      version: '0.0.0-mock',
      type: 'module',
      exports: { './bin/uni.js': './bin/uni.js' },
    }))
    const mockSource = await readFile(options.signalCli
      ? path.join(fixtureRoot, 'mock-signal-uni.ts')
      : mockCli, 'utf8')
    // Node 不剥离 node_modules 内的 TS；临时包入口由官方 API 生成。
    await writeFile(path.join(packageRoot, 'bin/uni.js'), stripTypeScriptTypes(mockSource))
  } else {
    // 阻止 Node 向父目录找到真实编译器，确保缺少 CLI 的失败分支被实际覆盖。
    await mkdir(packageRoot, { recursive: true })
    await writeFile(path.join(packageRoot, 'package.json'), JSON.stringify({
      name: '@dcloudio/vite-plugin-uni', type: 'module', exports: {},
    }))
  }

  return { root, caller, wrapper: path.join(scripts, 'uni.ts'),
    output: path.join(temporaryRoot, 'mock-output.json'),
    marker: path.join(temporaryRoot, 'shell-must-not-run.txt') }
}

function invoke(fixture: LauncherFixture, args: string[], environment: NodeJS.ProcessEnv = {}): SpawnSyncReturns<string> {
  const result = spawnSync(process.execPath, [fixture.wrapper, ...args], {
    cwd: fixture.caller,
    env: {
      ...process.env,
      UNI_INPUT_DIR: path.join(fixture.caller, 'wrong-input'),
      CLI_PROBE_OUTPUT: fixture.output,
      CLI_PROBE_INHERITED: 'inherited environment value',
      ...environment,
    },
    shell: false,
    encoding: 'utf8',
    timeout: 15_000,
  })
  assert.ifError(result.error)
  return result
}

async function outputOf(fixture: LauncherFixture): Promise<ProbeOutput> {
  const result: unknown = JSON.parse(await readFile(fixture.output, 'utf8'))
  assert.ok(result !== null && typeof result === 'object')
  assert.ok('mock' in result && 'args' in result && Array.isArray(result.args))
  assert.equal(result.mock, true)
  assert.ok('cwd' in result && typeof result.cwd === 'string')
  assert.ok('inputDir' in result && typeof result.inputDir === 'string')
  assert.ok('execPath' in result && typeof result.execPath === 'string')
  assert.ok('inheritedValue' in result && typeof result.inheritedValue === 'string')
  const args = result.args.map((value: unknown): string => {
    assert.equal(typeof value, 'string')
    assert.ok(typeof value === 'string')
    return value
  })
  return { mock: true, args, cwd: result.cwd, inputDir: result.inputDir, execPath: result.execPath, inheritedValue: result.inheritedValue }
}

test('MOCK build forwards official arguments and anchors paths to the copied wrapper', async context => {
  const fixture = await createRepository(context)
  const result = invoke(fixture, ['build', 'h5', '--mode', 'test environment'])
  assert.equal(result.status, 0, result.stderr)
  const output = await outputOf(fixture)
  assert.deepEqual(output.args, ['build', '--platform', 'h5', '--mode', 'test environment'])
  assert.equal(path.resolve(output.cwd), path.resolve(fixture.root))
  assert.equal(path.resolve(output.inputDir), path.join(fixture.root, 'src'))
  assert.equal(path.resolve(output.execPath), path.resolve(process.execPath))
  assert.equal(output.inheritedValue, 'inherited environment value')
})

test('MOCK dev uses the official default command without a literal dev argument', async context => {
  const fixture = await createRepository(context)
  const result = invoke(fixture, ['dev', 'h5', '--host', '127.0.0.1', '--port', '5189'])
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual((await outputOf(fixture)).args,
    ['--platform', 'h5', '--host', '127.0.0.1', '--port', '5189'])
})

test('MOCK H5 and SSR default to loopback, retaining local options and non-Web commands', async context => {
  const fixture = await createRepository(context)
  for (const target of ['h5', 'h5-ssr', 'web', 'web-ssr']) {
    const options = ['--mode', 'qa', '--port=5360', '--strictPort']
    const result = invoke(fixture, ['dev', target, ...options])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual((await outputOf(fixture)).args, ['--platform', target, '--host', '127.0.0.1', ...options])
  }
  for (const options of [
    ['--host=localhost', '--no-cors', '--port', '5173'],
    ['--ssr', '--host', '::1', '--auto-host', 'localhost', '--autoPort=7000'],
  ]) {
    const result = invoke(fixture, ['dev', 'h5', ...options])
    assert.equal(result.status, 0, result.stderr)
    assert.deepEqual((await outputOf(fixture)).args, ['--platform', 'h5', ...options])
  }
  const debug = ['--autoPort', '7000', '--devtools-port=7001']
  assert.equal(invoke(fixture, ['dev', 'h5', ...debug]).status, 0)
  assert.deepEqual((await outputOf(fixture)).args, [
    '--platform', 'h5', '--host', '127.0.0.1', ...debug, '--autoHost', '127.0.0.1', '--devtoolsHost', '127.0.0.1',
  ])
  assert.equal(invoke(fixture, ['dev', 'mp-weixin', '--mode', 'qa']).status, 0)
  assert.deepEqual((await outputOf(fixture)).args, ['--platform', 'mp-weixin', '--mode', 'qa'])
})

test('MOCK H5 never starts the CLI with ambiguous or nonlocal listener options', async context => {
  const fixture = await createRepository(context)
  for (const args of [
    ['h5', '--host'], ['h5', '--host='], ['h5', '--host', '--port', '5173'],
    ['h5', '--host', '0.0.0.0'], ['h5-ssr', '--host=::'], ['web', '--host=example.org'],
    ['h5', '--host', 'localhost', '--host=127.0.0.1'], ['h5', '--host=localhost', '--host', '0.0.0.0'],
    ['h5', '--no-host'], ['h5', 'host=0.0.0.0'], ['h5', '--', '--host=0.0.0.0'],
    ['h5', '--host.0=0.0.0.0'], ['h5', '--server.host=0.0.0.0'], ['h5', '--port.host=0.0.0.0'],
    ['h5', '--port', 'socket'], ['h5', '--port=65536'], ['h5', '--port=80', '--port=81'],
    ['h5', '--autoHost=example.org'], ['h5', '--devtools-host=::'], ['h5', '--cors'],
    ['h5', '--cors=false', '--cors=false'], ['h5', '--config=other.ts'], ['h5', '-p', 'web'],
    ['h5', '--autoHost=localhost', '--auto-host=localhost'], ['--host', '0.0.0.0'],
  ]) {
    const result = invoke(fixture, ['dev', ...args])
    assert.equal(result.status, 1, args.join(' '))
    assert.match(result.stderr, /Official uni CLI setup failed:/)
    assert.equal(existsSync(fixture.output), false)
  }
})

test('MOCK extra arguments retain spaces and shell syntax without executing it', async context => {
  const fixture = await createRepository(context)
  const parameters = ['--label', 'value with spaces', 'quotes "and" apostrophe\'',
    '$HOME $(echo should-not-run)',
    `& echo CLI_PROBE_SHELL_EXECUTED > "${fixture.marker}"`,
    `; echo CLI_PROBE_SHELL_EXECUTED > "${fixture.marker}"`,
    `| echo CLI_PROBE_SHELL_EXECUTED > "${fixture.marker}"`]
  const result = invoke(fixture, ['build', 'h5', ...parameters])
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual((await outputOf(fixture)).args, ['build', '--platform', 'h5', ...parameters])
  assert.equal(existsSync(fixture.marker), false, 'shell-looking argument was not executed')
})

test('MOCK child exit code 7 is preserved', async context => {
  const fixture = await createRepository(context)
  const result = invoke(fixture, ['build', 'h5'], { CLI_PROBE_EXIT_CODE: '7' })
  assert.equal(result.status, 7, result.stderr)
  assert.equal((await outputOf(fixture)).mock, true)
})

test('missing official CLI produces a nonzero launcher exit', async context => {
  const fixture = await createRepository(context, { withCli: false })
  const result = invoke(fixture, ['build', 'h5'])
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Official uni CLI setup failed:/)
  assert.doesNotMatch(result.stdout, /Compiling/)
  assert.equal(existsSync(fixture.output), false)
})

test('unsupported launcher mode fails without launching the MOCK CLI', async context => {
  const fixture = await createRepository(context)
  const result = invoke(fixture, ['deploy', 'h5'])
  assert.notEqual(result.status, 0)
  assert.equal(existsSync(fixture.output), false)
})

const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM']
for (const signal of signals) {
  test(`MOCK POSIX ${signal} cancellation reaches the child`, {
    skip: process.platform === 'win32'
      ? 'Windows process.kill does not deliver POSIX signal events; cancellation forwarding NOT_RUN here'
      : false,
    timeout: 15_000,
  }, async context => {
    const fixture = await createRepository(context, { signalCli: true })
    const child = spawn(process.execPath, [fixture.wrapper, 'dev', 'h5'], {
      cwd: fixture.caller,
      env: { ...process.env, CLI_PROBE_OUTPUT: fixture.output },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    })
    context.after(() => { if (child.exitCode === null) child.kill('SIGKILL') })
    const exited = new Promise<ChildExit>((resolve, reject) => {
      child.once('error', reject)
      child.once('exit', (code, receivedSignal) => resolve({ code, receivedSignal }))
    })
    await new Promise<void>((resolve, reject) => {
      let output = ''
      const deadline = setTimeout(() => reject(new Error('MOCK CLI readiness timeout')), 5000)
      child.once('error', reject)
      child.stdout.on('data', chunk => {
        output += chunk.toString()
        if (output.includes('MOCK_CLI_READY')) {
          clearTimeout(deadline)
          resolve()
        }
      })
    })
    child.kill(signal)
    const result = await exited
    assert.notEqual(result.code, 0)
    const output: unknown = JSON.parse(await readFile(fixture.output, 'utf8'))
    assert.deepEqual(output, { mock: true, signal })
  })
}
