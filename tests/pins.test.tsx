import type { On, SessionMessage } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { ITEM_KINDS, kindInk } from '../hooks/cards'
import type { ItemsView } from '../hooks/open-band'
import { UNPIN_ROW_LABEL, leadSegments, rowsOf } from '../hooks/open-band'
import { NO_MARKS, NOTHING_DONE, waitingCommands } from '../hooks/open-items'
import { PIN_GLYPH, PIN_LABEL, PIN_ROW, UNPIN_LABEL, isPinOpen, pinInk, pinLine, pinOf, pinOff, pinnedAgain, pinnedReplies, pinsFrom } from '../hooks/pins'
import { headingColor } from '../hooks/render'
import { resolveStyle } from '../hooks/theme'
import { DECIDED, checkedSpec } from '../hooks/trials'
import type { OpenItem, PinItem } from '../types'
import { labelled } from './buttons'
import { recordToasts } from './clipboard-env'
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
  expect(pinsFrom([ON('r1', 1), OFF('r1', 2), ON('r1', 3)]).map(p => [p.id, p.target, p.at])).toEqual([['p:r1:3', 'r1', 3]])
  expect(() => pinsFrom([pinRow({ reply: 'r1', at: 1, on: true })])).toThrow('prismantis: a prismantis.pin row of this session holds {"reply":"r1","at":1,"on":true}')
})

test('a pin is open while the last pin row of its reply pins it, whatever the band closed; ↺ pins again, at a new time, only the ids that were pin rows', () => {
  const pins = pinsFrom([ON('r2', 2), ON('r1', 1)])
  expect(isPinOpen(pins, 'r1')).toBe(true)
  expect(isPinOpen(pinsFrom([ON('r1', 1), OFF('r1', 2)]), 'r1')).toBe(false)
  expect(isPinOpen(pins, 'r3')).toBe(false)
  expect(pinnedReplies(pins)).toEqual(['r1', 'r2'])
  expect(pinOff('r1', 5)).toEqual({ reply: 'r1', at: 5, on: false })
  expect(pinnedAgain([ON('r1', 1), OFF('r1', 2), ON('r2', 3)], ['p:r1:1', 'c.0'], 9)).toEqual([{ ...pinOf('r1', REPLY, 9) }])
  expect(() => pinsFrom([pinRow({ reply: 'r1', at: 1, on: false, line: 'x' })])).toThrow('prismantis: a prismantis.pin row of this session holds')
})

const AT = new Date(2026, 11, 8, 16, 0).getTime()
const MINUTE = 60_000

const pinItem = (id: string, minutes: number): PinItem => ({ kind: 'pin', id: `p:${id}`, at: AT - minutes * MINUTE, line: pinLine(REPLY), target: id })

const bandItems = (): OpenItem[] => [
  ...waitingCommands([{ id: 'c', input: { entries: [{ command: '/prismantis demo', kind: 'claude', where: 'here', purpose: 'Draws every feature' }, { command: 'tsc -p .', kind: 'terminal', where: 'any terminal', purpose: 'Type-checks' }] } }], NO_MARKS, NOTHING_DONE),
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

const start = async ($: Engine, on: On, messages: SessionMessage[], kept: SessionMessage[] = []) => {
  const rows = [...kept]
  mock.clock(on, { now: AT })
  on('session.messages', (_, e) => ({ value: (e as { name?: string }).name === undefined ? messages : rows.filter(row => row.name === (e as { name?: string }).name) }))
  on('session.append', (_, e, next) => {
    rows.push({ role: 'user', text: '', toolUses: [], name: e.message.name, data: e.message.data })
    return next(e)
  })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__prismantis__${e.name}` } }))
  mock.env(on, {})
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
  expect(pinsFrom(rows).map(pin => [pin.target, pin.at, pin.line])).toEqual([['r1', AT, pinLine(REPLY)]])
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
  expect(pinsFrom(rows).map(pin => pin.target).sort()).toEqual(['r1', 'r2'])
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
