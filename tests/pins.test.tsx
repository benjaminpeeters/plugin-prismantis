import type { On, SessionMessage } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { ITEM_KINDS, kindInk } from '../hooks/cards'
import type { ItemsView } from '../hooks/open-band'
import { UNPIN_COMMAND_ROW_LABEL, UNPIN_ROW_LABEL, leadSegments, rowsOf } from '../hooks/open-band'
import { ITEM_AT_ROW, NO_MARKS, RAN_ROW, allWaiting, commandsWithPins, ranFrom, timesOfItems, waitingCommands } from '../hooks/open-items'
import { COMMAND_PIN_LABEL, COMMAND_UNPIN_LABEL, PIN_GLYPH, PIN_LABEL, PIN_ROW, UNPIN_LABEL, commandPinOf, commandPinOff, isPinOpen, pinInk, pinLine, pinOf, pinOff, pinOffOf, pinnedAgain, pinnedSubjects, pinsFrom } from '../hooks/pins'
import { headingColor } from '../hooks/render'
import { resolveStyle } from '../hooks/theme'
import { DECIDED, checkedSpec } from '../hooks/trials'
import type { CommandItem, OpenItem, ReplyPin } from '../types'
import { labelled } from './buttons'
import { recordToasts, runResult } from './clipboard-env'
import { DEFAULTS } from './manifest-defaults'

const REPLY = [
  'Short answer: the **band** keeps it. The rest explains why.',
  'A second line of the same paragraph.',
  '',
  '## How pins are kept',
  '',
  'Each pin is a row in the session.',
].join('\n')

const prompt = (text: string): SessionMessage => ({ role: 'user', text, toolUses: [] })
const reply = (text: string): SessionMessage => ({ role: 'assistant', text, toolUses: [] })
const results = (id: string): SessionMessage => ({ role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: id, text: 'ok', isError: false }] })

const conversation = [prompt('How are pins kept?'), reply(REPLY)]

test("a pin row reads the reply's first line, markup removed: a paragraph's first line, a heading, a list's first item, a quote's first line, or a code-only reply's fence line", () => {
  expect(pinLine(REPLY)).toBe('Short answer: the band keeps it. The rest explains why.')
  expect(pinLine('# Pins\n\nText.')).toBe('Pins')
  expect(pinLine('- **first** item\n- second')).toBe('first item')
  expect(pinLine('> quoted `line`\n> more')).toBe('quoted line')
  expect(pinLine('```ts\nconst x = 1\n```')).toBe('```ts')
  expect(() => pinLine('   \n ')).toThrow('prismantis: a reply with no text cannot be pinned')
})

const pinRow = (data: unknown): SessionMessage => ({ role: 'user', text: '', toolUses: [], name: PIN_ROW, data })

const ON = (reply: string, at: number) => pinRow(pinOf(reply, REPLY, at))
const OFF = (reply: string, at: number) => pinRow({ reply, at, on: false })

test('pins live in the session as named rows: the last row of a reply decides, a pin again after an unpin is a new item, a malformed row stops the band with its content', () => {
  expect(pinsFrom([ON('r1', 1), ON('r2', 2)]).map(p => p.id)).toEqual(['p:r1:1', 'p:r2:2'])
  expect(pinsFrom([ON('r1', 1), OFF('r1', 2)])).toEqual([])
  expect(pinsFrom([ON('r1', 1), OFF('r1', 2), ON('r1', 3)]).map(p => [p.id, p.subject, p.at])).toEqual([['p:r1:3', 'r1', 3]])
  expect(() => pinsFrom([pinRow({ reply: 'r1', at: 1, on: true })])).toThrow('prismantis: a prismantis.pin row of this session holds {"reply":"r1","at":1,"on":true}')
})

test('a pin is open while the last pin row of its reply pins it, whatever the band closed; ↺ pins again, at a new time, only the ids that were pin rows', () => {
  const pins = pinsFrom([ON('r2', 2), ON('r1', 1)])
  expect(isPinOpen(pins, 'r1')).toBe(true)
  expect(isPinOpen(pinsFrom([ON('r1', 1), OFF('r1', 2)]), 'r1')).toBe(false)
  expect(isPinOpen(pins, 'r3')).toBe(false)
  expect(pinnedSubjects(pins)).toEqual(['r1', 'r2'])
  expect(pinOff('r1', 5)).toEqual({ reply: 'r1', at: 5, on: false })
  expect(pinnedAgain([ON('r1', 1), OFF('r1', 2), ON('r2', 3)], ['p:r1:1', 'c.0'], 9)).toEqual([{ ...pinOf('r1', REPLY, 9) }])
  expect(() => pinsFrom([pinRow({ reply: 'r1', at: 1, on: false, line: 'x' })])).toThrow('prismantis: a prismantis.pin row of this session holds')
})

const AT = new Date(2026, 11, 8, 16, 0).getTime()
const MINUTE = 60_000

const pinItem = (id: string, minutes: number): ReplyPin => ({ kind: 'pin', id: `p:${id}`, at: AT - minutes * MINUTE, line: pinLine(REPLY), subject: id, what: 'reply' })

const bandItems = (): OpenItem[] => [
  ...waitingCommands([{ id: 'c', input: { entries: [{ command: '/prismantis demo', kind: 'claude', where: 'here', purpose: 'Draws every feature' }, { command: 'tsc -p .', kind: 'terminal', where: 'any terminal', purpose: 'Type-checks' }] } }], NO_MARKS, []).map(item => ({ ...item, failed: null })),
  pinItem('old', 30),
  pinItem('new', 5),
]

const bandView = (): ItemsView =>
  ({ style: resolveStyle(DEFAULTS), items: bandItems(), times: { 'c.0': AT - 10 * MINUTE, 'c.1': AT - 20 * MINUTE, 'p:old': AT - 30 * MINUTE, 'p:new': AT - 5 * MINUTE }, clock: () => '', now: AT, open: { closed: [], undo: [], more: false }, formRows: 0, focus: null, rows: 40 }) as unknown as ItemsView

test('pin rows sit among the other rows by the time they were pinned, led by a pin in the heading 4 colour, reading the first line and jumping to their reply', () => {
  const rows = rowsOf(bandView())
  expect(rows.map(r => r.key)).toEqual(['p:new', 'c.0', 'c.1', 'p:old'])
  const pin = rows[0]!
  expect(pin).toMatchObject({ noun: 'reply', glyph: PIN_GLYPH, target: 'new', ids: ['p:new'], pieces: [{ text: 'Short answer: the band keeps it. The rest explains why.' }] })
  expect(leadSegments(pin)[0]!.color).toBe(headingColor(resolveStyle(DEFAULTS).theme, 4))
})

const USER_SETUP = { theme: 'catppuccin-mocha', accentColor: '#ff7a00', headingColor: '#ffc342', heading1Color: '#FFDD00', heading2Color: '#EE222E', heading3Color: '#fb8215', heading4Color: '#58A6FF', replyBulletColor: '#c8c8c8', agentColor: '#3e63dd', sessionColor: '#d6409f' }

test('the pin colour, heading 4, is no band kind colour, in the default theme and in a setup with its own heading, accent and reply colours', () => {
  for (const options of [DEFAULTS, { ...DEFAULTS, ...USER_SETUP }]) {
    const style = resolveStyle(options)
    const kinds = ITEM_KINDS.map(kind => kindInk(style, kind)?.toLowerCase())
    expect(kinds).not.toContain(pinInk(style)!.toLowerCase())
  }
})

test('the pin looks decided in the pins trial stay in the decided list, so none can be asked again', () => {
  expect(DECIDED.filter(d => d.feature === 'pins').map(d => [d.variable, d.pick, d.decided])).toEqual([['pinIcon', 'pin', '2026-12-08'], ['pinText', 'line', '2026-12-08'], ['pinMark', 'pin', '2026-12-08'], ['pinInk', 'heading4', '2026-12-08'], ['pinPlace', 'time', '2026-12-08']])
  const again = { name: 'pins', title: 'Reply pins', variables: [{ name: 'pinIcon', what: 'the icon', options: [{ short: 'pin', say: 'a pin' }] }], checks: [] }
  expect(() => checkedSpec(again)).toThrow('The pins trial offers pinIcon, decided on 2026-12-08 (pin)')
})

const start = async ($: Engine, on: On, messages: SessionMessage[], kept: SessionMessage[] = [], env: Record<string, string> = {}) => {
  const rows = [...kept]
  mock.clock(on, { now: AT })
  on('session.messages', (_, e) => ({ value: (e as { name?: string }).name === undefined ? messages : rows.filter(row => row.name === (e as { name?: string }).name) }))
  on('session.append', (_, e, next) => {
    rows.push({ role: 'user', text: '', toolUses: [], name: e.message.name, data: e.message.data })
    return next(e)
  })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__prismantis__${e.name}` } }))
  mock.env(on, env)
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  return rows
}

type Written = { key: string; value: unknown }

const watchState = (on: On): Written[] => {
  const written: Written[] = []
  on('state.set', { plugin: 'prismantis' }, (_, e, next) => {
    written.push({ key: e.key, value: e.value })
    return next(e)
  })
  return written
}

const lastOf = (written: readonly Written[], key: string): unknown => written.findLast(w => w.key === key)?.value

const dismissed = (written: readonly Written[]): string[] => JSON.parse(/"dismissed":(\[[^\]]*\])/.exec(JSON.stringify(lastOf(written, 'openMarks')))![1]!)

const pinWrites = (written: readonly Written[]): unknown[] => written.filter(w => w.key === 'pinnedIds').map(w => w.value)

const band = () => ({ plugin: 'prismantis', component: 'AbovePrompt' as const, props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 40, bodyColumns: 110, scroll: { offset: 0, bodyRows: 40 }, view: {} }, viewport: { columns: 120, rows: 40, isFullscreen: true }, surface: 'terminal' as const })

const message = (requestId: string, text = REPLY) => ({ plugin: 'prismantis', requestId, component: 'AssistantMessage' as const, props: { text, isFirstOfReply: true }, viewport: { columns: 120, rows: 40 }, surface: 'terminal' as const })

const JUMP = 'jump to the pinned reply in the transcript'

const count = async (ui: { findAll: (q: { type: 'Button' }) => Promise<{ props: Record<string, unknown> }[]> }, label: string) =>
  (await ui.findAll({ type: 'Button' })).filter(b => b.props.label === label).length

test('a click on the reply icon pins the reply: a row in the band, the icon pinned; a second click unpins it from both', async ($, on) => {
  const toasts = recordToasts(on)
  const rows = await start($, on, conversation)
  const msg = await $.ui.mount(message('r1'))
  const bar = await $.ui.mount(band())
  expect(await labelled(msg, PIN_LABEL)).toBeTruthy()
  expect(await count(bar, JUMP)).toBe(0)
  await msg.press({ key: 'reply.pin' })
  expect(toasts).toEqual([])
  expect(rows.filter(r => r.name === PIN_ROW).map(r => (r.data as { on: boolean }).on)).toEqual([true])
  expect(await count(bar, JUMP)).toBe(1)
  expect(await labelled(msg, UNPIN_LABEL)).toBeTruthy()
  await msg.press({ key: 'reply.pin' })
  expect(rows.filter(r => r.name === PIN_ROW).map(r => (r.data as { on: boolean }).on)).toEqual([true, false])
  expect(await count(bar, JUMP)).toBe(0)
  expect(await labelled(msg, PIN_LABEL)).toBeTruthy()
  await msg.unmount()
  await bar.unmount()
})

test('a summary row, a continued block and a block that is not the first of its reply have no pin button', async ($, on) => {
  await start($, on, conversation)
  const later = await $.ui.mount({ ...message('r2'), props: { text: REPLY, isFirstOfReply: false } })
  expect(await labelled(later, PIN_LABEL)).toBeUndefined()
  await later.unmount()
  const summary = await $.ui.mount({ ...message('r3'), props: { text: REPLY, isFirstOfReply: true, isSummary: true as const } })
  expect(await labelled(summary, PIN_LABEL)).toBeUndefined()
  await summary.unmount()
})

test("the × of a pin row unpins it, the reply's icon too; ↺ brings it back pinned", async ($, on) => {
  await start($, on, conversation, [ON('r1', AT - MINUTE)])
  const msg = await $.ui.mount(message('r1'))
  const bar = await $.ui.mount(band())
  expect(await labelled(msg, UNPIN_LABEL)).toBeTruthy()
  expect(await count(bar, UNPIN_ROW_LABEL)).toBe(1)
  await bar.press({ key: `open.dismiss.p:r1:${AT - MINUTE}` })
  expect(await count(bar, JUMP)).toBe(0)
  expect(await labelled(msg, PIN_LABEL)).toBeTruthy()
  await bar.press({ key: 'open.back' })
  expect(await count(bar, JUMP)).toBe(1)
  expect(await labelled(msg, UNPIN_LABEL)).toBeTruthy()
  await msg.press({ key: 'reply.pin' })
  expect(await count(bar, JUMP)).toBe(0)
  await msg.unmount()
  await bar.unmount()
})

test('× and ↺ of a pin row are kept in the session as pin rows, so a resume, which reads only those rows, shows the pin gone after ×, back after ↺', async ($, on) => {
  const written = watchState(on)
  const rows = await start($, on, conversation, [ON('r1', AT - MINUTE)])
  const bar = await $.ui.mount(band())
  await bar.press({ key: `open.dismiss.p:r1:${AT - MINUTE}` })
  expect(rows.filter(r => r.name === PIN_ROW).map(r => r.data)).toEqual([pinOf('r1', REPLY, AT - MINUTE), { reply: 'r1', at: AT, on: false }])
  expect(pinsFrom(rows)).toEqual([])
  expect(dismissed(written)).toEqual([])
  await bar.press({ key: 'open.back' })
  expect(pinsFrom(rows).map(pin => [pin.subject, pin.at, pin.line])).toEqual([['r1', AT, pinLine(REPLY)]])
  await bar.unmount()
  const resumed = await $.ui.mount(message('r1'))
  expect(await labelled(resumed, UNPIN_LABEL)).toBeTruthy()
  await resumed.unmount()
})

test('a click on the icon of a reply whose pin row was closed pins it again as a new row', async ($, on) => {
  await start($, on, conversation, [ON('r1', AT - MINUTE)])
  const msg = await $.ui.mount(message('r1'))
  const bar = await $.ui.mount(band())
  await bar.press({ key: `open.dismiss.p:r1:${AT - MINUTE}` })
  await msg.press({ key: 'reply.pin' })
  expect(await count(bar, JUMP)).toBe(1)
  expect(await labelled(msg, UNPIN_LABEL)).toBeTruthy()
  await msg.unmount()
  await bar.unmount()
})

test('close all takes pins out with the other rows and unpins their icons, in the session too, closing only the other rows in the band; one ↺ brings them all back', async ($, on) => {
  const written = watchState(on)
  const rows = await start($, on, [...conversation, { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: [{ kind: 'claude', where: 'here', command: '/reload-plugins', purpose: 'Loads it' }] } }] }, results('h1')], [ON('r1', AT - MINUTE), ON('r2', AT - 2 * MINUTE)])
  const msg = await $.ui.mount(message('r1'))
  const bar = await $.ui.mount(band())
  expect(await count(bar, JUMP)).toBe(2)
  await bar.press({ key: 'open.closeall' })
  expect(await count(bar, JUMP)).toBe(0)
  expect(await count(bar, "jump to the command's card in the transcript")).toBe(0)
  expect(await labelled(msg, PIN_LABEL)).toBeTruthy()
  expect(pinsFrom(rows)).toEqual([])
  expect(dismissed(written)).toEqual(['h1.0'])
  await bar.press({ key: 'open.back' })
  expect(await count(bar, JUMP)).toBe(2)
  expect(await labelled(msg, UNPIN_LABEL)).toBeTruthy()
  expect(pinsFrom(rows).map(pin => pin.subject).sort()).toEqual(['r1', 'r2'])
  expect(await count(bar, "jump to the command's card in the transcript")).toBe(1)
  await msg.unmount()
  await bar.unmount()
})

test('a band update that leaves the pins as they were writes nothing the reply icons read: closing a command row or a turn start keeps pinnedIds at its version', async ($, on) => {
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  const written = watchState(on)
  await start($, on, [...conversation, { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: [{ kind: 'claude', where: 'here', command: '/reload-plugins', purpose: 'Loads it' }] } }] }, results('h1')], [ON('r1', AT - MINUTE)])
  const bar = await $.ui.mount(band())
  expect(pinWrites(written)).toEqual([['r1']])
  await bar.press({ key: 'open.dismiss.h1.0' })
  await $.turn.start({ text: 'next', turnId: 't1' })
  expect(dismissed(written)).toEqual(['h1.0'])
  expect(pinWrites(written)).toEqual([['r1']])
  await bar.press({ key: `open.dismiss.p:r1:${AT - MINUTE}` })
  expect(pinWrites(written)).toEqual([['r1'], []])
  await bar.unmount()
})

test('a press on a pin row scrolls the transcript to its reply, the row its reply icon was pressed on', async ($, on) => {
  const toasts = recordToasts(on)
  await start($, on, conversation, [ON('r1', AT - MINUTE)])
  const bar = await $.ui.mount(band())
  await bar.press({ key: `open.jump.p:r1:${AT - MINUTE}` })
  expect(toasts).toEqual(['Could not jump to the reply: no implementation for ui.scroll'])
  await bar.unmount()
})

test('after a resume the session rows bring the pins back: the band lists them with their pin time and the replies draw pinned', { options: { openItemsTime: 'clock' } }, async ($, on) => {
  await start($, on, conversation, [ON('r1', new Date(2026, 11, 8, 15, 10).getTime()), ON('r2', AT - 3 * MINUTE), OFF('r2', AT - 2 * MINUTE)])
  const bar = await $.ui.mount(band())
  expect(await count(bar, JUMP)).toBe(1)
  expect(await bar.find({ type: 'Text', text: /^\[15:10\]\s+$/ })).toBeTruthy()
  await bar.unmount()
  const one = await $.ui.mount(message('r1'))
  expect(await labelled(one, UNPIN_LABEL)).toBeTruthy()
  await one.unmount()
  const two = await $.ui.mount(message('r2'))
  expect(await labelled(two, PIN_LABEL)).toBeTruthy()
  await two.unmount()
})

test('a pinned reply draws a pin in the heading 4 colour in place of its reply icon; an unpinned one keeps its reply icon in its own colour', async ($, on) => {
  await start($, on, conversation, [ON('r1', AT - MINUTE)])
  const style = resolveStyle(DEFAULTS)
  const pinned = await $.ui.mount(message('r1'))
  expect((await pinned.find({ type: 'Text', text: new RegExp(`^${PIN_GLYPH}$`) }))?.props).toMatchObject({ bold: true, color: headingColor(style.theme, 4) })
  await pinned.unmount()
  const plain = await $.ui.mount(message('r2'))
  expect(await plain.find({ type: 'Text', text: new RegExp(`^${PIN_GLYPH}$`) })).toBeUndefined()
  expect(await plain.find({ type: 'Text', text: new RegExp(`^${style.replyIcon}$`) })).toBeTruthy()
  await plain.unmount()
})

const RELOAD = { kind: 'claude', where: 'here', command: '/reload-plugins', purpose: 'Loads it' }
const LIST = { kind: 'terminal', where: 'any terminal', command: 'ls -la\necho done', purpose: 'Lists it' }
const handed = [prompt('hand me both'), { role: 'assistant' as const, text: '', toolUses: [{ tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: [RELOAD, LIST] } }] }, results('h1')]

const toolCard = () => ({ plugin: 'prismantis', component: 'ToolUse' as const, props: { tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: [RELOAD, LIST] }, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false }, viewport: { columns: 120, rows: 40 }, surface: 'terminal' as const })

const CARD_JUMP = "jump to the command's card in the transcript"
const PINNED_JUMP = "jump to the pinned command's card in the transcript"

const RUNNERS = { handoffRunPane: true, handoffRunTab: true, handoffRunWindow: true, handoffRunBackground: true, handoffRunCommand: 'wezterm-dropdown spawn --cwd {cwd} --', handoffRunName: 'drop' }

const LIST_ITEM: CommandItem = { kind: 'command', id: 'h1.1', shell: 'terminal', command: LIST.command, target: 'h1', copyKey: 'hh1.copy1', allKey: 'hh1.all', runKey: 'hh1.run1' }

test('a command pin is a row of its own shape, keyed by the command, jumping to its card; it reads the first line and unpins with a row of its own', () => {
  const on = commandPinOf(LIST_ITEM, 3)
  expect(on).toEqual({ command: 'h1.1', card: 'h1', shell: 'terminal', at: 3, on: true, line: 'ls -la …' })
  const pins = pinsFrom([pinRow(on), ON('r1', 1)])
  expect(pins.map(pin => (pin.what === 'command' ? [pin.id, pin.subject, pin.target, pin.shell] : [pin.id, pin.subject, pin.what]))).toEqual([['p:h1.1:3', 'h1.1', 'h1', 'terminal'], ['p:r1:1', 'r1', 'reply']])
  expect(pinnedSubjects(pins)).toEqual(['h1.1', 'r1'])
  expect(pinOffOf(pins[0]!, 4)).toEqual(commandPinOff('h1.1', 4))
  expect(pinOffOf(pins[1]!, 4)).toEqual(pinOff('r1', 4))
  expect(pinsFrom([pinRow(on), pinRow(commandPinOff('h1.1', 4))])).toEqual([])
  expect(pinnedAgain([pinRow(on)], ['p:h1.1:3'], 9)).toEqual([{ ...on, at: 9 }])
  expect(() => pinsFrom([pinRow({ ...on, shell: 'bash' })])).toThrow('prismantis: a prismantis.pin row of this session holds')
  expect(() => pinsFrom([pinRow({ command: 'h1.1', at: 4, on: false, card: 'h1' })])).toThrow('prismantis: a prismantis.pin row of this session holds')
})

const commandPin = (shell: 'claude' | 'terminal'): ItemsView =>
  ({ ...bandView(), items: [{ kind: 'pin', id: 'p:h1.0', at: AT - 5 * MINUTE, line: '/reload-plugins', subject: 'h1.0', target: 'h1', what: 'command', shell, failed: null }], times: { 'p:h1.0': AT - 5 * MINUTE } }) as unknown as ItemsView

test("a pinned command row keeps its own ❯ or $ in its kind colour and ends with a pin in the heading 4 colour; it jumps to its card and closes as the command and its pin together", () => {
  const style = resolveStyle(DEFAULTS)
  expect(rowsOf(commandPin('claude'))[0]).toMatchObject({ noun: 'pinned card', ids: ['p:h1.0', 'h1.0'], pin: 'p:h1.0', target: 'h1', glyph: '❯', ink: kindInk(style, 'claude'), pieces: [{ text: '/reload-plugins' }, { text: ' ' }, { text: PIN_GLYPH, bold: true, color: pinInk(style) }] })
  expect(rowsOf(commandPin('terminal'))[0]).toMatchObject({ glyph: '$', ink: kindInk(style, 'terminal') })
})

const RUN_ENV = { SHELL: '/usr/bin/zsh', TMPDIR: '/tmp/t/', PATH: '/t/bin', WEZTERM_PANE: '5' }

const PANES = JSON.stringify([
  { pane_id: 4, tab_id: 1, left_col: 0, top_row: 0, size: { cols: 60, rows: 40 } },
  { pane_id: 5, tab_id: 1, left_col: 61, top_row: 0, size: { cols: 60, rows: 40 } },
])

const runWorld = (on: On) => {
  const files: Record<string, string> = {}
  on('session.id', () => ({ value: 'sess-1' }))
  on('session.cwd', () => ({ value: '/work' }))
  on('fs.exists', (_, e) => ({ value: e.path in files || e.path === '/t/bin/setsid' || e.path === '/t/bin/xdg-terminal-exec' }))
  on('fs.write', (_, e) => {
    files[e.path] = e.text
    return { value: undefined }
  })
  on('fs.read', (_, e) => (e.path in files ? { value: files[e.path]! } : { deny: `no such file ${e.path}` }))
  on('fs.remove', (_, e) => {
    delete files[e.path]
    return { value: undefined }
  })
  on('process.run', (_, e) => (e.argv.includes('list') ? runResult(0, '', PANES) : runResult(0, '', '7\n')))
  on('process.spawn', async function* () {
    return { value: { code: 0, signal: null } }
  })
}

for (const [runner, key] of [['claude', 'hh1.run0'], ['pane', 'hh1.run1.pane'], ['tab', 'hh1.run1.tab'], ['window', 'hh1.run1.window'], ['background', 'hh1.run1.background'], ['custom', 'hh1.run1.custom']] as const) {
  test(`the ${runner} run button takes its command out of the band once the run has started, whatever the run does next, and keeps that in a ran row`, { options: RUNNERS }, async ($, on) => {
    recordToasts(on)
    runWorld(on)
    const rows = await start($, on, handed, [], RUN_ENV)
    const card = await $.ui.mount(toolCard())
    const bar = await $.ui.mount(band())
    expect(await count(bar, CARD_JUMP)).toBe(2)
    await card.press({ key })
    expect(ranFrom(rows)).toEqual([runner === 'claude' ? 'h1.0' : 'h1.1'])
    expect(await count(bar, CARD_JUMP)).toBe(1)
    await card.unmount()
    await bar.unmount()
  })
}

test('a resume reads the ran rows: a command run from its card stays out of the band, the other stays in', async ($, on) => {
  await start($, on, handed, [{ role: 'user', text: '', toolUses: [], name: RAN_ROW, data: { item: 'h1.1', at: AT - MINUTE } }])
  const bar = await $.ui.mount(band())
  expect(await count(bar, CARD_JUMP)).toBe(1)
  expect(await bar.find({ type: 'Text', text: /^\/reload-plugins$/ })).toBeTruthy()
  await bar.unmount()
})

test("the card's pin pins a command: one pinned row in place of its plain row, kept while it runs; the pin again unpins it, and a run command then leaves the band", { options: RUNNERS }, async ($, on) => {
  recordToasts(on)
  runWorld(on)
  const rows = await start($, on, handed, [], RUN_ENV)
  const card = await $.ui.mount(toolCard())
  const bar = await $.ui.mount(band())
  expect(await labelled(card, COMMAND_PIN_LABEL)).toBeTruthy()
  await card.press({ key: 'hh1.pin1' })
  expect(rows.filter(r => r.name === PIN_ROW).map(r => r.data)).toEqual([commandPinOf(LIST_ITEM, AT)])
  expect(await count(bar, PINNED_JUMP)).toBe(1)
  expect(await count(bar, CARD_JUMP)).toBe(1)
  expect(await labelled(card, COMMAND_UNPIN_LABEL)).toBeTruthy()
  await card.press({ key: 'hh1.run1.background' })
  expect(await count(bar, PINNED_JUMP)).toBe(1)
  await card.press({ key: 'hh1.pin1' })
  expect(await count(bar, PINNED_JUMP)).toBe(0)
  expect(await count(bar, CARD_JUMP)).toBe(1)
  await card.press({ key: 'hh1.pin0' })
  await card.press({ key: 'hh1.pin0' })
  expect(await count(bar, CARD_JUMP)).toBe(1)
  expect(await labelled(card, COMMAND_PIN_LABEL)).toBeTruthy()
  await card.unmount()
  await bar.unmount()
})

test("× on a pinned command's row unpins it and takes it out of the band, its card too; ↺ brings it back pinned", async ($, on) => {
  const rows = await start($, on, handed, [pinRow(commandPinOf(LIST_ITEM, AT - MINUTE))])
  const card = await $.ui.mount(toolCard())
  const bar = await $.ui.mount(band())
  expect(await count(bar, UNPIN_COMMAND_ROW_LABEL)).toBe(1)
  await bar.press({ key: `open.dismiss.p:h1.1:${AT - MINUTE}` })
  expect(await count(bar, PINNED_JUMP)).toBe(0)
  expect(await count(bar, CARD_JUMP)).toBe(1)
  expect(await labelled(card, COMMAND_PIN_LABEL)).toBeTruthy()
  expect(pinsFrom(rows)).toEqual([])
  await bar.press({ key: 'open.back' })
  expect(await count(bar, PINNED_JUMP)).toBe(1)
  expect(await count(bar, CARD_JUMP)).toBe(1)
  expect(await labelled(card, COMMAND_UNPIN_LABEL)).toBeTruthy()
  await card.unmount()
  await bar.unmount()
})

test('after a resume the pin rows bring a pinned command back, pinned in the band and on its card', async ($, on) => {
  await start($, on, handed, [pinRow(commandPinOf(LIST_ITEM, AT - MINUTE))])
  const bar = await $.ui.mount(band())
  expect(await count(bar, PINNED_JUMP)).toBe(1)
  expect(await count(bar, CARD_JUMP)).toBe(1)
  await bar.unmount()
  const card = await $.ui.mount(toolCard())
  expect(await labelled(card, COMMAND_UNPIN_LABEL)).toBeTruthy()
  expect((await card.findAll({ type: 'Text', text: new RegExp(`^ ${PIN_GLYPH} $`) })).map(t => [t.props.bold, t.props.color])).toEqual([[undefined, undefined], [true, headingColor(resolveStyle(DEFAULTS).theme, 4)]])
  await card.unmount()
})

test('the pin of a command card is a dim pin button after its copy icon, one per command, none on a card with no command; the cards trial decisions stay decided', async ($, on) => {
  await start($, on, handed)
  const card = await $.ui.mount(toolCard())
  const pins = (await card.findAll({ type: 'Button' })).filter(b => b.props.label === COMMAND_PIN_LABEL)
  expect(pins.map(b => b.text)).toEqual([` ${PIN_GLYPH} `, ` ${PIN_GLYPH} `])
  expect((await card.find({ type: 'Text', text: new RegExp(`^ ${PIN_GLYPH} $`) }))?.props).toMatchObject({ dimColor: true })
  await card.unmount()
  expect(DECIDED.filter(d => d.feature === 'cmdpin').map(d => [d.variable, d.pick, d.decided])).toEqual([['cardPin', 'button', '2026-12-09'], ['bandPin', 'tail', '2026-12-09']])
  expect(() => checkedSpec({ name: 'cmdpin', title: 'Command pins', variables: [{ name: 'cardPin', what: 'the control', options: [{ short: 'prompt', say: 'the prompt glyph' }] }], checks: [] })).toThrow('The cmdpin trial offers cardPin, decided on 2026-12-09 (button)')
})

const ECHO = (word: string, shell: string, opens = false) => ({ kind: 'terminal', where: shell, ...(opens ? { opens: { name: shell, is: 'terminal' } } : {}), command: `echo ${word}`, purpose: 'Prints it' })
const FIRST = [ECHO('one', 'Shell #1', true), ECHO('two', 'Shell #1')]
const SECOND = [ECHO('three', 'Shell #2', true), ECHO('four', 'Shell #2')]
const twoCards: SessionMessage[] = [
  prompt('hand me two cards'),
  { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: FIRST } }] },
  results('h1'),
  { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h2', tool: HANDOFF_TOOL, input: { entries: SECOND } }] },
  results('h2'),
]
const stampRow = (key: string, at: number): SessionMessage => ({ role: 'user', text: '', toolUses: [], name: ITEM_AT_ROW, data: { key, at } })
const cardOf = (id: string, entries: unknown[]) => ({ ...toolCard(), props: { ...toolCard().props, tool_use_id: id, input: { entries } } })
const bandOrder = async (bar: { findAll: (q: { type: 'Button' }) => Promise<{ text?: string; props: Record<string, unknown> }[]> }) =>
  (await bar.findAll({ type: 'Button' })).filter(b => b.props.label === CARD_JUMP || b.props.label === PINNED_JUMP).map(b => /echo (\w+)/.exec(b.text ?? '')?.[1])

test('a pinned command keeps the band place and time of the card that handed it, not the time of the pin: pinning a later and an earlier command, unpinning and pinning again leave the order as it was', async ($, on) => {
  await start($, on, twoCards, [stampRow('h1', AT - 20 * MINUTE), stampRow('h2', AT - 10 * MINUTE)])
  const first = await $.ui.mount(cardOf('h1', FIRST))
  const second = await $.ui.mount(cardOf('h2', SECOND))
  const bar = await $.ui.mount(band())
  const order = ['three', 'four', 'one', 'two']
  expect(await bandOrder(bar)).toEqual(order)
  await second.press({ key: 'hh2.pin1' })
  expect(await bandOrder(bar)).toEqual(order)
  await first.press({ key: 'hh1.pin0' })
  expect(await bandOrder(bar)).toEqual(order)
  expect(await count(bar, PINNED_JUMP)).toBe(2)
  await first.press({ key: 'hh1.pin0' })
  await first.press({ key: 'hh1.pin0' })
  expect(await bandOrder(bar)).toEqual(order)
  expect(await count(bar, PINNED_JUMP)).toBe(2)
  await first.unmount()
  await second.unmount()
  await bar.unmount()
})

test('commands with pins put each pinned command in the place of its command, run or not, with the time of its card, and the reply pins after them at their pin time', () => {
  const items = waitingCommands(allWaiting(twoCards, HANDOFF_TOOL), NO_MARKS, [])
  const pins = pinsFrom([ON('r1', 1), pinRow(commandPinOf(items[1]!, 9))])
  expect(commandsWithPins(items, pins, NO_MARKS, ['h1.1', 'h2.0'], {}).map(item => item.id)).toEqual(['h1.0', 'p:h1.1:9', 'h2.1', 'p:r1:1'])
  expect(timesOfItems(commandsWithPins(items, pins, NO_MARKS, [], {}), { h1: 5, h2: 7 })).toEqual({ 'h1.0': 5, 'p:h1.1:9': 5, 'h2.0': 7, 'h2.1': 7, 'p:r1:1': 1 })
})

for (const [runner, key] of [['pane', 'hh1.run1.pane'], ['background', 'hh1.run1.background']] as const) {
  test(`a ${runner} run that never starts, here for want of a SHELL, leaves its row in the band and writes no ran row`, { options: RUNNERS }, async ($, on) => {
    const toasts = recordToasts(on)
    runWorld(on)
    const rows = await start($, on, handed, [], { ...RUN_ENV, SHELL: '' })
    const card = await $.ui.mount(toolCard())
    const bar = await $.ui.mount(band())
    await card.press({ key })
    expect(toasts.some(t => t.startsWith('Could not run it'))).toBe(true)
    expect(ranFrom(rows)).toEqual([])
    expect(await count(bar, CARD_JUMP)).toBe(2)
    await card.unmount()
    await bar.unmount()
  })
}
