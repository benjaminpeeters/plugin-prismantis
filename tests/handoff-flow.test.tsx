import type { On, SessionMessage, TurnStepToolUse } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { ANSWER_TOOL } from '../hooks/open-items'
import { markFlow, withFlow } from '../hooks/turns'

const card = { entries: [{ kind: 'claude', where: 'here', command: '/reload-plugins', purpose: 'Loads the new build' }] }
const prompt = (text: string): SessionMessage => ({ role: 'user', text, toolUses: [] })
const results = (id: string): SessionMessage => ({ role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: id, text: 'ok', isError: false }] })
const handoff = (text: string, id: string): SessionMessage => ({ role: 'assistant', text, toolUses: [{ tool_use_id: id, tool: HANDOFF_TOOL, input: card }] })
const read = (text: string, id: string): SessionMessage => ({ role: 'assistant', text, toolUses: [{ tool_use_id: id, tool: 'Read', input: {} }] })
const say = (text: string): SessionMessage => ({ role: 'assistant', text, toolUses: [] })

const BEFORE = 'The build is done. What is left:'
const AFTER = 'The feature is built and its tests pass.'

const conversation = [
  prompt('build it'),
  read('Reading first:', 'r1'),
  results('r1'),
  handoff(BEFORE, 'h1'),
  results('h1'),
  say(AFTER),
  prompt('and now?'),
  handoff('Run this:', 'h2'),
  results('h2'),
  prompt('done'),
  say('Good.'),
]

test('text right after a step that only marked an answer continues the reply, so the ? of the mark leads straight into it', () => {
  const answered: SessionMessage = { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'a1', tool: ANSWER_TOOL, input: { question: 'why?', summary: 'because' } }] }
  const flow = markFlow([prompt('go. why??'), answered, results('a1'), say('Because the band folds at ten.')], [ANSWER_TOOL])
  expect(flow.continued).toEqual({ 'Because the band folds at ten.': true })
  expect(markFlow([prompt('go. why??'), answered, results('a1'), say('Because the band folds at ten.')], [HANDOFF_TOOL]).continued).toEqual({})
})

test('text right after a step that only handed off continues the reply', () => {
  expect(markFlow(conversation, [HANDOFF_TOOL])).toEqual({ continued: { [AFTER]: true }, mixed: {} })
})

test('a card with no text after it in its turn stays where it was called', () => {
  const flow = markFlow([prompt('go'), handoff('Run this:', 'h1'), results('h1')], [HANDOFF_TOOL])
  expect(flow).toEqual({ continued: {}, mixed: {} })
})

test('text after a step that also ran another tool is a real step, not a continuation', () => {
  const both: SessionMessage = { role: 'assistant', text: 'Two things:', toolUses: [{ tool_use_id: 'h1', tool: HANDOFF_TOOL, input: card }, { tool_use_id: 'r1', tool: 'Read', input: {} }] }
  const flow = markFlow([prompt('go'), both, results('h1'), say('Read it.')], [HANDOFF_TOOL])
  expect(flow.continued).toEqual({})
})

const start = async ($: Engine, on: On, messages: SessionMessage[]) => {
  mock.clock(on, { now: new Date(2026, 11, 2, 9, 30).getTime() })
  on('session.messages', () => ({ value: messages }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', async (_$, e) => ({ text: e.answer }))
  on('tool.call', () => ({ result: 'ok' }))
  mock.env(on, {})
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
}

const message = (text: string) => ({
  plugin: 'prismantis',
  component: 'AssistantMessage' as const,
  props: { text, isFirstOfReply: true },
  viewport: { columns: 100, rows: 20 },
  surface: 'terminal' as const,
})

const rule = { type: 'Text', text: /^─+$/ } as const
const icon = { type: 'Text', text: /^●$/ } as const

test('in a resumed session the text right after a card has no rule and no reply icon; the text before it keeps its icon', { options: { stepMark: true, replyIcon: '●' } }, async ($, on) => {
  await start($, on, conversation)
  const before = await $.ui.mount(message(BEFORE))
  expect(await before.find(icon)).toBeTruthy()
  await before.unmount()
  const after = await $.ui.mount(message(AFTER))
  expect(await after.find(rule)).toBeUndefined()
  expect(await after.find(icon)).toBeUndefined()
  await after.unmount()
})

const step = async ($: Engine, turnId: string, index: number) => {
  const stream = $.turn.step({ turnId, index, model: 'claude', messageCount: 1 })
  for await (const _ of stream) void _
  return stream.result
}

test('live, the answer of the step after a hand-off step continues the reply as soon as that step ends', { options: { stepMark: true, replyIcon: '●' } }, async ($, on) => {
  const steps: { answer: string; toolUses: TurnStepToolUse[] }[] = [
    { answer: BEFORE, toolUses: [{ name: HANDOFF_TOOL, input: card }] },
    { answer: AFTER, toolUses: [] },
  ]
  on('turn.step', async function* (_$, e) {
    return { turnId: e.turnId, index: e.index, ...steps[e.index]!, stopReason: 'end_turn' as const, usage: null }
  })
  await start($, on, [])
  await $.turn.start({ text: 'build it', turnId: 't1' })
  const after = await $.ui.mount(message(AFTER))
  expect(await after.find(icon)).toBeTruthy()
  await step($, 't1', 0)
  await step($, 't1', 1)
  expect(await after.find(icon)).toBeUndefined()
  expect(await after.find(rule)).toBeUndefined()
  await after.unmount()
})

const toolRow = (columns: number) => ({
  plugin: 'prismantis',
  surface: 'terminal' as const,
  viewport: { columns, rows: 40 },
  component: 'ToolUse' as const,
  props: { tool_use_id: 'h1', tool: HANDOFF_TOOL, input: card, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false },
})

const cardWidth = async (ui: { findAll: (q: { type: 'Box' }) => Promise<{ props: Record<string, unknown> }[]> }) =>
  (await ui.findAll({ type: 'Box' })).find(box => box.props.borderStyle === 'round')?.props.width

test('a tool card sits in the reply text\'s column and spans the reply text\'s width, shrinking with the window', { options: { proseCap: true, proseWidth: '80', copyButtons: true } }, async ($, on) => {
  await start($, on, [])
  const ui = await $.ui.mount(toolRow(110))
  expect((await ui.findAll({ type: 'Box' })).some(box => box.props.paddingLeft === 2)).toBe(true)
  expect(await cardWidth(ui)).toBe(80)
  await ui.unmount()
  const small = await $.ui.mount(toolRow(60))
  expect(await cardWidth(small)).toBe(56)
  await small.unmount()
})

const DONE = 'Done.'

const sameEnds = [prompt('build it'), handoff(BEFORE, 'h1'), results('h1'), say(DONE), prompt('and the docs?'), read('Reading them:', 'r1'), results('r1'), say(DONE)]

test('a text that ends two turns, one under a card and one not, is not a continuation, so no row borrows the other\'s icon', () => {
  expect(markFlow(sameEnds, [HANDOFF_TOOL])).toEqual({ continued: {}, mixed: { [DONE]: true } })
  expect(withFlow({ continued: { [DONE]: true }, mixed: {} }, markFlow(sameEnds, [HANDOFF_TOOL]))).toEqual({ continued: {}, mixed: { [DONE]: true } })
})

test('the same text ending two turns draws with its reply icon', { options: { stepMark: true, replyIcon: '●' } }, async ($, on) => {
  await start($, on, sameEnds)
  const ui = await $.ui.mount(message(DONE))
  expect(await ui.find(icon)).toBeTruthy()
  await ui.unmount()
})

const shellCall = (command: string, shell: string, opens: boolean) => ({
  entries: [{ kind: 'terminal', command, where: shell, ...(opens ? { opens: { name: shell, is: 'terminal' } } : {}), purpose: 'Runs it' }],
})

const callRow = (id: string, input: unknown, isErrored = false) => ({
  plugin: 'prismantis',
  surface: 'terminal' as const,
  viewport: { columns: 100, rows: 40 },
  component: 'ToolUse' as const,
  props: { tool_use_id: id, tool: HANDOFF_TOOL, input, output: 'ok', isRunning: false, isErrored, isInterrupted: false },
})

const placeColor = async ($: Engine, id: string, input: Record<string, unknown>, shell: string) => {
  const ui = await $.ui.mount(callRow(id, input))
  const color = (await ui.find({ type: 'Text', text: new RegExp(`^${shell}$`) }))?.props.color
  await ui.unmount()
  return color
}

test('a place keeps one color across the calls of a conversation, and two places in two single-command cards get different colors', async ($, on) => {
  const c1 = shellCall('ls', 'Shell #1', true)
  const c2 = shellCall('pwd', 'Shell #2', true)
  const c3 = shellCall('date', 'Shell #1', false)
  const call = (id: string, input: Record<string, unknown>): SessionMessage => ({ role: 'assistant', text: '', toolUses: [{ tool_use_id: id, tool: HANDOFF_TOOL, input }] })
  await start($, on, [prompt('go'), call('c1', c1), results('c1'), call('c2', c2), results('c2'), call('c3', c3), results('c3')])
  const first = await placeColor($, 'c1', c1, 'Shell #1')
  const second = await placeColor($, 'c2', c2, 'Shell #2')
  const again = await placeColor($, 'c3', c3, 'Shell #1')
  expect(first).toBeDefined()
  expect(again).toBe(first)
  expect(second).not.toBe(first)
})

test('a call refused for a place nothing opened draws as Claude Code\'s row', async ($, on) => {
  const refused = shellCall('ls -la', 'Shell #9', false)
  const failed: SessionMessage = { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 'h2', text: 'handoff: refused', isError: true }] }
  const bad: SessionMessage = { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h2', tool: HANDOFF_TOOL, input: refused }] }
  await start($, on, [prompt('build it'), handoff(BEFORE, 'h1'), results('h1'), bad, failed, say(AFTER)])
  const row = await $.ui.mount(callRow('h2', refused, true))
  expect(await row.find({ type: 'Text', text: /^Shell #9$/ })).toBeUndefined()
  await row.unmount()
})

test('live, text written in the step after a hand-off step draws without reply icon and rule from its first draw', { options: { stepMark: true, replyIcon: '●' } }, async ($, on) => {
  let enter = () => {}
  let open = () => {}
  const entered = new Promise<void>(resolve => (enter = resolve))
  const gate = new Promise<void>(resolve => (open = resolve))
  const steps: { answer: string; toolUses: TurnStepToolUse[] }[] = [
    { answer: BEFORE, toolUses: [{ name: HANDOFF_TOOL, input: card }] },
    { answer: AFTER, toolUses: [] },
  ]
  on('turn.step', async function* (_$, e) {
    if (e.index === 1) {
      enter()
      await gate
    }
    return { turnId: e.turnId, index: e.index, ...steps[e.index]!, stopReason: 'end_turn' as const, usage: null }
  })
  await start($, on, [])
  await $.turn.start({ text: 'build it', turnId: 't1' })
  await step($, 't1', 0)
  const streaming = step($, 't1', 1)
  await entered
  const after = await $.ui.mount(message(AFTER))
  expect(await after.find(icon)).toBeUndefined()
  expect(await after.find(rule)).toBeUndefined()
  open()
  await streaming
  await after.unmount()
})
