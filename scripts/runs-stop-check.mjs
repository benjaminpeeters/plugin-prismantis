import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { load } from './load.mjs'

const { backgroundArgv } = await load()
const scratch = mkdtempSync(join(tmpdir(), 'prismantis-runs-'))
const shells = ['/bin/sh', 'bash', 'zsh'].filter(shell => spawnSync('sh', ['-c', `command -v ${shell}`]).status === 0)

const alive = marker => spawnSync('pgrep', ['-f', marker], { encoding: 'utf8' }).stdout.trim()

const ended = child => new Promise(resolve => child.once('exit', (code, signal) => resolve({ code, signal })))

try {
  for (const shell of shells) {
    const marker = `${scratch}/${shell.replaceAll('/', '_')}`
    const command = `sh -c 'sleep 3001; : ${marker}' & sh -c 'sleep 3002; : ${marker}'; echo never`
    console.log(`${shell}: ■ stop ends the command and every child it started`)
    const run = backgroundArgv(shell, command)
    const child = spawn(run[0], run.slice(1), { stdio: ['ignore', 'pipe', 'pipe'] })
    const exit = ended(child)
    for (let attempt = 0; attempt < 50 && alive(marker).split('\n').filter(Boolean).length < 2; attempt++) await setTimeout(100)
    assert.ok(alive(marker), `${shell}: the command did not start`)
    child.kill('SIGTERM')
    const { signal } = await exit
    assert.equal(signal, 'SIGTERM', `${shell}: the run did not end on SIGTERM`)
    for (let attempt = 0; attempt < 20 && alive(marker); attempt++) await setTimeout(100)
    assert.equal(alive(marker), '', `${shell}: a child outlived ■ stop`)
    console.log(`${shell}: a run that ends on its own keeps its exit code and output`)
    const done = backgroundArgv(shell, 'echo out; echo err >&2; exit 3')
    const result = spawnSync(done[0], done.slice(1), { encoding: 'utf8', timeout: 5000 })
    assert.equal(result.status, 3, `${shell}: exit code ${result.status}, stderr ${result.stderr}`)
    assert.equal(result.stdout, 'out\n')
    assert.equal(result.stderr, 'err\n')
  }
  assert.ok(shells.length > 0, 'no shell to check')
  console.log(`ok: ${shells.join(', ')}`)
} finally {
  spawnSync('pkill', ['-f', scratch])
  rmSync(scratch, { recursive: true, force: true })
}
