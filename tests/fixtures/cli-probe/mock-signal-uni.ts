// MOCK: waits for a forwarded POSIX signal. It does not compile uni-app.
import { writeFileSync } from 'node:fs'

const outputPath = process.env.CLI_PROBE_OUTPUT
if (!outputPath) throw new Error('MOCK signal CLI requires CLI_PROBE_OUTPUT')

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    writeFileSync(outputPath, JSON.stringify({ mock: true, signal }))
    process.exit(signal === 'SIGINT' ? 130 : 143)
  })
}

process.stdout.write('MOCK_CLI_READY\n')
setInterval(() => {}, 1000)
