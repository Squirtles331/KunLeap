// MOCK: records a thin launcher's inputs. It does not compile or run uni-app.
import { writeFileSync } from 'node:fs'

const outputPath = process.env.CLI_PROBE_OUTPUT
if (!outputPath) {
  throw new Error('MOCK CLI requires CLI_PROBE_OUTPUT')
}

writeFileSync(outputPath, JSON.stringify({
  mock: true,
  args: process.argv.slice(2),
  cwd: process.cwd(),
  inputDir: process.env.UNI_INPUT_DIR,
  execPath: process.execPath,
  inheritedValue: process.env.CLI_PROBE_INHERITED,
}, null, 2))

process.exit(Number(process.env.CLI_PROBE_EXIT_CODE || '0'))
