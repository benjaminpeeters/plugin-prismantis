import type { On } from 'claude-code'
import type { TestBody } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { STEPS_TOOL } from '../hooks/steps'
import { PRESETS, PRESET_BACKGROUNDS, PRESET_NAMES } from '../hooks/presets'
import { contrast, previewBand, runFill, statusBand } from '../hooks/render'
import { clockOf, windowBox } from '../hooks/runs'
import { BACKGROUND_WRAPPER, DETACH_WRAPPER, NO_DETACHER, NO_TERMINAL_WRAPPER, TERMINAL_WRAPPER, cleanLine, shellLine } from '../hooks/shell'
import type { RunFill } from '../hooks/theme'
import { RUN_FILLS, resolveStyle } from '../hooks/theme'
import { DECIDED } from '../hooks/trials'
import { DEFAULTS } from './manifest-defaults'
import { labelled } from './buttons'
import { recordToasts, runResult } from './clipboard-env'

const GUM = { command: 'sudo apt install gum', kind: 'terminal', where: 'any terminal', purpose: 'installs gum' }
const LONG = { command: 'echo 1\necho 2\necho 3\necho 4\necho 5\necho 6', kind: 'terminal', where: 'any terminal', purpose: 'counts' }

const row = (entries: unknown[], surface: 'terminal' | 'desktop' = 'terminal') => ({
  plugin: 'prismantis',
  surface,
  viewport: { columns: 120, rows: 40 },
  component: 'ToolUse' as const,
  props: { tool_use_id: 'h-1', tool: HANDOFF_TOOL, input: { entries }, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false },
})

const stepsRow = (input: unknown, surface: 'terminal' | 'desktop' = 'terminal') => ({
  plugin: 'prismantis',
  surface,
  viewport: { columns: 140, rows: 60 },
  component: 'ToolUse' as const,
  props: { tool_use_id: 's-1', tool: STEPS_TOOL, input, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false },
})

const ALL = { handoffRunPane: true, handoffRunTab: true, handoffRunWindow: true, handoffRunBackground: true }

const NONE = { handoffRunPane: false, handoffRunTab: false, handoffRunWindow: false, handoffRunBackground: false }

const DIR = '/tmp/t/prismantis-runs/sess-1'

const statusOf = (id: string) => `${DIR}/${id}.status`

const BIN = '/t/bin'

const disks = new WeakMap<On, (path: string) => boolean>()

const world = (on: On, env: Record<string, string> = {}, tools: readonly string[] = [`${BIN}/setsid`]) => {
  mock.env(on, { SHELL: '/usr/bin/zsh', TMPDIR: '/tmp/t/', PATH: BIN, ...env })
  on('fs.exists', (_, e) => ({ value: tools.includes(e.path) || (disks.get(on)?.(e.path) ?? false) }))
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.cwd', () => ({ value: '/work' }))
  return mock.clock(on, { now: 1_000_000 })
}

const statusFiles = (on: On, present: readonly string[] = []) => {
  const files: Record<string, string> = {}
  const dirs = new Set<string>()
  const inside = (dir: string) => Object.keys(files).filter(f => f.startsWith(`${dir}/`) && !f.slice(dir.length + 1).includes('/'))
  disks.set(on, path => path in files || dirs.has(path) || present.includes(path))
  on('fs.read', (_, e) => (e.path in files ? { value: files[e.path]! } : { deny: `no such file ${e.path}` }))
  on('fs.write', (_, e) => {
    files[e.path] = e.text
    for (let at = e.path.lastIndexOf('/'); at > 0; at = e.path.lastIndexOf('/', at - 1)) dirs.add(e.path.slice(0, at))
    return { value: undefined }
  })
  const subdirs = (dir: string) => [...dirs].filter(d => d.startsWith(`${dir}/`) && !d.slice(dir.length + 1).includes('/'))
  on('fs.list', (_, e) => ({
    value: [
      ...subdirs(e.path).map(d => ({ name: d.slice(e.path.length + 1), kind: 'dir' as const, size: 0, mtimeMs: 0, isLink: false })),
      ...inside(e.path).map(f => ({ name: f.slice(e.path.length + 1), kind: 'file' as const, size: files[f]!.length, mtimeMs: 0, isLink: false })),
    ],
  }))
  on('fs.remove', (_, e) => {
    if (e.path in files) delete files[e.path]
    else if (dirs.has(e.path) && !inside(e.path).length && !subdirs(e.path).length) dirs.delete(e.path)
    else return { deny: `cannot remove ${e.path}` }
    return { value: undefined }
  })
  return { files, dirs }
}

const PANES = JSON.stringify([
  { pane_id: 4, tab_id: 1, left_col: 0, top_row: 0, size: { cols: 60, rows: 40 } },
  { pane_id: 5, tab_id: 1, left_col: 61, top_row: 0, size: { cols: 60, rows: 40 } },
])

test('each runner is its own switch, drawn in a fixed order; a custom command adds its button; a bad name fails loudly', () => {
  expect(resolveStyle(DEFAULTS).handoffRun).toEqual({ runners: [{ kind: 'pane' }, { kind: 'window' }, { kind: 'background' }], look: 'fill', frameShape: 'single', frameColor: 'dim', fill: 'coal', numbers: 'dotted', status: 'tint', line: 'brief', placeMark: 'purple', more: 'tail', moves: 'status', glyphs: 'tees', words: 'plain', click: 'all', paneClose: 'stay', failed: 'keep' })
  expect(resolveStyle({ ...DEFAULTS, handoffRunWindow: false }).handoffRun.runners.map(r => r.kind)).toEqual(['pane', 'background'])
  expect(resolveStyle({ ...DEFAULTS, ...ALL }).handoffRun.runners.map(r => r.kind)).toEqual(['pane', 'tab', 'window', 'background'])
  expect(resolveStyle({ ...DEFAULTS, ...NONE, handoffRunCommand: 'wezterm-dropdown spawn --cwd {cwd} --', handoffRunName: 'drop' }).handoffRun).toEqual({ runners: [{ kind: 'custom', template: ['wezterm-dropdown', 'spawn', '--cwd', '{cwd}', '--'], name: 'drop' }], look: 'fill', frameShape: 'single', frameColor: 'dim', fill: 'coal', numbers: 'dotted', status: 'tint', line: 'brief', placeMark: 'purple', more: 'tail', moves: 'status', glyphs: 'tees', words: 'plain', click: 'all', paneClose: 'stay', failed: 'keep' })
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunCommand: 'x --', handoffRunName: 'two words' })).toThrow(/handoffRunName must be one word/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunWindow: 'yes' })).toThrow(/handoffRunWindow must be true or false/)
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: with several runners a terminal entry has one labelled run button each, in order, and no tag`, { options: ALL }, async $ => {
    const ui = await $.ui.mount(row([GUM], surface) as never)
    const labels = (await ui.findAll({ type: 'Button' })).map(b => b.props.label).filter(l => String(l).startsWith('run '))
    expect(labels).toEqual(['run sudo apt install gum in a left pane', 'run sudo apt install gum in a new tab', 'run sudo apt install gum in a new terminal window', 'run sudo apt install gum in the background'])
    expect(await ui.find({ type: 'Text', text: /^ {2}in a left pane$/ })).toBeUndefined()
    await ui.unmount()
  })

  test(`${surface}: by default every terminal entry shows ▷ pane ▷ window ▷ bg, a hand-off card and a step card alike`, async $ => {
    const labels = async (ui: Awaited<ReturnType<typeof $.ui.mount>>) => (await ui.findAll({ type: 'Button' })).map(b => b.props.label).filter(l => String(l).startsWith('run '))
    const card = await $.ui.mount(row([GUM], surface) as never)
    expect(await labels(card)).toEqual(['run sudo apt install gum in a left pane', 'run sudo apt install gum in a new terminal window', 'run sudo apt install gum in the background'])
    for (const text of [/^ ▷ pane $/, /^ ▷ window $/, /^ ▷ bg $/]) expect(await card.find({ type: 'Text', text })).toBeTruthy()
    await card.unmount()
    const steps = await $.ui.mount(stepsRow({ steps: [{ kind: 'terminal', text: 'sudo apt install gum', where: 'any terminal' }] }, surface) as never)
    expect(await labels(steps)).toEqual(['run sudo apt install gum in a left pane', 'run sudo apt install gum in a new terminal window', 'run sudo apt install gum in the background'])
    await steps.unmount()
  })
}

test('every runner switched off draws no run button on a terminal entry', { options: NONE }, async $ => {
  const ui = await $.ui.mount(row([GUM]) as never)
  expect((await ui.findAll({ type: 'Button' })).some(b => String(b.props.label).startsWith('run '))).toBe(false)
  await ui.unmount()
})

test('▷ pane splits under the pane left of this one, runs the wrapper there, shows ⋯ and ↗, then the exit in the run line', { options: ALL }, async ($, on) => {
  const clock = world(on, { WEZTERM_PANE: '5' })
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    return e.argv.includes('list') ? runResult(0, '', PANES) : e.argv.includes('split-pane') ? runResult(0, '', '7\n') : runResult(0)
  })
  const { files } = statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  const split = calls.find(argv => argv.includes('split-pane'))!
  expect(split.slice(0, 13)).toEqual(['wezterm', 'cli', '--no-auto-start', 'split-pane', '--pane-id', '4', '--bottom', '--cwd', '/work', '--', '/usr/bin/zsh', '-ic', TERMINAL_WRAPPER])
  expect(split.slice(13)).toEqual(['prismantis', 'sudo apt install gum', statusOf(split[16]!), split[16]!, '/work', 'stay'])
  expect(await ui.find({ type: 'Text', text: /^⋯$/ })).toBeTruthy()
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect(calls.at(-1)).toEqual(['wezterm', 'cli', '--no-auto-start', 'activate-pane', '--pane-id', '7'])
  files[statusOf(split[16]!)] = `${split[16]} 0\n`
  await clock.advance(1000)
  expect(await ui.find({ type: 'Text', text: /^✓$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^ · 1\.0 s · ended at \d\d:\d\d$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^✓ exit 0$/ })).toBeTruthy()
  await ui.unmount()
})

test('▷ pane with no pane on its left splits this one to the left', { options: ALL }, async ($, on) => {
  const clock = world(on, { WEZTERM_PANE: '4' })
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    return e.argv.includes('list') ? runResult(0, '', PANES) : runResult(0, '', '8\n')
  })
  statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect(calls.find(argv => argv.includes('split-pane'))!.slice(3, 7)).toEqual(['split-pane', '--pane-id', '4', '--left'])
  await ui.unmount()
})

const LEFT_TTY = JSON.stringify([
  { pane_id: 4, tab_id: 1, left_col: 0, top_row: 0, size: { cols: 60, rows: 40 }, tty_name: '/dev/pts/7' },
  { pane_id: 5, tab_id: 1, left_col: 61, top_row: 0, size: { cols: 60, rows: 40 }, tty_name: '/dev/pts/8' },
])

const leftPane = (on: On, ps: string, psCode = 0) => {
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    if (e.argv[0] === 'ps') return psCode === 0 ? runResult(0, '', ps) : runResult(psCode, 'ps: bad tty')
    return e.argv.includes('list') ? runResult(0, '', LEFT_TTY) : e.argv.includes('split-pane') ? runResult(0, '', '7\n') : runResult(0)
  })
  return calls
}

test('▷ pane types the run into the left pane when it is an idle shell, and the status file still gives the exit', { options: ALL }, async ($, on) => {
  const clock = world(on, { WEZTERM_PANE: '5' })
  const calls = leftPane(on, '  300   300 Ss+  -zsh\n')
  const { files } = statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect(calls.find(argv => argv[0] === 'ps')).toEqual(['ps', '-t', 'pts/7', '-o', 'pid=', '-o', 'tpgid=', '-o', 'stat=', '-o', 'comm='])
  expect(calls.some(argv => argv.includes('split-pane'))).toBe(false)
  const [script, text] = Object.entries(files).find(([path]) => path.endsWith('.sh'))!
  const id = script.slice(`${DIR}/`.length, -'.sh'.length)
  expect(text).toBe(`rm -f -- "$0"\nexec ${shellLine(['/usr/bin/zsh', '-ic', TERMINAL_WRAPPER, 'prismantis', 'sudo apt install gum', statusOf(id), id, '/work', 'return'])}\n`)
  expect(calls.at(-1)).toEqual(['wezterm', 'cli', '--no-auto-start', 'send-text', '--pane-id', '4', '--no-paste', `\u0015 /bin/sh '${script}'\r`])
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect(calls.at(-1)).toEqual(['wezterm', 'cli', '--no-auto-start', 'activate-pane', '--pane-id', '4'])
  files[statusOf(id)] = `${id} 0\n`
  await clock.advance(1000)
  expect(await ui.find({ type: 'Text', text: /^✓$/ })).toBeTruthy()
  await ui.unmount()
})

test('▷ pane never types into a left pane running a program: it splits under it', { options: ALL }, async ($, on) => {
  const clock = world(on, { WEZTERM_PANE: '5' })
  const calls = leftPane(on, '  300   310 Ss   zsh\n  310   310 S+   nvim\n')
  const { files } = statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect(calls.find(argv => argv.includes('split-pane'))!.slice(3, 7)).toEqual(['split-pane', '--pane-id', '4', '--bottom'])
  expect(calls.some(argv => argv.includes('send-text'))).toBe(false)
  expect(Object.keys(files).some(path => path.endsWith('.sh'))).toBe(false)
  await ui.unmount()
})

test('▷ pane does not start when ps cannot tell whether the left pane is idle: ✗ and a toast', { options: ALL }, async ($, on) => {
  const clock = world(on, { WEZTERM_PANE: '5' })
  const toasts = recordToasts(on)
  const calls = leftPane(on, '', 1)
  statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect(toasts.at(-1)).toMatch(/ps could not tell whether pane 4 is idle: ps: bad tty/)
  expect(calls.some(argv => argv.includes('split-pane') || argv.includes('send-text'))).toBe(false)
  expect(await ui.find({ type: 'Text', text: /^✗$/ })).toBeTruthy()
  await ui.unmount()
})

test('▷ pane outside WezTerm does not start: ✗ and a toast saying why', { options: ALL }, async ($, on) => {
  const clock = world(on)
  const toasts = recordToasts(on)
  statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect(toasts.at(-1)).toMatch(/needs Claude Code running in WezTerm, and WEZTERM_PANE is not set/)
  expect(await ui.find({ type: 'Text', text: /^✗$/ })).toBeTruthy()
  await ui.unmount()
})

for (const [status, shown] of [['closed', /^✗ closed before it ended$/], ['129', /^✗ exit 129$/]] as const) {
  test(`a tab whose status reads ${status} shows ${shown.source}: a hang-up is told apart from a command that exits 129`, { options: ALL }, async ($, on) => {
    const clock = world(on)
    let id = ''
    on('process.run', (_, e) => {
      if (e.argv.includes('spawn')) id = e.argv.at(-3)!
      return runResult(0, '', e.argv.includes('spawn') ? '9\n' : '[]')
    })
    const { files } = statusFiles(on)
    const ui = await $.ui.mount(row([GUM]) as never)
    await ui.press({ key: 'hh-1.run0.tab' })
    await clock.settle()
    files[statusOf(id)] = `${id} ${status}\n`
    await clock.advance(1000)
    expect(await ui.find({ type: 'Text', text: shown })).toBeTruthy()
    await ui.unmount()
  })
}

test('the terminal wrapper writes closed on a hang-up, by its trap and by its watcher, never an exit code', () => {
  expect(TERMINAL_WRAPPER).toContain("trap '__prismantis_report closed; exit' HUP")
  expect(TERMINAL_WRAPPER).toContain('  __prismantis_report closed')
  expect(TERMINAL_WRAPPER).not.toContain('129')
})

test('moving a second bg run to the band sends the first back to its card, so the band shows one run and none is drawn nowhere', { options: { handoffRunBackground: true } }, async ($, on) => {
  const clock = world(on)
  statusFiles(on)
  const gates: (() => void)[] = []
  on('process.spawn', async function* (_, e) {
    yield { stream: 'stdout' as const, text: `out of ${e.argv.at(-1)}\n` }
    await new Promise<void>(done => {
      gates.push(done)
    })
    return { value: { code: 0, signal: null } }
  })
  const first = row([GUM])
  const ui = await $.ui.mount(first as never)
  const other = await $.ui.mount({ ...first, props: { ...first.props, tool_use_id: 'h-2', input: { entries: [{ ...GUM, command: 'echo two', purpose: 'prints two' }] } } } as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await other.press({ key: 'hh-2.run0.background' })
  await clock.advance(500)
  await ui.press({ key: 'hh-1.0.move.toband' })
  await clock.advance(200)
  await other.press({ key: 'hh-2.0.move.toband' })
  await clock.advance(200)
  expect(await ui.find({ type: 'Text', text: /^output in the band$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^out of sudo apt install gum$/ })).toBeTruthy()
  expect(await other.find({ type: 'Text', text: /^output in the band$/ })).toBeTruthy()
  const band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Text', text: /^out of echo two$/ })).toBeTruthy()
  for (const done of gates) done()
  await band.unmount()
  await other.unmount()
  await ui.unmount()
})

test('▷ window opens the first default terminal found on PATH through the detach wrapper; the exit comes from the status file', { options: ALL }, async ($, on) => {
  const clock = world(on, { PATH: '/a:/b' })
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    return runResult(0)
  })
  const { files } = statusFiles(on, ['/b/x-terminal-emulator'])
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.window' })
  await clock.settle()
  const opened = calls[0]!
  expect(opened.slice(0, 4)).toEqual(['/bin/sh', '-c', DETACH_WRAPPER, 'prismantis'])
  expect(opened.slice(5, 10)).toEqual(['/b/x-terminal-emulator', '-e', '/usr/bin/zsh', '-ic', TERMINAL_WRAPPER])
  expect(await ui.find({ type: 'Text', text: /^ · since \d\d:\d\d$/ })).toBeTruthy()
  files[statusOf(opened.at(-3)!)] = `${opened.at(-3)} 3\n`
  await clock.advance(1000)
  expect(await ui.find({ type: 'Text', text: /^✗ exit 3$/ })).toBeTruthy()
  await ui.unmount()
})

test('a terminal run started before a reload keeps its status file through the reload and still gets its exit code after it', { options: ALL }, async ($, on) => {
  const clock = world(on, { PATH: '/b' })
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    return runResult(0)
  })
  on('session.end', () => ({ sessionId: 'sess-1' }))
  const { files, dirs } = statusFiles(on, ['/b/x-terminal-emulator'])
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.window' })
  await clock.settle()
  const id = calls[0]!.at(-3)!
  await $.session.end({ reason: 'unload', sessionId: 'sess-1', resume: { id: '' } })
  expect(Object.keys(files)).toEqual([statusOf(id)])
  expect(dirs.has(DIR)).toBe(true)
  files[statusOf(id)] = `${id} 4\n`
  await clock.advance(1000)
  expect(await ui.find({ type: 'Text', text: /^✗ exit 4$/ })).toBeTruthy()
  expect(files).toEqual({})
  await ui.unmount()
})

test('a terminal run keeps its files in the session folder under TMPDIR, removed when the run ends; the folder goes when the session ends', { options: ALL }, async ($, on) => {
  const clock = world(on, { PATH: '/b' })
  const toasts = recordToasts(on)
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    return runResult(0)
  })
  on('session.end', () => ({ sessionId: 'sess-1' }))
  const { files, dirs } = statusFiles(on, ['/b/x-terminal-emulator'])
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.window' })
  await clock.settle()
  const first = calls[0]!.at(-3)!
  expect(calls[0]![4]).toBe(`${DIR}/${first}.err`)
  files[`${DIR}/${first}.err`] = ''
  expect(Object.keys(files).sort()).toEqual([`${DIR}/${first}.err`, statusOf(first)])
  files[statusOf(first)] = `${first} 0\n`
  await clock.advance(1000)
  expect(await ui.find({ type: 'Text', text: /^✓$/ })).toBeTruthy()
  expect(files).toEqual({})
  await ui.press({ key: 'hh-1.run0.window' })
  await clock.settle()
  const second = calls[1]!.at(-3)!
  expect(Object.keys(files)).toEqual([statusOf(second)])
  await $.session.end({ reason: 'clear', sessionId: 'sess-1', resume: { id: '' } })
  expect(files).toEqual({})
  expect(dirs.has(DIR)).toBe(false)
  await clock.advance(1000)
  expect(toasts.at(-1)).toBe(`Stopped following sudo apt install gum: its status file ${statusOf(second)} is gone, so how it ended is unknown`)
  await ui.unmount()
})

test('a background run writes no file', { options: ALL }, async ($, on) => {
  const clock = world(on)
  on('process.spawn', async function* () {
    return { value: { code: 0, signal: null } }
  })
  const { files, dirs } = statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(await ui.find({ type: 'Text', text: /^✓$/ })).toBeTruthy()
  expect(files).toEqual({})
  expect(dirs.size).toBe(0)
  await ui.unmount()
})

test('▷ window with no default terminal found does not start: ✗ and a toast naming what it looked for', { options: ALL }, async ($, on) => {
  const clock = world(on, { PATH: '/a' })
  const toasts = recordToasts(on)
  statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.window' })
  await clock.settle()
  expect(toasts.at(-1)).toMatch(/no default terminal found: looked for xdg-terminal-exec and x-terminal-emulator on PATH/)
  await ui.unmount()
})

test('bg streams the output live into the card: the status line, then the last 3 lines on the handoffRunFill colour (coal by default) with no frame, stderr in red, then the show-all button', { options: ALL }, async ($, on) => {
  const clock = world(on)
  const started: (readonly string[])[] = []
  on('process.spawn', async function* (_, e) {
    started.push(e.argv)
    for (let n = 1; n <= 5; n++) yield { stream: 'stdout' as const, text: `line ${n}\n` }
    yield { stream: 'stderr' as const, text: 'oops\n' }
    return { value: { code: 3, signal: null } }
  })
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(started).toEqual([['/bin/sh', '-c', NO_TERMINAL_WRAPPER, 'prismantis', '/usr/bin/zsh', '-c', BACKGROUND_WRAPPER, 'prismantis', 'sudo apt install gum']])
  const style = resolveStyle(DEFAULTS)
  const block = (await ui.findAll({ type: 'Box' })).find(box => box.key === 'block')
  expect(block?.props.backgroundColor).toBe(runFill(style.theme, style.background, 'coal'))
  expect(block?.props.borderStyle).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^✗ exit 3$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^ · \d\.\d s · ended at \d\d:\d\d$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^line 2$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^line 5$/ })).toBeTruthy()
  const { theme } = resolveStyle(DEFAULTS)
  expect((await ui.find({ type: 'Text', text: /^oops$/ }))?.props.color).toBe(theme.diffRemoved)
  expect(await labelled(ui, 'show all 6 lines')).toBeTruthy()
  await ui.unmount()
})

test('a run under an unsupported SHELL does not start: ✗ and a toast naming the shell', { options: ALL }, async ($, on) => {
  const clock = world(on, { SHELL: '/usr/bin/fish' })
  const toasts = recordToasts(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.settle()
  expect(toasts.at(-1)).toMatch(/SHELL is \/usr\/bin\/fish; a run needs one of bash, zsh, sh, dash, ksh/)
  expect(await ui.find({ type: 'Text', text: /^✗$/ })).toBeTruthy()
  await ui.unmount()
})

test('a run button runs a folded command whole on the first press and leaves the fold as it was; only the fold button opens it', { options: ALL }, async ($, on) => {
  const clock = world(on)
  const started: string[] = []
  on('process.spawn', async function* (_, e) {
    started.push(e.argv.at(-1)!)
    return { value: { code: 0, signal: null } }
  })
  const ui = await $.ui.mount(row([LONG]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(started).toEqual([LONG.command])
  expect(await labelled(ui, 'show full command')).toBeTruthy()
  await ui.press({ key: 'hh-1.0.cmdfold' })
  expect(await labelled(ui, 'hide full command')).toBeTruthy()
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(started).toEqual([LONG.command, LONG.command])
  expect(await labelled(ui, 'hide full command')).toBeTruthy()
  await ui.unmount()
})

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

const BLACKS: readonly RunFill[] = ['black', 'coal', 'charcoal', 'ink', 'night']

test('every tinted output colour stands apart from the code band in every preset; mono has none', () => {
  for (const name of PRESET_NAMES) {
    const theme = PRESETS[name]
    const background = PRESET_BACKGROUNDS[name]
    for (const kind of RUN_FILLS.filter(fill => !BLACKS.includes(fill))) {
      const fill = runFill(theme, background, kind)
      if (name === 'mono') {
        expect(fill).toBeUndefined()
        continue
      }
      const band = previewBand(theme, background)!
      expect(Math.hypot(...rgb(fill!).map((v, i) => v - rgb(band)[i]!))).toBeGreaterThanOrEqual(24)
      expect(contrast(fill!, background!)).toBeGreaterThanOrEqual(1.2)
    }
  }
})

test('handoffRunLook fill puts the lines on the handoffRunFill colour, frame in a thin dim box; mono draws the frame; bad values fail loudly', () => {
  const style = resolveStyle(DEFAULTS)
  const frame = { paddingX: 1, borderStyle: 'single', borderColor: style.theme.codeComment, borderDimColor: true }
  expect(windowBox(resolveStyle({ ...DEFAULTS, handoffRunLook: 'frame' }))).toEqual(frame)
  expect(windowBox(style)).toEqual({ paddingX: 1, backgroundColor: '#121212' })
  const grey = resolveStyle({ ...DEFAULTS, handoffRunFill: 'grey' })
  expect(windowBox(grey)).toEqual({ paddingX: 1, backgroundColor: runFill(style.theme, style.background, 'grey') })
  expect(runFill(style.theme, style.background, 'grey')).not.toBe(runFill(style.theme, style.background, 'accent'))
  const mono = resolveStyle({ ...DEFAULTS, theme: 'mono' })
  expect(windowBox(mono)).toEqual({ ...frame, borderColor: undefined })
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunLook: 'bar' })).toThrow(/handoffRunLook must be one of fill, frame/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunFill: 'mauve' })).toThrow(/handoffRunFill must be one of accent, black, coal, charcoal, ink, night, grey/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunPlaceMark: 'blink' })).toThrow(/handoffRunPlaceMark must be one of purple, chip, bold, dot, accent/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunLine: 'short' })).toThrow(/handoffRunLine must be one of brief, compact, icons, two/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunMoveGlyphs: 'triangles' })).toThrow(/handoffRunMoveGlyphs must be one of tees, bars, hollow, places, tacks, none/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunMoveWords: 'bold' })).toThrow(/handoffRunMoveWords must be one of plain, brackets, chip, underline, none/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunFrameShape: 'arrow' })).toThrow(/handoffRunFrameShape must be one of single, round, bold, double, classic, left/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunFrameColor: 'red' })).toThrow(/handoffRunFrameColor must be one of dim, accent, card, distinct/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunStatus: 'panel' })).toThrow(/handoffRunStatus must be one of none, soft, strong, tint/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunMore: 'link' })).toThrow(/handoffRunMore must be one of tail, button, earlier, corner, arrow/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunMoves: 'cycle' })).toThrow(/handoffRunMoves must be one of status, column, aside/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunClick: 'open' })).toThrow(/handoffRunClick must be one of all, none, fold/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunNumbers: 'on' })).toThrow(/handoffRunNumbers must be one of dotted, off, bar, thin/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunPaneClose: 'never' })).toThrow(/handoffRunPaneClose must be one of stay, close/)
  expect(() => resolveStyle({ ...DEFAULTS, handoffRunFailed: 'never' })).toThrow(/handoffRunFailed must be one of keep, close/)
  expect(resolveStyle({ ...DEFAULTS, handoffRunFailed: 'close' }).handoffRun.failed).toBe('close')
})

test('the terminal blacks are near-black fills, the same in every coloured preset; night darkens the theme background; mono has none', () => {
  expect((['black', 'coal', 'charcoal', 'ink'] as const).map(fill => runFill(PRESETS['catppuccin-mocha'], PRESET_BACKGROUNDS['catppuccin-mocha'], fill))).toEqual(['#0c0c0c', '#121212', '#1a1a1a', '#181825'])
  const night = runFill(PRESETS['catppuccin-mocha'], PRESET_BACKGROUNDS['catppuccin-mocha'], 'night')!
  expect(contrast(night, PRESET_BACKGROUNDS['catppuccin-mocha']!)).toBeGreaterThan(1)
  for (const fill of BLACKS) expect(runFill(PRESETS.mono, PRESET_BACKGROUNDS.mono, fill)).toBeUndefined()
})

const sixLines = (on: On) =>
  on('process.spawn', async function* () {
    for (let n = 1; n <= 6; n++) yield { stream: 'stdout' as const, text: `line ${n}\n` }
    return { value: { code: 0, signal: null } }
  })

test('▷ bg starts the command in a session of its own with no terminal, through setsid or else perl, so sudo or any other read of the terminal fails in the card and never reaches the screen', { options: { handoffRunBackground: true } }, async ($, on) => {
  const clock = world(on)
  const spawned: (readonly string[])[] = []
  on('process.spawn', async function* (_, e) {
    spawned.push(e.argv)
    yield { stream: 'stderr' as const, text: 'sudo: a terminal is required to read the password\n' }
    return { value: { code: 1, signal: null } }
  })
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(spawned).toEqual([['/bin/sh', '-c', NO_TERMINAL_WRAPPER, 'prismantis', '/usr/bin/zsh', '-c', BACKGROUND_WRAPPER, 'prismantis', 'sudo apt install gum']])
  expect(NO_TERMINAL_WRAPPER.split('\n')[0]).toBe('command -v setsid >/dev/null 2>&1 && exec setsid -w "$@"')
  expect(NO_TERMINAL_WRAPPER).toContain("exec perl -MPOSIX -e 'POSIX::setsid() // die")
  expect(NO_TERMINAL_WRAPPER.split('\n').slice(-1)).toEqual(['exit 127'])
  expect(NO_TERMINAL_WRAPPER).not.toMatch(/echo|needs|terminal/)
  expect(BACKGROUND_WRAPPER.split('\n').slice(2)).toEqual(["trap 'trap - TERM; kill -TERM 0' TERM", 'eval "$__prismantis_command" &', 'wait "$!"'])
  expect(await ui.find({ type: 'Text', text: /a terminal is required to read the password/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^✗ exit 1/ })).toBeTruthy()
  await ui.unmount()
})

test('a run time rounds before it splits: no 60.0 s and no 1 min 60 s', () => {
  expect(clockOf(400)).toBe('0.4 s')
  expect(clockOf(59_940)).toBe('59.9 s')
  expect(clockOf(59_960)).toBe('1 min 00 s')
  expect(clockOf(61_000)).toBe('1 min 01 s')
  expect(clockOf(119_600)).toBe('2 min 00 s')
  expect(clockOf(-5)).toBe('0.0 s')
})

test('▷ bg that cannot start, as when the session folder cannot be read, ends the run as not started with the reason', { options: { handoffRunBackground: true } }, async ($, on) => {
  mock.env(on, { SHELL: '/usr/bin/zsh', TMPDIR: '/tmp/t/', PATH: BIN })
  on('fs.exists', (_, e) => ({ value: e.path === `${BIN}/setsid` }))
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.cwd', () => ({ deny: 'the session folder is gone' }))
  const clock = mock.clock(on, { now: 1_000_000 })
  const spawned: (readonly string[])[] = []
  on('process.spawn', async function* (_, e) {
    spawned.push(e.argv)
    return { value: { code: 0, signal: null } }
  })
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(spawned).toEqual([])
  expect(await ui.find({ type: 'Text', text: /^✗ did not start: .*the session folder is gone/ })).toBeTruthy()
  await ui.unmount()
})

const REPEATS = (tool: string) => `prismantis: $.process.spawn: this repeats a ${tool} call that is not allowed; serve an allowed call at tool.run`

for (const [tool, line] of [['AskUserQuestion', "✗ Held: Claude's open question shares text with this command; answer it, then press again"], ['WebFetch', "✗ Held: Claude's open WebFetch call shares text with this command; decide its prompt, then press again"]] as const) {
  test(`a ▷ bg run Claude Code holds because an open ${tool} call shares its text says so on the card, not the raw refusal`, { options: { handoffRunBackground: true } }, async ($, on) => {
    const clock = world(on)
    on('process.spawn', async function* () {
      return { deny: REPEATS(tool) }
    })
    const ui = await $.ui.mount(row([GUM]) as never)
    await ui.press({ key: 'hh-1.run0.background' })
    await clock.advance(500)
    expect(await ui.find({ type: 'Text', text: new RegExp(`^${line.replace(/[.?*+()]/g, '\\$&')}$`) })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /did not start|serve an allowed call/ })).toBeUndefined()
    await ui.unmount()
  })
}

test('a ▷ window run Claude Code holds shows the held line and toast; an unrelated failure keeps its raw error', { options: ALL }, async ($, on) => {
  const clock = world(on, { PATH: '/b' })
  const toasts = recordToasts(on)
  let refusal = 'prismantis: $.process.run: this repeats an AskUserQuestion call that is not allowed; serve an allowed call at tool.run'
  on('process.run', () => ({ deny: refusal }))
  statusFiles(on, ['/b/x-terminal-emulator'])
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.window' })
  await clock.settle()
  expect(await ui.find({ type: 'Text', text: /^✗ Held: Claude's open question shares text with this command; answer it, then press again$/ })).toBeTruthy()
  expect(toasts.at(-1)).toBe("Held: Claude's open question shares text with this command; answer it, then press again")
  refusal = 'x-terminal-emulator: cannot open display'
  await ui.press({ key: 'hh-1.run0.window' })
  await clock.settle()
  expect(await ui.find({ type: 'Text', text: /^✗ did not start: .*cannot open display$/ })).toBeTruthy()
  expect(toasts.at(-1)).toMatch(/^Could not open it: .*cannot open display$/)
  await ui.unmount()
})

for (const [tools, starts] of [[[], false], [['/t/bin/perl'], true], [['/t/bin/setsid'], true]] as const) {
  test(`▷ bg with ${tools.length ? tools[0] : 'neither setsid nor perl'} on PATH ${starts ? 'starts' : 'does not start, spawns nothing and says what is missing'}`, { options: { handoffRunBackground: true } }, async ($, on) => {
    const clock = world(on, {}, tools)
    const toasts = recordToasts(on)
    const spawned: (readonly string[])[] = []
    on('process.spawn', async function* (_, e) {
      spawned.push(e.argv)
      return { value: { code: 0, signal: null } }
    })
    const ui = await $.ui.mount(row([GUM]) as never)
    await ui.press({ key: 'hh-1.run0.background' })
    await clock.advance(500)
    expect(spawned).toHaveLength(starts ? 1 : 0)
    expect(Boolean(await ui.find({ type: 'Text', text: new RegExp(`^✗ did not start: ${NO_DETACHER}$`) }))).toBe(!starts)
    if (!starts) expect(toasts.at(-1)).toBe(`Could not run it: ${NO_DETACHER}`)
    await ui.unmount()
  })
}

test('a ▷ bg command that exits 199 shows exit 199 and nothing else, like any exit code', { options: { handoffRunBackground: true } }, async ($, on) => {
  const clock = world(on)
  on('process.spawn', async function* () {
    return { value: { code: 199, signal: null } }
  })
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(await ui.find({ type: 'Text', text: /^✗ exit 199$/ })).toBeTruthy()
  await ui.unmount()
})

const bgRun = async ($: Parameters<TestBody>[0], on: On) => {
  const clock = world(on)
  sixLines(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  return ui
}

const BG = { handoffRunBackground: true }

const PALETTE = Array.from({ length: 256 }, (_, i) => `\x1b[48;5;${i}m ${String(i).padStart(3)} \x1b[0m${(i + 1) % 16 === 0 ? '\n' : ''}`).join('')

const PALETTE_ROWS = Array.from({ length: 16 }, (_, row) => Array.from({ length: 16 }, (_, n) => ` ${String(row * 16 + n).padStart(3)} `).join(''))

test('bg output keeps its text and drops escape sequences and control characters, so a colour table, a cursor move or a window title never reach the screen', { options: BG }, async ($, on) => {
  expect(PALETTE.split('\n').slice(0, 16).map(cleanLine)).toEqual(PALETTE_ROWS)
  expect(cleanLine('\x1b]0;my title\x07done \x1b[2A\x1b[10Cmoved\x1b[K')).toBe('done moved')
  expect(cleanLine('\x1b]8;;https://example.com\x1b\\link\x1b]8;;\x1b\\ \x1bPq#0\x1b\\ok\x1b(B')).toBe('link ok')
  expect(cleanLine('10%\r20%\r30%\r')).toBe('30%')
  expect(cleanLine('a\tb\x07\x08c\x7f')).toBe('a       bc')
  const clock = world(on)
  on('process.spawn', async function* () {
    yield { stream: 'stdout' as const, text: PALETTE }
    yield { stream: 'stdout' as const, text: '\x1b]0;my title\x07done \x1b[2Amoved\n' }
    return { value: { code: 0, signal: null } }
  })
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  for (const text of [PALETTE_ROWS[14]!, PALETTE_ROWS[15]!, 'done moved']) expect(await ui.find({ type: 'Text', text: new RegExp(`^${text}$`) })).toBeTruthy()
  expect((await ui.findAll({ type: 'Text' })).some(t => /[\x00-\x08\x0b-\x1f\x7f-\x9f]/.test(String(t.props.children)))).toBe(false)
  await ui.unmount()
})

test('handoffRunLine brief, the default: the status line names no place, says when it ended, is never cut; the move buttons wrap under it when it does not fit', { options: BG }, async ($, on) => {
  const ui = await bgRun($, on)
  expect((await ui.find({ type: 'Text', text: /^✓ exit 0 · \d\.\d s · ended at \d\d:\d\d$/ }))?.props.wrap).toBe('wrap')
  expect(await ui.find({ type: 'Text', text: /in the background/ })).toBeUndefined()
  const boxes = await ui.findAll({ type: 'Box' })
  expect(boxes.find(box => box.key === 'row')?.props.flexWrap).toBe('wrap')
  expect(boxes.find(box => box.key === 'moves')?.props.columnGap).toBe(1)
  expect(await ui.find({ type: 'Text', text: /^↧$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^band$/ })).toBeTruthy()
  await ui.unmount()
})

for (const [line, text] of [['compact', /^✓ 0 · \d\.\d s · \d\d:\d\d$/], ['icons', /^✓ \d\.\d s$/], ['two', /^took \d\.\d s · ended at \d\d:\d\d$/]] as const) {
  test(`handoffRunLine ${line} says only what it promises`, { options: { ...BG, handoffRunLine: line } }, async ($, on) => {
    const ui = await bgRun($, on)
    expect(await ui.find({ type: 'Text', text })).toBeTruthy()
    if (line !== 'two') expect(await ui.find({ type: 'Text', text: /ended at/ })).toBeUndefined()
    await ui.unmount()
  })
}

const ROWS = { ...BG, handoffRunClick: 'none' }

for (const status of ['soft', 'strong', 'tint'] as const) {
  test(`handoffRunStatus ${status} puts only the status line on its band; the output and the summary keep their colours`, { options: { ...BG, handoffRunStatus: status } }, async ($, on) => {
    const ui = await bgRun($, on)
    const style = resolveStyle(DEFAULTS)
    const band = statusBand(style.theme, style.background, status)
    expect(band).toBeDefined()
    const boxes = await ui.findAll({ type: 'Box' })
    expect(boxes.find(box => box.key === 'status')?.props.backgroundColor).toBe(band)
    expect(boxes.find(box => box.key === 'block')?.props.backgroundColor).toBe('#121212')
    expect((await ui.find({ type: 'Text', text: /^ {2}⋯ 3 more$/ }))?.props.backgroundColor).toBeUndefined()
    await ui.unmount()
  })
}

test('handoffRunStatus none leaves the status line without a band; tint is the default', { options: { ...BG, handoffRunStatus: 'none' } }, async ($, on) => {
  const ui = await bgRun($, on)
  expect((await ui.findAll({ type: 'Box' })).find(box => box.key === 'status')?.props.backgroundColor).toBeUndefined()
  expect(resolveStyle(DEFAULTS).handoffRun.status).toBe('tint')
  await ui.unmount()
})

for (const [numbers, cut] of [['bar', '│ '], ['thin', '▏ '], ['dotted', ' ┊ ']] as const) {
  test(`handoffRunNumbers ${numbers} draws the run line numbers 4, 5, 6 with ${cut.trim()} between number and text`, { options: { ...BG, handoffRunNumbers: numbers } }, async ($, on) => {
    const ui = await bgRun($, on)
    for (const n of ['4', '5', '6']) expect(await ui.find({ type: 'Text', text: new RegExp(`^${n}${cut.replace('│', '\\│')}$`) })).toBeTruthy()
    await ui.unmount()
  })
}

for (const [more, folded, opened] of [['earlier', /^↑ 3 earlier lines$/, /^↓ hide the 3 earlier lines$/], ['corner', /^⋯ 6$/, /^⋯ 3$/], ['tail', /^ {2}⋯ 3 more$/, /^ {2}⋯ fewer$/], ['arrow', /^▸$/, /^▾$/]] as const) {
  test(`handoffRunMore ${more} draws its own show-all control, which opens and closes the lines`, { options: { ...ROWS, handoffRunMore: more } }, async ($, on) => {
    const ui = await bgRun($, on)
    expect(await ui.find({ type: 'Text', text: folded })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^line 1$/ })).toBeUndefined()
    await ui.press({ key: 'hh-1.0.outfold' })
    expect(await ui.find({ type: 'Text', text: /^line 1$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: opened })).toBeTruthy()
    await ui.unmount()
  })
}

test('by default a click anywhere in the output box shows all the lines, a second the last 3 again; each line is padded so the whole row is the target', { options: BG }, async ($, on) => {
  const ui = await bgRun($, on)
  const target = (await ui.findAll({ type: 'Button' })).find(button => button.key === 'hh-1.0.outclick')
  expect(target).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^6 ┊ line 6 {2}⋯ 3 more {20,}$/ })).toBeTruthy()
  await ui.press({ key: 'hh-1.0.outclick' })
  expect(await ui.find({ type: 'Text', text: /^line 1$/ })).toBeTruthy()
  await ui.press({ key: 'hh-1.0.outclick' })
  expect(await ui.find({ type: 'Text', text: /^line 1$/ })).toBeUndefined()
  await ui.unmount()
})

test('handoffRunClick fold: a click on the output lines hides them behind one line, a second shows them', { options: { ...BG, handoffRunClick: 'fold' } }, async ($, on) => {
  const ui = await bgRun($, on)
  expect(await ui.find({ type: 'Text', text: /^line 6$/ })).toBeTruthy()
  await ui.press({ key: 'hh-1.0.outhide' })
  expect(await ui.find({ type: 'Text', text: /^line 6$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^▸ 6 output lines hidden$/ })).toBeTruthy()
  await ui.press({ key: 'hh-1.0.outhide' })
  expect(await ui.find({ type: 'Text', text: /^line 6$/ })).toBeTruthy()
  await ui.unmount()
})

for (const moves of ['column', 'aside'] as const) {
  test(`handoffRunMoves ${moves}: ↑ band and → pane stack in a narrow column ${moves === 'column' ? 'left' : 'right'} of the output lines, not on the status line`, { options: { ...BG, handoffRunMoves: moves } }, async ($, on) => {
    const ui = await bgRun($, on)
    const boxes = await ui.findAll({ type: 'Box' })
    const output = boxes.find(box => box.key === 'output')
    expect(output?.props.flexDirection).toBe('row')
    expect(boxes.find(box => box.key === 'moves')?.props.flexDirection).toBe('column')
    expect(await labelled(ui, 'show the output of sudo apt install gum in the band')).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^band$/ })).toBeTruthy()
    await ui.unmount()
  })
}

for (const [glyphs, band, pane] of [['tees', '↧', '↦'], ['bars', '⤓', '⇥'], ['hollow', '⇩', '⇨'], ['places', '▁', '▕'], ['tacks', '⊥', '⊣']] as const) {
  test(`handoffRunMoveGlyphs ${glyphs} draws the move buttons as ${band} and ${pane}, one space apart`, { options: { ...BG, handoffRunMoveGlyphs: glyphs } }, async ($, on) => {
    const ui = await bgRun($, on)
    for (const face of [band, pane]) expect(await ui.find({ type: 'Text', text: new RegExp(`^${face}$`) })).toBeTruthy()
    expect((await ui.findAll({ type: 'Box' })).find(box => box.key === 'moves')?.props.columnGap).toBe(1)
    expect(await labelled(ui, 'show the output of sudo apt install gum in the side pane')).toBeTruthy()
    await ui.unmount()
  })
}

for (const [words, face] of [['brackets', /^\[band\]$/], ['chip', /^ band $/], ['underline', /^band$/]] as const) {
  test(`handoffRunMoveWords ${words} draws the move word as ${String(face)} beside its icon`, { options: { ...BG, handoffRunMoveWords: words } }, async ($, on) => {
    const ui = await bgRun($, on)
    const word = await ui.find({ type: 'Text', text: face })
    expect(word).toBeTruthy()
    if (words === 'chip') expect(word?.props.inverse).toBe(true)
    if (words === 'underline') expect(word?.props.underline).toBe(true)
    expect(await ui.find({ type: 'Text', text: /^↧$/ })).toBeTruthy()
    await ui.unmount()
  })
}

test('handoffRunMoveWords none draws the icon alone; with no icon either, the word stays', { options: { ...BG, handoffRunMoveWords: 'none', handoffRunMoveGlyphs: 'none' } }, async ($, on) => {
  const ui = await bgRun($, on)
  expect(await ui.find({ type: 'Text', text: /^band$/ })).toBeTruthy()
  await ui.unmount()
})

const FRAME = { ...BG, handoffRunLook: 'frame' }

for (const shape of ['round', 'bold', 'double', 'classic'] as const) {
  test(`handoffRunFrameShape ${shape} draws the output frame as a ${shape} border`, { options: { ...FRAME, handoffRunFrameShape: shape } }, async ($, on) => {
    const ui = await bgRun($, on)
    expect((await ui.findAll({ type: 'Box' })).find(box => box.key === 'block')?.props.borderStyle).toBe(shape)
    await ui.unmount()
  })
}

test('handoffRunFrameShape left draws a │ bar down the left of each line and no border', { options: { ...FRAME, handoffRunFrameShape: 'left', handoffRunClick: 'none' } }, async ($, on) => {
  const ui = await bgRun($, on)
  expect((await ui.findAll({ type: 'Box' })).find(box => box.key === 'block')?.props.borderStyle).toBeUndefined()
  expect(await ui.findAll({ type: 'Text', text: /^│ $/ })).toHaveLength(3)
  await ui.unmount()
})

for (const [color, pick] of [['accent', 'accent'], ['card', 'codeComment'], ['distinct', 'heading']] as const) {
  test(`handoffRunFrameColor ${color} draws the frame in the ${pick} colour, not dimmed`, { options: { ...FRAME, handoffRunFrameColor: color } }, async ($, on) => {
    const ui = await bgRun($, on)
    const block = (await ui.findAll({ type: 'Box' })).find(box => box.key === 'block')
    expect(block?.props.borderColor).toBe(resolveStyle(DEFAULTS).theme[pick])
    expect(block?.props.borderDimColor).toBe(false)
    await ui.unmount()
  })
}

test('the frame and fill rows change nothing for the other look: fill ignores the frame shape, frame ignores the fill colour', { options: { ...BG, handoffRunFrameShape: 'double', handoffRunFill: 'black' } }, async ($, on) => {
  const ui = await bgRun($, on)
  const block = (await ui.findAll({ type: 'Box' })).find(box => box.key === 'block')
  expect(block?.props.borderStyle).toBeUndefined()
  expect(block?.props.backgroundColor).toBe('#0c0c0c')
  await ui.unmount()
})

test('a bg run shows live in the card with ↧ band and ↦ pane; ↧ band moves it out, ↦ pane on to the pane, ↥ card back', { options: BG }, async ($, on) => {
  const clock = world(on)
  const log = paneLog(on, false)
  const gate = slowRun(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect(await ui.find({ type: 'Text', text: /^step 1$/ })).toBeTruthy()
  expect(await labelled(ui, 'show the output of sudo apt install gum in the band')).toBeTruthy()
  expect(await labelled(ui, 'show the output of sudo apt install gum in the side pane')).toBeTruthy()
  await ui.press({ key: 'hh-1.0.move.toband' })
  await clock.advance(200)
  expect(await ui.find({ type: 'Text', text: /^output in the band$/ })).toBeTruthy()
  const band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Text', text: /^step 1$/ })).toBeTruthy()
  await band.press({ key: 'band.topane' })
  await clock.advance(200)
  expect(log).toEqual(['open prismantis-run'])
  expect(await band.find({ type: 'Text', text: /^step 1$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^output in the side pane$/ })).toBeTruthy()
  await ui.press({ key: 'hh-1.0.move.tocard' })
  await clock.advance(200)
  expect(log).toEqual(['open prismantis-run', 'close prismantis-run'])
  expect(await ui.find({ type: 'Text', text: /^step 1$/ })).toBeTruthy()
  gate.finish()
  await band.unmount()
  await ui.unmount()
})

const BAND = {
  plugin: 'prismantis',
  surface: 'terminal',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 30, bodyColumns: 110, scroll: { offset: 0, bodyRows: 29 }, view: {} },
  viewport: { columns: 120, rows: 60 },
} as never

test('handoffRunPlaceMark purple, the default: ▷ bg turns the bg button purple and bold, a later ▷ pane moves the mark to the pane button', { options: { ...BG, handoffRunPane: true } }, async ($, on) => {
  const clock = world(on, { WEZTERM_PANE: '5' })
  on('process.run', (_, e) => (e.argv.includes('list') ? runResult(0, '', PANES) : e.argv.includes('split-pane') ? runResult(0, '', '7\n') : runResult(0)))
  sixLines(on)
  statusFiles(on)
  const ui = await $.ui.mount(row([GUM]) as never)
  expect((await ui.find({ type: 'Text', text: /^ ▷ bg $/ }))?.props.color).toBeUndefined()
  await ui.press({ key: 'hh-1.run0.background' })
  await clock.advance(500)
  expect((await ui.find({ type: 'Text', text: /^ ▷ bg $/ }))?.props).toMatchObject({ color: '#b48ead', bold: true })
  expect((await ui.find({ type: 'Text', text: /^ ▷ pane $/ }))?.props.color).toBeUndefined()
  await ui.press({ key: 'hh-1.run0.pane' })
  await clock.settle()
  expect((await ui.find({ type: 'Text', text: /^ ▷ bg $/ }))?.props.color).toBeUndefined()
  expect((await ui.find({ type: 'Text', text: /^ ↗ pane $/ }))?.props.color).toBe('#b48ead')
  await ui.unmount()
})

test('every runs look was decided in a trial, and each decision is its option default', () => {
  const run = resolveStyle(DEFAULTS).handoffRun
  const defaults: Record<string, string> = { handoffRunStatus: run.status, handoffRunMoves: run.moves, handoffRunNumbers: run.numbers, handoffRunMore: run.more, handoffRunClick: run.click, handoffRunPaneClose: run.paneClose, handoffRunMoveGlyphs: run.glyphs, handoffRunMoveWords: run.words, handoffRunLook: run.look, handoffRunFrameShape: run.frameShape, handoffRunFrameColor: run.frameColor, handoffRunFill: run.fill, handoffRunLine: run.line, handoffRunPlaceMark: run.placeMark }
  const decided = DECIDED.filter(d => d.feature === 'runs')
  expect(decided.map(d => d.variable).sort()).toEqual(Object.keys(defaults).sort())
  for (const d of decided) expect(defaults[d.variable]).toBe(d.pick)
})

for (const [placeMark, prop, value, face] of [['chip', 'inverse', true, /^ ▷ bg $/], ['bold', 'underline', true, /^ ▷ bg $/], ['dot', 'bold', true, /^●▷ bg $/], ['accent', 'color', 'accent', /^ ▷ bg $/]] as const) {
  test(`handoffRunPlaceMark ${placeMark} marks the run button pressed last, and only it`, { options: { ...BG, handoffRunPane: true, handoffRunPlaceMark: placeMark } }, async ($, on) => {
    const ui = await bgRun($, on)
    const marked = await ui.find({ type: 'Text', text: face })
    expect(marked?.props[prop]).toBe(value === 'accent' ? resolveStyle(DEFAULTS).theme.accent : value)
    expect((await ui.find({ type: 'Text', text: /^ ▷ pane $/ }))?.props[prop]).toBeUndefined()
    await ui.unmount()
  })
}

const paneLog = (on: On, focused: boolean) => {
  const log: string[] = []
  on('ui.open', (_, e) => {
    log.push(`open ${e.id}`)
    return { value: { isPlaced: true as const } }
  })
  on('ui.close', (_, e) => {
    log.push(`close ${e.id}`)
    return { value: undefined }
  })
  on('ui.panes', () => ({ value: [{ id: 'prismantis-run', title: 'background run', isShown: true, isFocused: focused, isPlaced: true }] }))
  return log
}

const slowRun = (on: On) => {
  const gate = { finish: () => {} }
  on('process.spawn', async function* () {
    yield { stream: 'stdout' as const, text: 'step 1\n' }
    await new Promise<void>(done => {
      gate.finish = done
    })
    return { value: { code: 0, signal: null } }
  })
  return gate
}

for (const [paneClose, focused, closes] of [['close', false, true], ['close', true, false], ['stay', false, false]] as const) {
  test(`handoffRunPaneClose ${paneClose}: a bg run moved to the pane, whose pane ${focused ? 'got' : 'never got'} the keyboard, ${closes ? 'closes the pane when it ends' : 'leaves the pane open'}`, { options: { ...BG, handoffRunPaneClose: paneClose } }, async ($, on) => {
    const clock = world(on)
    statusFiles(on)
    const log = paneLog(on, focused)
    const gate = slowRun(on)
    const ui = await $.ui.mount(row([GUM]) as never)
    await ui.press({ key: 'hh-1.run0.background' })
    await clock.advance(200)
    await ui.press({ key: 'hh-1.0.move.topane' })
    await clock.advance(1000)
    gate.finish()
    await clock.advance(1000)
    expect(log).toEqual(closes ? ['open prismantis-run', 'close prismantis-run'] : ['open prismantis-run'])
    await ui.unmount()
  })
}

