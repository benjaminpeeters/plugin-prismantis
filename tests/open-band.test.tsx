import type { On, SessionMessage } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import type { ItemsView } from '../hooks/open-band'
import { CLOSE_ALL_TEXT, DISMISS_CELLS, HEAD_ONLY_ROWS, ROW_INDENT, closeAllTitle, backLabel, bandLines, drawOpenBand, elapsedText, foldLimit, foldRow, foldRows, foldSegments, leadSegments, REMIND_LABEL, reminderPrompt, rowFace, rowsOf, withoutLead, timeLabel } from '../hooks/open-band'
import { ITEM_KINDS, kindInk, kindInks } from '../hooks/cards'
import { BAND_RUN_ROWS, liveChrome, liveRunLines } from '../hooks/runs'
import { ANSWER_TOOL, ITEM_AT_ROW, RECEIVED_ROW, NO_MARKS, NO_QUESTION_WAITING, RESOLVE_TOOL, readOrigin, questionNote, undeclaredOriginNotice, questionsIn, stampsFrom, timesOfItems, waitingCommands } from '../hooks/open-items'
import { STEPS_TOOL } from '../hooks/steps'
import { headingColor, tap, width } from '../hooks/render'
import type { OpenItem } from '../types'
import type { OpenItemsTime } from '../hooks/theme'
import { resolveStyle } from '../hooks/theme'
import type { TrialSpec } from '../hooks/trials'
import { DECIDED, TRIAL_STATE, bandRun, checkSummary, checkedSpec, noteInRun, startRun } from '../hooks/trials'
import { DEFAULTS } from './manifest-defaults'
import { labelled } from './buttons'
import { recordCopies, recordToasts } from './clipboard-env'

const card = (command: string, kind: 'claude' | 'terminal') => ({ entries: [{ kind, where: kind === 'claude' ? 'here' : 'any terminal', command, purpose: 'A step of the work' }] })
const prompt = (text: string): SessionMessage => ({ role: 'user', text, toolUses: [] })
const results = (id: string, isError = false): SessionMessage => ({ role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: id, text: 'ok', isError }] })
const call = (id: string, tool: string, input: Record<string, unknown>): SessionMessage => ({ role: 'assistant', text: '', toolUses: [{ tool_use_id: id, tool, input }] })
const handoff = (id: string, command: string, kind: 'claude' | 'terminal' = 'claude') => call(id, HANDOFF_TOOL, card(command, kind))

const set33 = { title: 'Test #33: open-items band', label: '33.', steps: [{ kind: 'claude', text: '/prismantis try answers', where: 'here' }, { kind: 'tell', text: 'Did the jump land?', where: 'here' }] }

const conversation = [
  prompt('now the band'),
  handoff('h1', '/reload-plugins'),
  results('h1'),
  handoff('h2', 'claude plugin test .', 'terminal'),
  results('h2'),
  call('a1', ANSWER_TOOL, { question: 'what is accent?', summary: "the theme's orange accent colour" }),
  results('a1'),
  call('s33', STEPS_TOOL, set33),
  results('s33'),
]

test('the band looks decided in the answers and openband trials stay in the decided list, so none can be asked again', () => {
  expect(DECIDED.filter(d => d.feature === 'answers').map(d => [d.variable, d.pick])).toEqual([['row', 'lead'], ['stack', 'separate'], ['jump', 'arrow'], ['kindColumn', 'none'], ['summary', 'both'], ['kindColors', 'bright'], ['timeLook', 'brackets'], ['rowJump', 'tint'], ['hoverInk', 'swap'], ['foldRow', 'chip']])
  expect(DECIDED.filter(d => d.feature === 'openband').map(d => [d.variable, d.pick, d.decided])).toEqual([['chipPlace', 'bottom', '2026-12-05'], ['timeShow', 'right', '2026-12-05']])
  expect(DECIDED.filter(d => d.feature === 'closeall').map(d => [d.variable, d.pick, d.decided])).toEqual([['closePlace', 'corner', '2026-12-07'], ['closeLabel', 'chip words', '2026-12-07']])
  expect(DECIDED.filter(d => d.feature === 'timealign').map(d => [d.variable, d.pick, d.decided])).toEqual([['timeAlign', 'drop last', '2026-12-08']])
  const again = { name: 'answers', title: 'Open items band', variables: [{ name: 'foldRow', what: 'the fold row', options: [{ short: 'chip', say: 'a chip' }] }], checks: [] }
  expect(() => checkedSpec(again)).toThrow('The answers trial offers foldRow, decided on 2026-12-04 (chip)')
})

const text = (pieces: readonly { text: string }[]) => pieces.map(p => p.text).join('')

const AT = new Date(2026, 11, 4, 16, 0).getTime()

const hhmm = (at: number) => {
  const d = new Date(at)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const MINUTE = 60_000

const WAITING = {
  id: 'c',
  tool: 'handoff' as const,
  input: {
      entries: [
        { command: '/prismantis demo', kind: 'claude', where: 'here', purpose: 'Draws every feature' },
        { command: 'claude plugin test .', kind: 'terminal', where: 'Shell #1', opens: { name: 'Shell #1', is: 'terminal' }, purpose: 'Runs the plugin tests' },
        { command: '/reload-plugins', kind: 'claude', where: 'here', purpose: 'Loads the plugin you changed' },
        { command: 'npm --prefix scripts run snapshot', kind: 'terminal', where: 'Shell #1', purpose: 'Draws the snapshots' },
        { command: 'tsc -p .', kind: 'terminal', where: 'Shell #1', purpose: 'Type-checks' },
        { command: 'claude plugin validate .', kind: 'terminal', where: 'Shell #1', purpose: 'Checks the manifest' },
      ],
  },
}

const TESTS: readonly [string, string, number][] = [['t29', 'Test #29 · hand-off cards', 210], ['t30', 'Test #30 · steps tool', 150], ['t31', 'Test #31 · /memory', 95], ['t32', 'Test #32 · step problem lead', 60], ['t33', 'Test #33 · open-items band', 30]]

const items = (): OpenItem[] => [
  { kind: 'answer', id: 'accent', question: 'what is "accent"?', summary: "the theme's accent colour, the orange", target: 'r1' },
  { kind: 'answer', id: 'output', question: 'what are the "Ten seconds" lines?', summary: "the sample commands' purpose lines", target: 'r1' },
  { kind: 'unanswered', id: 'q:why?', question: 'why?' },
  ...TESTS.map(([id, name]): OpenItem => ({ kind: 'test', id, name, label: undefined, title: undefined, target: 's1' })),
  ...waitingCommands([WAITING], NO_MARKS, []).map(item => ({ ...item, failed: null })),
]

const times = (): Record<string, number> => ({
  accent: AT,
  output: AT,
  ...Object.fromEntries(TESTS.map(([id, , ago]) => [id, AT - ago * MINUTE])),
  ...Object.fromEntries([2, 5, 14, 38, 65, 120].map((ago, i) => [`c.${i}`, AT - ago * MINUTE])),
})

const view = (list = items(), open: Partial<ItemsView['open']> = {}, time: OpenItemsTime = 'clock'): ItemsView =>
  ({ style: { ...resolveStyle(DEFAULTS), openItemsTime: time }, items: list, times: times(), clock: hhmm, now: AT + 5 * MINUTE, open: { closed: [], undo: [], more: false, ...open }, formRows: 0, focus: null, rows: 40 }) as unknown as ItemsView

test('all rows form one list, newest first by their time whatever their kind; an item with no recorded time comes last; an answer reads question → answer', () => {
  const rows = rowsOf(view())
  expect(rows.map(r => [r.noun, r.glyph, r.time === undefined ? 'none' : hhmm(r.time), text(r.pieces)])).toEqual([
    ['answer', '?', '16:00', 'what is "accent"? → the theme\'s accent colour, the orange'],
    ['answer', '?', '16:00', 'what are the "Ten seconds" lines? → the sample commands\' purpose lines'],
    ['card', '❯', '15:58', '/prismantis demo'],
    ['card', '$', '15:55', 'claude plugin test .'],
    ['card', '❯', '15:46', '/reload-plugins'],
    ['set', '#', '15:30', 'Test #33 · open-items band'],
    ['card', '$', '15:22', 'npm --prefix scripts run snapshot'],
    ['set', '#', '15:00', 'Test #32 · step problem lead'],
    ['card', '$', '14:55', 'tsc -p .'],
    ['set', '#', '14:25', 'Test #31 · /memory'],
    ['card', '$', '14:00', 'claude plugin validate .'],
    ['set', '#', '13:30', 'Test #30 · steps tool'],
    ['set', '#', '12:30', 'Test #29 · hand-off cards'],
    ['question', '!', 'none', 'unanswered: why?'],
  ])
})

test('the fold row is a chip with the count, + while folded and − while open, with no ×, icon or [time]', () => {
  const say = (more: boolean) => foldSegments(view([], { more }), { noun: 'fold', key: 'fold', count: 7 })
  expect(say(false)).toEqual([{ text: '[ +7 older ]', bold: true }])
  expect(say(true)).toEqual([{ text: '[ −7 older ]', bold: true }])
  expect(foldRow(rowsOf(view()).slice(4))).toEqual({ noun: 'fold', key: 'fold', count: rowsOf(view()).length - 4 })
})

test('the band folds to fit the rows Claude Code gives it, so its own ↓ N more line never shows; with a trial form open it folds at 10', () => {
  expect(foldLimit(40, 0)).toBe(10)
  expect(foldLimit(8, 0)).toBe(7)
  expect(foldLimit(8, HEAD_ONLY_ROWS)).toBe(5)
  expect(foldLimit(8, 'unknown')).toBe(10)
  expect(foldLimit(1, HEAD_ONLY_ROWS)).toBe(1)
  const rows = rowsOf(view())
  const fold = foldRows(rows, false, foldLimit(8, 0))
  expect(fold.drawn.length + (fold.hidden.length ? 1 : 0)).toBeLessThanOrEqual(8)
})

test("commands are ordinary rows sorted with the rest; the → of an answer takes the answer's kind colour", () => {
  expect(rowsOf(view(items(), { closed: ['c.0', 'q:why?'] })).map(r => r.key)).toEqual(['accent', 'output', 'c.1', 'c.2', 't33', 'c.3', 't32', 'c.4', 't31', 'c.5', 't30', 't29'])
  expect(rowsOf(view())[0]!.pieces[1]).toEqual({ text: ' → ', color: kindInk(resolveStyle(DEFAULTS), 'answer') })
})

test("each kind's glyph takes its card's colour: Claude Code inputs the Claude orange, terminal commands heading 1, test sets heading 2, answers emphasis, unanswered questions the removed red", () => {
  const style = resolveStyle(DEFAULTS)
  const t = style.theme
  expect(kindInks(style)).toEqual({ hex: { answer: t.emphasis, unanswered: t.diffRemoved, test: headingColor(t, 2), terminal: headingColor(t, 1) }, brand: 'claude' })
  const kindOf: Record<string, (typeof ITEM_KINDS)[number]> = { '?': 'answer', '!': 'unanswered', '#': 'test', '❯': 'claude', $: 'terminal' }
  for (const row of rowsOf(view())) expect(leadSegments(row)[0]!.color).toBe(kindInk(style, kindOf[row.glyph]!))
})

test('mono draws every kind with no colour, and a light preset takes its own theme colours, not dark-theme ones', () => {
  const mono = resolveStyle({ ...DEFAULTS, theme: 'mono' })
  for (const kind of ITEM_KINDS) expect(kindInk(mono, kind)).toBeUndefined()
  for (const row of rowsOf({ ...view(), style: mono } satisfies ItemsView)) expect(leadSegments(row).every(seg => seg.color === undefined)).toBe(true)
  const light = resolveStyle({ ...DEFAULTS, theme: 'github-light' })
  expect(kindInk(light, 'claude')).toBe('claude')
  expect(kindInk(light, 'terminal')).toBe(headingColor(light.theme, 1))
})

test('the looks decided in the kindink trial stay in the decided list', () => {
  expect(DECIDED.filter(d => d.feature === 'kindink').map(d => [d.variable, d.pick, d.decided])).toEqual([['kindMap', 'cards', '2026-12-08'], ['question', 'emph', '2026-12-08'], ['testInk', 'h2', '2026-12-08'], ['itemRows', 'stack', '2026-12-08'], ['setRows', 'only', '2026-12-08'], ['claudeInk', 'claude', '2026-12-08'], ['shellInk', 'h1', '2026-12-08'], ['askedMark', '! red', '2026-12-08'], ['askedTap', 'remind+reask', '2026-12-08'], ['runClose', 'cross', '2026-12-08'], ['frameInk', 'full', '2026-12-08'], ['stepFrame', 'step', '2026-12-08']])
})

test('a run in the band never takes more than 10 rows, head, status and frame included, whatever its output', () => {
  const style = resolveStyle(DEFAULTS)
  const mono = resolveStyle({ ...DEFAULTS, theme: 'mono' })
  const run = (lines: number) => ({ id: 'r', command: 'ls', startedAt: 0, runner: 'background' as const, view: 'band' as const, output: Array.from({ length: lines }, () => ({ stream: 'stdout' as const, text: 'x' })), lineCount: lines, state: 'running' as const })
  for (const s of [style, mono]) {
    expect(liveChrome(s) + liveRunLines(s, run(400))).toBe(BAND_RUN_ROWS)
    expect(liveRunLines(s, run(0))).toBe(1)
  }
  expect(liveRunLines(style, run(2))).toBe(2)
})

test('the Claude orange is the engine colour claude, and none in mono', () => {
  const brand = (theme: string) => kindInk(resolveStyle({ ...DEFAULTS, theme }), 'claude')
  expect(brand('catppuccin-mocha')).toBe('claude')
  expect(brand('mono')).toBeUndefined()
})

test('a click on an unanswered row puts a reminder and the question again with ?? at the head of the prompt, as a paragraph of its own so it is tracked again', () => {
  expect(reminderPrompt('why does it fold?')).toBe('Reminder: you have not answered this yet:\n\nwhy does it fold??\n\n')
  expect(questionsIn(reminderPrompt('why does it fold?') + 'and the draft')).toEqual(['why does it fold?'])
  expect(withoutLead(reminderPrompt('why?') + 'draft')).toBe('draft')
})

test('past the rows that fit (10 at most), every older item of any kind folds under one row; open, all show above it; never more than 200 rows', () => {
  const rows = rowsOf(view(Array.from({ length: 250 }, (_, n): OpenItem => ({ kind: 'unanswered', id: `q${n}`, question: `q${n}?` }))))
  expect(foldRows(rows.slice(0, 10), false)).toMatchObject({ hidden: [], beyond: 0 })
  expect(foldRows(rows.slice(0, 11), false).hidden).toHaveLength(1)
  expect(foldRows(rows.slice(0, 20), false).hidden).toHaveLength(10)
  expect(foldRows(rows.slice(0, 20), true).drawn).toHaveLength(20)
  expect(foldRows(rows.slice(0, 20), true).hidden).toHaveLength(10)
  expect(foldRows(rows, true)).toMatchObject({ beyond: 50 })
  expect(foldRows(rows, true).drawn).toHaveLength(200)
})

const band = (fullscreen = true, working = false) => ({
  plugin: 'prismantis',
  component: 'AbovePrompt' as const,
  props: { hasSurvey: false, isCollapsed: false, isWorking: working, maxRows: 40, bodyColumns: 110, scroll: { offset: 0, bodyRows: 40 }, view: {} },
  viewport: { columns: 115, rows: 50, isFullscreen: fullscreen },
  surface: 'terminal' as const,
})

const stampRow = (key: string, at: number): SessionMessage => ({ role: 'user', text: '', toolUses: [], name: ITEM_AT_ROW, data: { key, at } })

const start = async ($: Engine, on: On, messages: SessionMessage[], kept: SessionMessage[] = []) => {
  const rows = [...kept]
  mock.clock(on, { now: new Date(2026, 11, 4, 16, 40).getTime() })
  on('session.messages', (_, e) => ({ value: (e as { name?: string }).name === undefined ? messages : rows.filter(row => row.name === (e as { name?: string }).name) }))
  on('session.append', (_, e, next) => {
    rows.push({ role: 'user', text: '', toolUses: [], name: e.message.name, data: e.message.data })
    return next(e)
  })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__prismantis__${e.name}` } }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.step', async function* (_, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn' as const, usage: null }
  })
  on('turn.complete', async (_, e) => ({ text: e.answer }))
  mock.env(on, {})
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  return rows
}

const buttons = async (ui: { findAll: (q: { type: 'Button' }) => Promise<{ props: Record<string, unknown> }[]> }, label: string) =>
  (await ui.findAll({ type: 'Button' })).filter(b => b.props.label === label).length

test("without a trial the band lists the real open items: the answer, the open test and each waiting hand-off command, each with a jump; a test set's command steps get no row of their own", async ($, on) => {
  const toasts = recordToasts(on)
  await start($, on, conversation)
  const ui = await $.ui.mount(band())
  expect(await buttons(ui, 'jump to the answer in the transcript')).toBe(1)
  expect(await buttons(ui, "jump to the test's first card in the transcript")).toBe(1)
  expect(await buttons(ui, "jump to the command's card in the transcript")).toBe(2)
  expect(await labelled(ui, 'choose the current row option as your pick (x)')).toBeUndefined()
  await ui.press({ key: 'open.jump.a1' })
  expect(toasts).toContain('Could not jump to the answer: no implementation for ui.scroll')
  expect(await buttons(ui, 'jump to the answer in the transcript')).toBe(1)
  await ui.press({ key: 'open.dismiss.a1' })
  expect(await buttons(ui, 'jump to the answer in the transcript')).toBe(0)
  expect(await labelled(ui, 'bring the dismissed and retired items back')).toBeUndefined()
  await ui.unmount()
})

test('outside fullscreen a jump says fullscreen only', async ($, on) => {
  const toasts = recordToasts(on)
  await start($, on, conversation)
  const ui = await $.ui.mount(band(false))
  await ui.press({ key: 'open.jump.s33' })
  expect(toasts.some(t => t.includes('fullscreen only'))).toBe(true)
  await ui.unmount()
})

test('a test set leaves the band once a tell answer with its label arrives; a command once run, copied or dismissed', { options: { copyButtons: true } }, async ($, on) => {
  const copies = recordCopies(on)
  const messages = [...conversation]
  await start($, on, messages)
  messages.push(prompt('33.2: yes, it landed'))
  await $.turn.start({ text: '33.2: yes, it landed', turnId: 't33' })
  const after = await $.ui.mount(band())
  expect(await buttons(after, "jump to the test's first card in the transcript")).toBe(0)
  await after.unmount()
  const row = await $.ui.mount({ plugin: 'prismantis', surface: 'terminal' as const, viewport: { columns: 100, rows: 40 }, component: 'ToolUse' as const, props: { tool_use_id: 'h2', tool: HANDOFF_TOOL, input: card('claude plugin test .', 'terminal'), output: 'ok', isRunning: false, isErrored: false, isInterrupted: false } })
  await row.press({ key: 'hh2.copy0' })
  expect(copies).toEqual(['claude plugin test .'])
  await row.unmount()
  const each = await $.ui.mount(band())
  expect(await buttons(each, "jump to the command's card in the transcript")).toBe(1)
  await each.press({ key: 'open.dismiss.h1.0' })
  expect(await buttons(each, "jump to the command's card in the transcript")).toBe(0)
  await each.unmount()
})

const step = async ($: Engine, turnId: string, index: number) => {
  const stream = $.turn.step({ turnId, index, model: 'claude', messageCount: 1 })
  for await (const _ of stream) void _
}

test('the band never waits for session.append, which sec-default withholds from an installed plugin: it reads the session again at each turn start, model request, card or answer call, prompt and turn end', async ($, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }))
  const messages = [...conversation]
  await start($, on, messages)
  const ui = await $.ui.mount(band())
  const commands = () => buttons(ui, "jump to the command's card in the transcript")
  const tests = () => buttons(ui, "jump to the test's first card in the transcript")
  const answers = () => buttons(ui, 'jump to the answer in the transcript')
  expect([await commands(), await tests(), await answers()]).toEqual([2, 1, 1])
  messages.push(handoff('h7', '/prismantis demo'), results('h7'))
  await $.session.append({ message: { type: 'system', name: 'prismantis.other', content: [], data: {} } } as never)
  expect(await commands()).toBe(2)
  await step($, 't1', 0)
  expect(await commands()).toBe(3)
  messages.push(handoff('h8', 'tsc -p .', 'terminal'))
  await $.tool.call({ tool: HANDOFF_TOOL, tool_use_id: 'h8', ...card('tsc -p .', 'terminal') } as never)
  expect(await commands()).toBe(4)
  messages.push(prompt('why a band??'))
  await $.prompt.submit({ text: 'why a band??', wait: false, origin: { kind: 'composer' } })
  messages.push(call('a2', ANSWER_TOOL, { question: 'why a band?', summary: 'to find answers again' }))
  await $.tool.call({ tool: ANSWER_TOOL, tool_use_id: 'a2', question: 'why a band?', summary: 'to find answers again' } as never)
  expect(await answers()).toBe(2)
  messages.push(prompt('33.2: yes'))
  await $.turn.start({ text: '33.2: yes', turnId: 't2' })
  expect(await tests()).toBe(0)
  messages.push(call('a3', ANSWER_TOOL, { question: 'and the ↺?', summary: 'brings the last removal back' }), results('a3'))
  await $.turn.complete({ answer: 'done', durationMs: 1000, isAborted: false, turnId: 't2', reason: 'answer' })
  expect(await answers()).toBe(3)
  await ui.unmount()
})


test('close all removes every open item at once; one ↺ brings the whole batch back; a single × still comes back alone', async ($, on) => {
  await start($, on, conversation)
  const ui = await $.ui.mount(band())
  const rows = () => buttons(ui, 'remove this item from the band')
  expect(await rows()).toBe(4)
  await ui.press({ key: 'open.closeall' })
  expect(await rows()).toBe(0)
  expect(await buttons(ui, 'bring back the 4 items you closed with close all')).toBe(1)
  await ui.press({ key: 'open.back' })
  expect(await rows()).toBe(4)
  expect(await labelled(ui, 'open.back')).toBeUndefined()
  await ui.press({ key: 'open.dismiss.a1' })
  await ui.press({ key: 'open.closeall' })
  expect(await buttons(ui, 'bring back the 3 items you closed with close all · 1 more removed before it')).toBe(1)
  await ui.press({ key: 'open.back' })
  expect(await rows()).toBe(3)
  expect(await buttons(ui, 'jump to the answer in the transcript')).toBe(0)
  await ui.press({ key: 'open.back' })
  expect(await rows()).toBe(4)
  await ui.unmount()
})

test('close all shows only while two or more items are open', async ($, on) => {
  await start($, on, [prompt('one card'), handoff('h1', '/reload-plugins'), results('h1')])
  const ui = await $.ui.mount(band())
  expect(await buttons(ui, closeAllTitle(1))).toBe(0)
  await ui.unmount()
})

const many = Array.from({ length: 14 }, (_, n) => [handoff(`m${n}`, `/command-${n}`), results(`m${n}`)]).flat()

const lineTexts = async (ui: { findAll: (q: { type: 'Button' }) => Promise<{ key?: string; text?: string }[]> }) =>
  (await ui.findAll({ type: 'Button' })).filter(b => b.key === 'open.more' || b.key?.startsWith('open.jump.')).map(b => b.text ?? '')

const sized = (columns: number) => ({ ...band(), props: { ...band().props, bodyColumns: columns - ENGINE_MARK_CELLS }, viewport: { ...band().viewport, columns } })

const two = [prompt('two'), handoff('o1', '/reload-plugins'), results('o1'), handoff('o2', 'tsc -p .', 'terminal'), results('o2')]

const ENGINE_MARK_CELLS = 5

const GAP_CELLS = 1

const BACK_TEXT = tap('↺')

const rowTextCells = (bandColumns: number): number => bandColumns - ROW_INDENT - DISMISS_CELLS - GAP_CELLS

const trailCells = (...texts: string[]): number => texts.reduce((sum, text) => sum + width(text) + GAP_CELLS, 0)

const TIME_END = /\[(?:(?:\d+d )?\d+h\d\d|no time)\]\s*$/

const LAST_LINES: readonly (readonly [string, SessionMessage[], string])[] = [
  ['[ close all ] and ↺', conversation, 'open.dismiss.a1'],
  ['the fold chip, [ close all ] and ↺', [prompt('many'), ...many], 'open.dismiss.m0.0'],
  ['only ↺', two, 'open.dismiss.o1.0'],
]

for (const [last, messages, dismiss] of LAST_LINES) {
  for (const columns of [80, 120]) {
    test(`at ${columns} columns, with ${last} on the last line, every other row ends with its time at the band's right edge, and the last line gives its time slot to the controls`, async ($, on) => {
      await start($, on, messages)
      const ui = await $.ui.mount(sized(columns))
      await ui.press({ key: dismiss })
      const texts = await lineTexts(ui)
      const full = rowTextCells(columns - ENGINE_MARK_CELLS)
      const others = texts.slice(0, -1)
      const lastText = texts.at(-1)!
      expect(new Set(others.map(width))).toEqual(others.length ? new Set([full]) : new Set())
      expect(others.every(text => TIME_END.test(text))).toBe(true)
      expect(TIME_END.test(lastText)).toBe(false)
      expect(width(lastText)).toBe(full - (messages === two ? trailCells(BACK_TEXT) : trailCells(CLOSE_ALL_TEXT, BACK_TEXT)))
      expect((await ui.find({ type: 'Text', text: CLOSE_ALL_TEXT })) !== undefined).toBe(messages !== two)
      await ui.unmount()
    })
  }
}

test('past the rows the band can hold, older items fold under one chip without a ×; a press shows them above it, a second hides them', async ($, on) => {
  await start($, on, [prompt('many commands'), ...many])
  const ui = await $.ui.mount(band())
  const commands = () => buttons(ui, "jump to the command's card in the transcript")
  expect(await commands()).toBe(10)
  expect(await buttons(ui, 'show the 4 older items')).toBe(1)
  expect(await buttons(ui, 'remove this item from the band')).toBe(10)
  expect(await ui.find({ type: 'Text', text: /^\[ \+4 older \]$/ })).toBeTruthy()
  await ui.press({ key: 'open.more' })
  expect(await commands()).toBe(14)
  expect(await ui.find({ type: 'Text', text: /^\[ −4 older \]$/ })).toBeTruthy()
  await ui.press({ key: 'open.more' })
  expect(await commands()).toBe(10)
  await ui.unmount()
  const small = await $.ui.mount({ ...band(), props: { ...band().props, maxRows: 8, scroll: { offset: 0, bodyRows: 8 } } })
  expect(await buttons(small, "jump to the command's card in the transcript")).toBe(7)
  expect(await buttons(small, 'show the 7 older items')).toBe(1)
  await small.unmount()
})

test('every row kind hovers as one even full-width bar: one hover for the row, the same hover on every segment, no background of its own, the same width', () => {
  const v = { ...view(), columns: 160 } as ItemsView
  const rows = [...rowsOf(v), foldRow(rowsOf(v).slice(5))]
  expect(new Set(rows.map(r => r.noun))).toEqual(new Set(['answer', 'question', 'set', 'card', 'fold']))
  const faces = rows.map(row => rowFace(v, row, 8, '#334455'))
  expect(new Set(faces.map(f => JSON.stringify(f.rowHover))).size).toBe(1)
  expect(new Set(faces.flatMap(f => f.segments.map(seg => JSON.stringify(seg.hover)))).size).toBe(1)
  expect(faces.flatMap(f => f.segments.filter(seg => 'backgroundColor' in seg))).toEqual([])
  expect(new Set(faces.map(f => f.segments.reduce((sum, seg) => sum + width(seg.text), 0)))).toEqual(new Set([rowTextCells(160)]))
  expect(faces[0]!.segments[0]!.hover).toEqual({ color: '#334455', backgroundColor: 'text', dimColor: false, bold: false })
})

test("a row jumps to its item's own tool row: the answer's, the test's or the card's", () => {
  const rows = rowsOf(view(items().filter(item => item.kind !== 'unanswered')))
  expect([...new Set(rows.map(r => r.target))]).toEqual(['r1', 'c', 's1'])
})

test('the band has no title line: its first drawn row is the first item', () => {
  const texts: string[] = []
  const el = new Proxy({}, { get: () => (props: Record<string, unknown>) => props })
  const v = { ...view(), el, style: resolveStyle(DEFAULTS), trial: false, columns: 120, act: {} } as unknown as ItemsView
  const walk = (node: unknown): void => {
    if (typeof node === 'string') texts.push(node)
    else if (Array.isArray(node)) node.forEach(walk)
    else if (node && typeof node === 'object') walk((node as { children?: unknown }).children)
  }
  walk(drawOpenBand(v, null))
  expect(texts.some(t => t.includes('what is "accent"?'))).toBe(true)
  expect(texts.some(t => /open \d+/.test(t) || t.startsWith('── '))).toBe(false)
})

test('the answer tool is answered by prismantis and refuses a bad call; its row marks where the answer starts', async ($, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }))
  await start($, on, [prompt('what is accent??')])
  await $.prompt.submit({ text: 'what is accent??', wait: false, origin: { kind: 'composer' } })
  const done = await $.tool.call({ tool: ANSWER_TOOL, tool_use_id: 'a9', question: 'what is accent?', summary: "the theme's orange" } as never)
  expect(JSON.stringify(done)).toContain('band above the prompt')
  const refused = await $.tool.call({ tool: ANSWER_TOOL, tool_use_id: 'a8', question: 'q?', summary: 'x'.repeat(70) } as never)
  expect(JSON.stringify(refused)).toContain('over 60')
  const row = await $.ui.mount({ plugin: 'prismantis', surface: 'terminal' as const, viewport: { columns: 100, rows: 40 }, component: 'ToolUse' as const, props: { tool_use_id: 'a9', tool: ANSWER_TOOL, input: { question: 'what is accent?', summary: "the theme's orange" }, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false } })
  expect(await row.find({ type: 'Text', text: /^answer to: what is accent\?$/ })).toBeTruthy()
  await row.unmount()
})

test('every kind of item has a × in the band: answer, unanswered question, open test and waiting commands', async ($, on) => {
  const side = 'Test #26: 1 ✓ 2 ✗\n\nWhat is the fill palette??'
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }))
  await start($, on, [...conversation, prompt(side)])
  await $.prompt.submit({ text: side, wait: false, origin: { kind: 'composer' } })
  const ui = await $.ui.mount(band())
  expect(await buttons(ui, 'remove this item from the band')).toBe(5)
  expect(await buttons(ui, REMIND_LABEL)).toBe(1)
  await ui.press({ key: 'open.dismiss.q:What is the fill palette?' })
  expect(await buttons(ui, 'remove this item from the band')).toBe(4)
  await ui.unmount()
})

test('Claude retires an obsolete item with the resolve tool; a call naming no open item is refused with the open items', async ($, on) => {
  await start($, on, conversation)
  const refused = await $.tool.call({ tool: RESOLVE_TOOL, tool_use_id: 'r0', item: '31.', reason: 'no such test' } as never)
  expect(JSON.stringify(refused)).toContain('31. names no open item of the band. Open items: answer to what is accent? (a1); test 33.')
  const done = await $.tool.call({ tool: RESOLVE_TOOL, tool_use_id: 'r1', item: '33.', reason: 'the band test moved to Test #34' } as never)
  expect(JSON.stringify(done)).toContain('Retired from the band')
  const ui = await $.ui.mount(band())
  expect(await buttons(ui, "jump to the test's first card in the transcript")).toBe(0)
  expect(await buttons(ui, 'jump to the answer in the transcript')).toBe(1)
  await ui.unmount()
})

test('↺ brings back only the last removal, then the one before it; an item Claude retired counts as a removal too', async ($, on) => {
  await start($, on, conversation)
  await $.tool.call({ tool: RESOLVE_TOOL, tool_use_id: 'r1', item: '33.', reason: 'moved to Test #34' } as never)
  const ui = await $.ui.mount(band())
  const tests = () => buttons(ui, "jump to the test's first card in the transcript")
  const answers = () => buttons(ui, 'jump to the answer in the transcript')
  expect([await tests(), await answers()]).toEqual([0, 1])
  await ui.press({ key: 'open.dismiss.a1' })
  expect(await answers()).toBe(0)
  expect(await buttons(ui, 'bring back the last item you removed: what is accent? · 1 more removed before it')).toBe(1)
  await ui.press({ key: 'open.back' })
  expect([await tests(), await answers()]).toEqual([0, 1])
  await ui.press({ key: 'open.back' })
  expect([await tests(), await answers()]).toEqual([1, 1])
  expect(await labelled(ui, 'open.back')).toBeUndefined()
  await ui.unmount()
})

test('↺ takes no line of its own: it sits at the right end of the last band line, which gives up its cells', async ($, on) => {
  await start($, on, conversation)
  const ui = await $.ui.mount(band())
  await ui.press({ key: 'open.dismiss.a1' })
  expect(await ui.find({ type: 'Text', text: /bring back/ })).toBeUndefined()
  expect(await buttons(ui, 'bring back the last item you removed: what is accent?')).toBe(1)
  await ui.unmount()
  const v = { ...view(), columns: 120 } as ItemsView
  const row = rowsOf(v)[0]!
  const cells = (trail: number) => rowFace(v, row, 8, '#334455', trail).segments.reduce((sum, seg) => sum + width(seg.text), 0)
  expect(cells(0) - cells(trailCells(BACK_TEXT))).toBe(trailCells(BACK_TEXT))
  expect(backLabel({ closed: [], undo: [], more: false })).toBeUndefined()
  const lines = (open: boolean) => bandLines(foldRows(rowsOf(view(items(), { more: open })), open, 4)).map(r => r.key)
  expect([lines(false).at(-1), lines(true).at(-1)]).toEqual(['fold', 'fold'])
})

test('openItemsTime reads one time per row: right (the default) puts the time since at the end of the row, the others before the text; the time since counts as the status line does; a row with no recorded time says so in red', () => {
  expect(DEFAULTS.openItemsTime).toBe('right')
  expect([elapsedText(0, 5 * MINUTE), elapsedText(0, 134 * MINUTE), elapsedText(0, (27 * 60 + 5) * MINUTE)]).toEqual(['0h05', '2h14', '1d 3h05'])
  const at = AT - 2 * MINUTE
  const say = (time: OpenItemsTime) => timeLabel(view(items(), {}, time), at)
  expect([say('clock'), say('elapsed'), say('both'), say('right')]).toEqual(['[15:58]', '[0h07]', '[0h07 · 15:58]', '[0h07]'])
  const right = view(items(), {}, 'right')
  const segments = rowFace({ ...right, columns: 120 } as ItemsView, rowsOf(right)[0]!, 0, undefined).segments
  expect(segments.at(-1)!.text).toBe('[0h05]')
  const v = { ...view(), columns: 120 } as ItemsView
  const missing = rowsOf(v).find(r => r.time === undefined)!
  const cell = rowFace(v, missing, 9, undefined).segments[1]!
  expect(cell).toMatchObject({ text: '[no time] ', bold: true, color: resolveStyle(DEFAULTS).theme.diffRemoved })
})

test('item times live in the session as named rows: the first stamp of a key wins, a malformed one stops the band with its content', () => {
  expect(stampsFrom([stampRow('a', 1), stampRow('a', 2), stampRow('b', 3), prompt('hi')])).toEqual({ a: 1, b: 3 })
  expect(() => stampsFrom([{ ...stampRow('a', 1), data: { key: 'a' } }])).toThrow('prismantis: a prismantis.itemat row of this session holds {"key":"a"}, not { key, at }')
  expect(timesOfItems(items(), { r1: 5, 'q:why?': 7 })).toEqual({ accent: 5, output: 5, 'q:why?': 7 })
})

test('after a resume the band reads the same times from the session: a tool call stamps its item, a typed question too', { options: { openItemsTime: 'clock' } }, async ($, on) => {
  const at = new Date(2026, 11, 4, 15, 10).getTime()
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }))
  const rows = await start($, on, conversation, [stampRow('a1', at), stampRow('s33', at - 30 * MINUTE)])
  const ui = await $.ui.mount(band())
  expect(await ui.find({ type: 'Text', text: /^\[15:10\]\s+$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^\[14:40\]\s+$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^\[no time\]\s+$/ })).toBeTruthy()
  await ui.unmount()
  await $.tool.call({ tool: HANDOFF_TOOL, tool_use_id: 'h9', ...card('/reload-plugins', 'claude') } as never)
  await $.prompt.submit({ text: 'Test #26: 1 ✓\n\nWhat is the fill palette??', wait: false, origin: { kind: 'composer' } })
  expect(stampsFrom(rows)).toMatchObject({ h9: new Date(2026, 11, 4, 16, 40).getTime(), 'q:What is the fill palette?': new Date(2026, 11, 4, 16, 40).getTime() })
})

test('by default the band shows the time since each item at the right end of its row', async ($, on) => {
  await start($, on, conversation, [stampRow('a1', new Date(2026, 11, 4, 16, 35).getTime())])
  const ui = await $.ui.mount(band())
  expect(await ui.find({ type: 'Text', text: /^\[0h05\]$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^\[16:35\]/ })).toBeUndefined()
  await ui.unmount()
})

const promptAt = (on: On, start: string) => {
  let draft = start
  const filled: { text: string; mode?: string }[] = []
  on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }) as never)
  on('prompt.fill', (_, e) => {
    draft = e.mode === 'append' ? `${draft}${e.text}` : e.text
    filled.push({ text: e.text, ...(e.mode ? { mode: e.mode } : {}) })
    return { isFilled: true } as never
  })
  return { filled, draft: () => draft }
}

const answerRow = (question: string, summary: string) => ({ plugin: 'prismantis', surface: 'terminal' as const, viewport: { columns: 100, rows: 40 }, component: 'ToolUse' as const, props: { tool_use_id: 'a1', tool: ANSWER_TOOL, input: { question, summary }, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false } })

const LEAD = 'About your answer to "what is accent?" (the theme\'s orange accent colour): '

test("the ? of an answer's mark sits in the reply icon column under a rule, and puts a line about that answer at the head of the prompt, the draft after it on the same line; nothing is sent", async ($, on) => {
  const prompt = promptAt(on, 'this is a test')
  await start($, on, conversation)
  const row = await $.ui.mount(answerRow('what is accent?', "the theme's orange accent colour"))
  expect(await row.find({ type: 'Text', text: /^─+$/ })).toBeTruthy()
  expect(await row.find({ type: 'Text', text: /^answer to: what is accent\?$/ })).toBeTruthy()
  expect(await buttons(row, 'ask about this answer: puts a line about it at the head of the prompt')).toBe(1)
  await row.press({ key: 'aa1.ask' })
  expect(prompt.filled).toEqual([{ text: `${LEAD}this is a test`, mode: 'replace' }])
  expect(prompt.draft()).toBe(`${LEAD}this is a test`)
  await row.unmount()
})

test("with an empty prompt the ? of an answer's mark puts the line alone; a second press, or a press on another answer, replaces the line instead of stacking a second one", async ($, on) => {
  const prompt = promptAt(on, '')
  await start($, on, conversation)
  const row = await $.ui.mount(answerRow('what is accent?', "the theme's orange accent colour"))
  await row.press({ key: 'aa1.ask' })
  expect(prompt.draft()).toBe(LEAD)
  await row.press({ key: 'aa1.ask' })
  expect(prompt.draft()).toBe(LEAD)
  await row.unmount()
  const other = await $.ui.mount({ ...answerRow('why a band?', 'to find answers again'), props: { ...answerRow('why a band?', 'to find answers again').props, tool_use_id: 'a2' } })
  await other.press({ key: 'aa2.ask' })
  expect(prompt.draft()).toBe('About your answer to "why a band?" (to find answers again): ')
  await other.unmount()
})

test('the answer mark decisions stay in the decided list, so the trial can never offer them again', () => {
  expect(DECIDED.filter(d => d.feature === 'answermark').map(d => [d.variable, d.pick, d.decided])).toEqual([['answerGutter', 'replace', '2026-12-07'], ['answerPrompt', 'summary', '2026-12-07'], ['answerAbove', 'rule', '2026-12-07']])
})

test('only a prompt with a ?? question carries the question note, mid-turn or not; a plain question, mid-turn or among other content, carries none', async ($, on) => {
  const seen: (readonly string[] | undefined)[] = []
  mock.env(on, {})
  mock.clock(on, { now: AT })
  on('prompt.submit', (_, e) => {
    seen.push(e.context)
    return { text: e.text, context: e.context }
  })
  on('session.messages', () => ({ value: [] }))
  on('session.append', (_, e, next) => next(e))
  await $.prompt.submit({ text: 'what is accent??', wait: false, origin: { kind: 'composer' }, turnId: 't1' } as never)
  await $.prompt.submit({ text: 'Test #26: 1 ✓ 2 ✗\n\nWhat is "accent"??', wait: false, origin: { kind: 'composer' } })
  await $.prompt.submit({ text: 'what is accent?', wait: false, origin: { kind: 'composer' }, turnId: 't1' } as never)
  await $.prompt.submit({ text: 'Test #26: 1 ✓ 2 ✗\nWhat is "accent"?', wait: false, origin: { kind: 'composer' } })
  expect(seen[0]).toContain(questionNote(['what is accent?']))
  expect(seen[1]).toContain(questionNote(['What is "accent"?']))
  expect(seen.slice(2).map(context => (context ?? []).filter(note => note.startsWith('prismantis: the user ended')))).toEqual([[], []])
})

const TRIAL: TrialSpec = { name: 'cards', title: 'Sample cards', variables: [{ name: 'edge', what: 'the border', options: [{ short: 'round', say: 'round corners' }, { short: 'square', say: 'square corners' }] }], checks: [{ id: '1', text: 'the border is round' }] }

const bandSend = (...notes: { target: string | null; text: string }[]) =>
  checkSummary(TRIAL, bandRun(notes.reduce((state, note) => noteInRun(state, 1, { kind: 'add', ...note }), startRun(TRIAL_STATE, TRIAL, {}, '0b4e7f9a-1c2d-4e5f-8a9b-0c1d2e3f4a5b')))!)

type ReceiveOrigin = Parameters<Engine['session']['receive']>[0]['origin']

const enveloped = (text: string) => `<cross-session-message from="uds:/run/user/1000/cc-socks/4632.sock" from-name="trials" from-mode="prompting">\n${text}\n</cross-session-message>`

type Beneath = (e: { text: string }) => { text: string } | { consumed: string }

const receiving = async ($: Engine, on: On, beneath: Beneath = e => ({ text: e.text })) => {
  const contexts: (readonly string[] | undefined)[] = []
  on('session.receive', (_, e) => beneath(e) as never)
  on('prompt.submit', (_, e) => {
    contexts.push(e.context)
    return { text: e.text, context: e.context }
  })
  const messages: SessionMessage[] = [prompt('build the band')]
  const rows = await start($, on, messages)
  const answer = (id: string, question: string) => $.tool.call({ tool: ANSWER_TOOL, tool_use_id: id, question, summary: 'ten rows fit' } as never)
  const deliver = async (text: string, origin: ReceiveOrigin = { kind: 'peer', plugin: 'prismantis' }) => {
    const queued = await $.session.receive({ origin, text: enveloped(text) })
    if (queued.consumed !== undefined) throw new Error(`the delivery was consumed: ${queued.consumed}`)
    await $.prompt.submit({ text: queued.text, wait: false, origin: { kind: 'peer' } })
    return queued.text
  }
  return { contexts, rows, messages, answer, deliver }
}

test('a band send whose note or comment holds a ?? paragraph makes it a waiting question in the session it reaches: the model reads the question note and the answer tool takes the call', async ($, on) => {
  const { contexts, rows, messages, answer, deliver } = await receiving($, on)
  expect(JSON.stringify(await answer('a1', 'why does it fold?'))).toContain(NO_QUESTION_WAITING)
  const sent = bandSend({ target: 'edge', text: 'too round. why does it fold??' }, { target: null, text: 'fine otherwise' })
  const read = await deliver(sent)
  expect(read).toBe(`${enveloped(sent)}\n\n${questionNote(['too round. why does it fold?'])}`)
  expect(contexts.at(-1) ?? []).not.toContain(questionNote(['too round. why does it fold?']))
  expect(rows.filter(row => row.name === ITEM_AT_ROW).map(row => (row.data as { key: string }).key)).toEqual(['q:too round. why does it fold?'])
  const ui = await $.ui.mount(band())
  expect(await buttons(ui, REMIND_LABEL)).toBe(1)
  await ui.unmount()
  messages.push(call('a2', ANSWER_TOOL, { question: 'too round. why does it fold?', summary: 'ten rows fit' }))
  expect(JSON.stringify(await answer('a2', 'too round. why does it fold?'))).toContain('band above the prompt')
  messages.push(call('a3', ANSWER_TOOL, { question: 'too round. why does it fold?', summary: 'ten rows fit' }))
  expect(JSON.stringify(await answer('a3', 'too round. why does it fold?'))).toContain(NO_QUESTION_WAITING)
})

test('a band send that a later hook takes keeps no question: nothing reached the model, so nothing waits', async ($, on) => {
  const { rows, answer } = await receiving($, on, () => ({ consumed: 'muted' }))
  const queued = await $.session.receive({ origin: { kind: 'peer', plugin: 'prismantis' }, text: enveloped(bandSend({ target: null, text: 'why does it fold??' })) })
  expect(queued).toEqual({ consumed: 'muted' })
  expect(rows.filter(row => row.name === ITEM_AT_ROW || row.name === RECEIVED_ROW)).toEqual([])
  expect(JSON.stringify(await answer('a1', 'why does it fold?'))).toContain(NO_QUESTION_WAITING)
})

test('a band send without a ?? paragraph, or a peer message prismantis did not compose, passes as it came and adds no waiting question', async ($, on) => {
  const { rows, answer, deliver } = await receiving($, on)
  const plain = bandSend({ target: null, text: 'why round?' }, { target: 'edge', text: 'fine' })
  expect(await deliver(plain)).toBe(enveloped(plain))
  expect(await deliver('why does it fold??', { kind: 'peer' })).toBe(enveloped('why does it fold??'))
  expect(await deliver('why does it fold??', { kind: 'peer', plugin: 'other' })).toBe(enveloped('why does it fold??'))
  expect(rows.filter(row => row.name === ITEM_AT_ROW)).toEqual([])
  expect(JSON.stringify(await answer('a1', 'why does it fold?'))).toContain(NO_QUESTION_WAITING)
})

test('a prompt the user typed through Remote Control is tracked as one typed at the terminal', async ($, on) => {
  const { contexts } = await receiving($, on)
  await $.prompt.submit({ text: 'why does it fold??', wait: false, origin: { kind: 'bridge' } })
  expect(contexts.at(-1)).toContain(questionNote(['why does it fold?']))
})

test('a plugin prompt sent as the user\'s own words, like one typed in nod, makes its ?? paragraph a waiting question that the answer tool takes', async ($, on) => {
  const { contexts, rows, messages, answer } = await receiving($, on)
  const typed = 'the band is fine.\n\nwhy does it fold??'
  messages.push(prompt(typed))
  await $.prompt.submit({ text: typed, wait: false, origin: { kind: 'plugin', name: 'nod', asUser: true } } as never)
  expect(contexts.at(-1)).toContain(questionNote(['why does it fold?']))
  expect(rows.filter(row => row.name === ITEM_AT_ROW).map(row => (row.data as { key: string }).key)).toEqual(['q:why does it fold?'])
  const ui = await $.ui.mount(band())
  expect(await buttons(ui, REMIND_LABEL)).toBe(1)
  await ui.unmount()
  messages.push(call('a1', ANSWER_TOOL, { question: 'why does it fold?', summary: 'ten rows fit' }))
  expect(JSON.stringify(await answer('a1', 'why does it fold?'))).toContain('band above the prompt')
})

test('a plugin prompt in the plugin\'s own name and a message another Claude session wrote keep no ?? question', async ($, on) => {
  const { contexts, rows, messages, answer } = await receiving($, on)
  const origins = [{ kind: 'plugin', name: 'other' }, { kind: 'peer' }, { kind: 'peer-send-message' }] as const
  for (const origin of origins) {
    messages.push(prompt('why does it fold??'))
    await $.prompt.submit({ text: 'why does it fold??', wait: false, origin } as never)
    expect(contexts.at(-1) ?? []).not.toContain(questionNote(['why does it fold?']))
  }
  expect(rows.filter(row => row.name === ITEM_AT_ROW)).toEqual([])
  expect(JSON.stringify(await answer('a1', 'why does it fold?'))).toContain(NO_QUESTION_WAITING)
})

test('whose words a prompt holds is read from the origin Claude Code declares; an origin it does not declare is not the user\'s words', () => {
  expect(readOrigin({ kind: 'composer' })).toEqual({ kind: 'typed' })
  expect(readOrigin({ kind: 'bridge' })).toEqual({ kind: 'typed' })
  expect(readOrigin({ kind: 'plugin', name: 'nod', asUser: true })).toEqual({ kind: 'typed' })
  expect(readOrigin({ kind: 'plugin', name: 'nod' })).toEqual({ kind: 'not-typed' })
  expect(readOrigin({ kind: 'peer' })).toEqual({ kind: 'not-typed' })
  expect(readOrigin({ kind: 'slack-ping' })).toEqual({ kind: 'not-typed' })
  expect(readOrigin({ kind: 'plugin', name: 'nod', asUser: false } as never)).toEqual({ kind: 'undeclared', what: 'kind plugin with asUser false' })
  expect(readOrigin({ kind: 'keyboard' } as never)).toEqual({ kind: 'undeclared', what: 'kind "keyboard"' })
})

test('a prompt whose origin Claude Code does not declare goes through untracked, with one notice per undeclared origin naming it', async ($, on) => {
  const toasts = recordToasts(on)
  const { contexts, rows, messages, answer } = await receiving($, on)
  const origins = [{ kind: 'telepathy' }, { kind: 'telepathy' }, { kind: 'plugin', name: 'nod', asUser: false }, { kind: 'plugin', name: 'nod', asUser: false }, { kind: 'dream' }]
  for (const origin of origins) {
    messages.push(prompt('why does it fold??'))
    const entered = await $.prompt.submit({ text: 'why does it fold??', wait: false, origin } as never)
    expect(entered).toEqual(expect.objectContaining({ text: 'why does it fold??' }))
    expect(contexts.at(-1) ?? []).not.toContain(questionNote(['why does it fold?']))
  }
  expect(toasts.filter(t => t.includes('types do not define'))).toEqual([
    undeclaredOriginNotice('kind "telepathy"'),
    undeclaredOriginNotice('kind plugin with asUser false'),
    undeclaredOriginNotice('kind "dream"'),
  ])
  expect(toasts.at(0)).toContain('readOrigin')
  expect(rows.filter(row => row.name === ITEM_AT_ROW)).toEqual([])
  expect(JSON.stringify(await answer('a1', 'why does it fold?'))).toContain(NO_QUESTION_WAITING)
})

test('the answer tool is refused while no ?? question waits; a call names the question it answers, or else takes the oldest waiting one', async ($, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text, context: e.context }))
  const messages: SessionMessage[] = [prompt('build the band. what is accent?')]
  await start($, on, messages)
  const answer = (id: string, question: string) => $.tool.call({ tool: ANSWER_TOOL, tool_use_id: id, question, summary: 'the orange' } as never)
  expect(JSON.stringify(await answer('a1', 'what is accent?'))).toContain(NO_QUESTION_WAITING)
  const asked = 'build the band.\n\nwhat is accent??\n\nand the lines??'
  messages.push(prompt(asked))
  await $.prompt.submit({ text: asked, wait: false, origin: { kind: 'composer' } })
  messages.push(call('a2', ANSWER_TOOL, { question: 'And the LINES?', summary: 'purpose lines' }))
  expect(JSON.stringify(await answer('a2', 'And the LINES?'))).toContain('band above the prompt')
  messages.push(call('a3', ANSWER_TOOL, { question: 'the accent colour', summary: 'the orange' }))
  expect(JSON.stringify(await answer('a3', 'the accent colour'))).toContain('band above the prompt')
  messages.push(call('a4', ANSWER_TOOL, { question: 'anything else?', summary: 'no' }))
  expect(JSON.stringify(await answer('a4', 'anything else?'))).toContain(NO_QUESTION_WAITING)
})
