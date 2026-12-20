import type { On, SessionMessage } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import type { ItemsView } from '../hooks/open-band'
import { FAILED_GLYPH, rowsOf } from '../hooks/open-band'
import { FAILED_ROW, FAILURE_LINES, NO_MARKS, RAN_ROW, allWaiting, commandsWithPins, failedRow, failuresFrom, failureReport, waitingCommands } from '../hooks/open-items'
import { PIN_GLYPH, PIN_ROW, commandPinOf, pinInk, pinsFrom } from '../hooks/pins'
import { resolveStyle } from '../hooks/theme'
import { DECIDED, checkedSpec } from '../hooks/trials'
import type { OpenItem } from '../types'
import { recordToasts, runResult } from './clipboard-env'
import { DEFAULTS } from './manifest-defaults'

const row = (name: string, data: unknown): SessionMessage => ({ role: 'user', text: '', toolUses: [], name, data })
const RAN = (item: string, at: number) => row(RAN_ROW, { item, at })
const FAILED = (item: string, at: number, code: number) => row(FAILED_ROW, { item, at, code })

test('a failed row keeps a command failing until a later ran row: the last of its ran and failed rows by time decides; a malformed row stops the band with its content', () => {
  expect(failuresFrom([RAN('h1.0', 1)], [FAILED('h1.0', 2, 1)])).toEqual({ 'h1.0': 1 })
  expect(failuresFrom([RAN('h1.0', 1), RAN('h1.0', 3)], [FAILED('h1.0', 2, 1)])).toEqual({})
  expect(failuresFrom([RAN('h1.0', 1), RAN('h1.0', 3)], [FAILED('h1.0', 2, 1), FAILED('h1.0', 4, 127)])).toEqual({ 'h1.0': 127 })
  expect(failedRow('h1.0', 5, 2).data).toEqual({ item: 'h1.0', at: 5, code: 2 })
  expect(() => failedRow('h1.0', 5, 0)).toThrow('prismantis: a failed run needs a non-zero integer exit code, not 0')
  expect(() => failedRow('h1.0', 5, 1.5)).toThrow('prismantis: a failed run needs a non-zero integer exit code, not 1.5')
  expect(() => failuresFrom([], [FAILED('h1.0', 2, 0)])).toThrow('prismantis: a prismantis.failed row of this session holds {"item":"h1.0","at":2,"code":0}, not { item, at, code } with a non-zero code')
})

test('the failure report names the command, the place it ran, the exit code and the last lines of its output, fenced so backticks in them cannot break out', () => {
  const lines = Array.from({ length: 25 }, (_, n) => `line ${n + 1}`)
  const text = failureReport({ command: 'make test', code: 2, place: '▷ bg', output: { lines, total: lines.length } })
  expect(text).toContain('prismantis: the user ran this hand-off command from its card (▷ bg) and it ended with exit code 2:\n\n```\nmake test\n```')
  expect(text).toContain(`The last ${FAILURE_LINES} of its 25 output lines:\n\n\`\`\`\nline 6\n`)
  expect(text).toContain('line 25\n```')
  expect(text).not.toContain('line 5\n')
  expect(failureReport({ command: 'false', code: 1, place: '▷ bg', output: { lines: [], total: 0 } })).toContain('It printed nothing.')
  expect(failureReport({ command: 'false', code: 1, place: '▷ pane', output: null })).toContain('Its output went to the terminal it ran in, which prismantis does not capture')
  expect(failureReport({ command: 'echo ```', code: 1, place: '▷ bg', output: { lines: ['```'], total: 1 } })).toContain('````\necho ```\n````')
})

const FAILS = { kind: 'terminal', where: 'Shell #1', opens: { name: 'Shell #1', is: 'terminal' }, command: 'false', purpose: 'Fails' }
const TRUE = { kind: 'terminal', where: 'Shell #1', command: 'true', purpose: 'Passes' }
const handed: SessionMessage[] = [
  { role: 'user', text: 'hand me both', toolUses: [] },
  { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: [FAILS, TRUE] } }] },
  { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 'h1', text: 'ok', isError: false }] },
]

const failedOf = (item: OpenItem): number | null | undefined => (item.kind === 'command' || (item.kind === 'pin' && item.what !== 'reply') ? item.failed : undefined)

test('a failing command stays among the commands, run or not, with its exit code; a pinned one keeps its pin and gets the code too', () => {
  const items = waitingCommands(allWaiting(handed, HANDOFF_TOOL), NO_MARKS, [])
  expect(commandsWithPins(items, [], NO_MARKS, ['h1.0', 'h1.1'], { 'h1.0': 1 }).map(item => [item.id, failedOf(item)])).toEqual([['h1.0', 1]])
  expect(commandsWithPins(items, [], NO_MARKS, ['h1.0', 'h1.1'], {})).toEqual([])
  const pins = pinsFrom([row(PIN_ROW, commandPinOf(items[0]!, 9))])
  expect(commandsWithPins(items, pins, NO_MARKS, ['h1.0'], { 'h1.0': 1 }).map(item => [item.id, failedOf(item)])).toEqual([['p:h1.0:9', 1], ['h1.1', null]])
})

const AT = new Date(2026, 11, 9, 16, 0).getTime()

const view = (pinned = false): ItemsView => {
  const items = waitingCommands(allWaiting(handed, HANDOFF_TOOL), NO_MARKS, [])
  const pins = pinned ? pinsFrom([row(PIN_ROW, commandPinOf(items[0]!, 9))]) : []
  return ({ style: resolveStyle(DEFAULTS), items: commandsWithPins(items, pins, NO_MARKS, ['h1.1'], { 'h1.0': 1 }), times: {}, clock: () => '', now: AT, open: { closed: [], undo: [], more: false }, formRows: 0, focus: null, rows: 40 }) as unknown as ItemsView
}

test('a failed row reads a ✗ in the removed red in place of its $; a pinned failed row keeps its pin at the end; the failmark trial decision stays decided', () => {
  const style = resolveStyle(DEFAULTS)
  expect(rowsOf(view())[0]).toMatchObject({ noun: 'card', glyph: FAILED_GLYPH, ink: style.theme.diffRemoved, pieces: [{ text: 'false' }] })
  expect(rowsOf(view(true))[0]).toMatchObject({ noun: 'pinned card', glyph: FAILED_GLYPH, ink: style.theme.diffRemoved, pieces: [{ text: 'false' }, { text: ' ' }, { text: PIN_GLYPH, color: pinInk(style) }] })
  expect(DECIDED.filter(d => d.feature === 'failmark').map(d => [d.variable, d.pick, d.decided])).toEqual([['failMark', 'cross', '2026-12-15']])
  expect(() => checkedSpec({ name: 'failmark', title: 'Failed run mark', variables: [{ name: 'failMark', what: 'the mark', options: [{ short: 'warn', say: 'a warning sign' }] }], checks: [] })).toThrow('The failmark trial offers failMark, decided on 2026-12-15 (cross)')
})

const start = async ($: Engine, on: On, kept: SessionMessage[] = []) => {
  const rows = [...kept]
  const clock = mock.clock(on, { now: AT })
  on('session.messages', (_, e) => ({ value: (e as { name?: string }).name === undefined ? handed : rows.filter(r => r.name === (e as { name?: string }).name) }))
  on('session.append', (_, e, next) => {
    rows.push({ role: 'user', text: '', toolUses: [], name: e.message.name, data: e.message.data })
    return next(e)
  })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__prismantis__${e.name}` } }))
  mock.env(on, { SHELL: '/usr/bin/zsh', TMPDIR: '/tmp/t/', PATH: '/t/bin', WEZTERM_PANE: '5' })
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/tmp' }))
  const sent: string[] = []
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text }
  })
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  return { rows, sent, clock }
}

const bgFails = (on: On, code: number, lines: readonly string[]) => {
  on('fs.exists', (_, e) => ({ value: e.path === '/t/bin/setsid' }))
  on('process.spawn', async function* () {
    for (const line of lines) yield { stream: 'stdout' as const, text: `${line}\n` }
    return { value: { code, signal: null } }
  })
}

const card = () => ({ plugin: 'prismantis', component: 'ToolUse' as const, props: { tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: [FAILS, TRUE] }, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false }, viewport: { columns: 120, rows: 40 }, surface: 'terminal' as const })
const band = () => ({ plugin: 'prismantis', component: 'AbovePrompt' as const, props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, bodyColumns: 110, scroll: { offset: 0, bodyRows: 40 }, view: {} }, viewport: { columns: 120, rows: 40, isFullscreen: true }, surface: 'terminal' as const })
const JUMP = "jump to the command's card in the transcript"
const count = async (ui: { findAll: (q: { type: 'Button' }) => Promise<{ props: Record<string, unknown> }[]> }) => (await ui.findAll({ type: 'Button' })).filter(b => b.props.label === JUMP).length

const BG = { handoffRunBackground: true }

test('keep: a bg run that fails brings its row back with the failure mark, keeps a failed row, and sends Claude one report with the code and the last lines', { options: BG }, async ($, on) => {
  recordToasts(on)
  bgFails(on, 1, ['first', 'second'])
  const { rows, sent, clock } = await start($, on)
  const ui = await $.ui.mount(card())
  const bar = await $.ui.mount(band())
  expect(await count(bar)).toBe(2)
  await ui.press({ key: 'hh1.run0.background' })
  await clock.advance(500)
  expect(rows.filter(r => r.name === FAILED_ROW).map(r => { const d = r.data as { item: string; code: number }; return [d.item, d.code] })).toEqual([['h1.0', 1]])
  expect(await count(bar)).toBe(2)
  expect(await bar.find({ type: 'Text', text: /^✗ $/ })).toBeTruthy()
  expect(sent).toEqual([failureReport({ command: 'false', code: 1, place: '▷ bg', output: { lines: ['first', 'second'], total: 2 } })])
  await ui.unmount()
  await bar.unmount()
})

test('keep: a later run of a failed command that succeeds closes its row again, with no second report', { options: BG }, async ($, on) => {
  recordToasts(on)
  bgFails(on, 0, ['ok'])
  const { sent, clock } = await start($, on, [RAN('h1.0', AT - 2000), FAILED('h1.0', AT - 1000, 1)])
  const ui = await $.ui.mount(card())
  const bar = await $.ui.mount(band())
  expect(await count(bar)).toBe(2)
  await ui.press({ key: 'hh1.run0.background' })
  await clock.advance(500)
  expect(await count(bar)).toBe(1)
  expect(sent).toEqual([])
  await ui.unmount()
  await bar.unmount()
})

test('after a reload or resume the failed rows bring the failure back with its mark, and nothing is reported again', async ($, on) => {
  const { sent } = await start($, on, [RAN('h1.0', AT - 2000), FAILED('h1.0', AT - 1000, 1), RAN('h1.1', AT - 500)])
  const bar = await $.ui.mount(band())
  expect(await count(bar)).toBe(1)
  expect(await bar.find({ type: 'Text', text: /^✗ $/ })).toBeTruthy()
  expect(sent).toEqual([])
  await bar.unmount()
})

test('close: a failed run closes its row at the press and keeps it closed, with no failed row and no report', { options: { ...BG, handoffRunFailed: 'close' } }, async ($, on) => {
  recordToasts(on)
  bgFails(on, 1, ['oops'])
  const { rows, sent, clock } = await start($, on)
  const ui = await $.ui.mount(card())
  const bar = await $.ui.mount(band())
  await ui.press({ key: 'hh1.run0.background' })
  await clock.advance(500)
  expect(await count(bar)).toBe(1)
  expect(rows.filter(r => r.name === FAILED_ROW)).toEqual([])
  expect(sent).toEqual([])
  await ui.unmount()
  await bar.unmount()
})

test('close: failed rows left by keep do not bring a row back', { options: { handoffRunFailed: 'close' } }, async ($, on) => {
  await start($, on, [RAN('h1.0', AT - 2000), FAILED('h1.0', AT - 1000, 1)])
  const bar = await $.ui.mount(band())
  expect(await count(bar)).toBe(1)
  await bar.unmount()
})

const PANES = JSON.stringify([
  { pane_id: 4, tab_id: 1, left_col: 0, top_row: 0, size: { cols: 60, rows: 40 } },
  { pane_id: 5, tab_id: 1, left_col: 61, top_row: 0, size: { cols: 60, rows: 40 } },
])

test('keep: a ▷ pane run that ends non-zero, read from its status file, brings its row back and reports that its output stayed in the terminal', { options: { handoffRunPane: true } }, async ($, on) => {
  recordToasts(on)
  const files: Record<string, string> = {}
  on('fs.exists', (_, e) => ({ value: e.path in files }))
  on('fs.write', (_, e) => {
    files[e.path] = e.text
    return { value: undefined }
  })
  on('fs.read', (_, e) => (e.path in files ? { value: files[e.path]! } : { deny: `no such file ${e.path}` }))
  on('fs.remove', (_, e) => {
    delete files[e.path]
    return { value: undefined }
  })
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    return e.argv.includes('list') ? runResult(0, '', PANES) : e.argv.includes('split-pane') ? runResult(0, '', '7\n') : runResult(0)
  })
  const { rows, sent, clock } = await start($, on)
  const ui = await $.ui.mount(card())
  const bar = await $.ui.mount(band())
  await ui.press({ key: 'hh1.run0.pane' })
  await clock.settle()
  expect(await count(bar)).toBe(1)
  const split = calls.find(argv => argv.includes('split-pane'))!
  const id = split[16]!
  files[`/tmp/t/prismantis-runs/sess-1/${id}.status`] = `${id} 1\n`
  await clock.advance(1000)
  expect(rows.filter(r => r.name === FAILED_ROW).map(r => (r.data as { item: string; code: number }).item)).toEqual(['h1.0'])
  expect(await count(bar)).toBe(2)
  expect(sent).toEqual([failureReport({ command: 'false', code: 1, place: '▷ pane', output: null })])
  await ui.unmount()
  await bar.unmount()
})

test('keep: a bg run with more output than the card keeps reports its true line count and its last lines', { options: BG }, async ($, on) => {
  recordToasts(on)
  const lines = Array.from({ length: 250 }, (_, n) => `line ${n + 1}`)
  bgFails(on, 1, lines)
  const { sent, clock } = await start($, on)
  const ui = await $.ui.mount(card())
  await ui.press({ key: 'hh1.run0.background' })
  await clock.advance(500)
  expect(sent).toHaveLength(1)
  expect(sent[0]).toContain(`The last ${FAILURE_LINES} of its 250 output lines:`)
  expect(sent[0]).toContain('line 231\n')
  expect(sent[0]).toContain('line 250\n')
  expect(sent[0]).not.toContain('line 230\n')
  await ui.unmount()
})

test('keep: two overlapping runs of one command, the first failing after the second started and the second ending with exit 0, end with the row closed: the latest ending decides', { options: { handoffRunPane: true, handoffRunBackground: true } }, async ($, on) => {
  recordToasts(on)
  const files: Record<string, string> = {}
  on('fs.exists', (_, e) => ({ value: e.path in files || e.path === '/t/bin/setsid' }))
  on('fs.write', (_, e) => {
    files[e.path] = e.text
    return { value: undefined }
  })
  on('fs.read', (_, e) => (e.path in files ? { value: files[e.path]! } : { deny: `no such file ${e.path}` }))
  on('fs.remove', (_, e) => {
    delete files[e.path]
    return { value: undefined }
  })
  const calls: (readonly string[])[] = []
  on('process.run', (_, e) => {
    calls.push(e.argv)
    return e.argv.includes('list') ? runResult(0, '', PANES) : e.argv.includes('split-pane') ? runResult(0, '', '7\n') : runResult(0)
  })
  let release: () => void = () => undefined
  const gate = new Promise<void>(resolve => {
    release = resolve
  })
  on('process.spawn', async function* () {
    await gate
    return { value: { code: 1, signal: null } }
  })
  const { rows, sent, clock } = await start($, on)
  const ui = await $.ui.mount(card())
  const bar = await $.ui.mount(band())
  await ui.press({ key: 'hh1.run0.background' })
  await clock.settle()
  await ui.press({ key: 'hh1.run0.pane' })
  await clock.settle()
  expect(await count(bar)).toBe(1)
  release()
  await clock.advance(500)
  expect(await count(bar)).toBe(2)
  expect(sent).toHaveLength(1)
  const id = calls.find(argv => argv.includes('split-pane'))![16]!
  files[`/tmp/t/prismantis-runs/sess-1/${id}.status`] = `${id} 0\n`
  await clock.advance(1000)
  expect(await count(bar)).toBe(1)
  expect(failuresFrom(rows.filter(r => r.name === RAN_ROW), rows.filter(r => r.name === FAILED_ROW))).toEqual({})
  expect(sent).toHaveLength(1)
  await ui.unmount()
  await bar.unmount()
})
