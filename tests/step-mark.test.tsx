import type { On, SessionMessage } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { drawsAsMessage, isStep, markedIn, paired, placeOf, stepKey, stepTexts, toolSeen, windowClosed } from '../hooks/turns'
import { stored } from './rows'

const prompt = (text: string): SessionMessage => ({ role: 'user', text, toolUses: [] })
const results: SessionMessage = { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 'r1', text: 'ok', isError: false }] }
const step = (text: string): SessionMessage => ({ role: 'assistant', text, toolUses: [{ tool_use_id: 'r1', tool: 'Read', input: {} }] })
const say = (text: string): SessionMessage => ({ role: 'assistant', text, toolUses: [] })

const conversation = [
  prompt('fix the bug'),
  step('I\'ll read the file first:'),
  results,
  step(''),
  results,
  step('Found it, fixing:'),
  results,
  say('Fixed: the loop was off by one.'),
  prompt('thanks'),
  say('You\'re welcome.'),
]

test('a text with a tool call before it in its turn is a step, the answer included; one with none before it is not', () => {
  expect(stepTexts(conversation)).toEqual({ 'Found it, fixing:': true, 'Fixed: the loop was off by one.': true })
})

test('a turn that opens with tool calls and no text makes its first text a step', () => {
  expect(stepTexts([prompt('look'), step(''), results, say('Looked: all fine.')])).toEqual({ 'Looked: all fine.': true })
})

test('a text that is a step in one turn and not in another is never marked; a step in two turns stays one', () => {
  expect(stepTexts([
    prompt('run them'),
    step('Running the tests:'),
    results,
    step('One more look:'),
    results,
    say('Done.'),
    prompt('again'),
    step('Checking:'),
    results,
    step('One more look:'),
    results,
    say('All pass.'),
    prompt('ok'),
    say('Done.'),
  ])).toEqual({ 'One more look:': true, 'All pass.': true })
})

test('a turn window records whether a tool ran in it, and a row is a step when stored after that tool call', () => {
  const opened = { turnId: 't1', hasTool: false }
  const tooled = toolSeen(opened)
  expect(tooled).toEqual({ turnId: 't1', hasTool: true })
  expect(toolSeen(tooled)).toBe(tooled)
  expect(toolSeen(null)).toBeNull()
  expect(windowClosed(tooled, 't0')).toBe(tooled)
  expect(windowClosed(tooled, 't1')).toBeNull()
  expect(placeOf([], opened)).toBe('before-tool')
  expect(placeOf([], tooled)).toBe('after-tool')
  expect(placeOf([], null)).toBe('outside')
  expect(isStep('before-tool', { x: true }, 'x')).toBe(false)
  expect(isStep('after-tool', {}, 'x')).toBe(true)
  expect(isStep('outside', { x: true }, 'x')).toBe(true)
  expect(isStep('outside', { x: true }, 'y')).toBe(false)
})

test('a row stored while a continuing step is open continues it; a row with no mark is judged by its text alone, whatever opens later', () => {
  expect(stepKey('t1', 1)).toBe('t1:1')
  expect(placeOf([stepKey('t1', 1)], { turnId: 't1', hasTool: true })).toBe('continuing')
  expect(placeOf([], { turnId: 't1', hasTool: true })).toBe('after-tool')
  expect(isStep('continuing', { x: true }, 'x')).toBe(false)
  expect(isStep('earlier', { x: true }, 'x')).toBe(true)
  expect(isStep('earlier', {}, 'x')).toBe(false)
})

test('the marked rows keep the newest within the bound: a row marked again moves to the end, and the oldest, a left conversation\'s first, are let go', () => {
  const marks = ['left1', 'left2', 'a']
  expect(markedIn(marks, 'b', 4)).toEqual({ index: ['left1', 'left2', 'a', 'b'], evicted: [] })
  expect(markedIn(marks, 'b', 3)).toEqual({ index: ['left2', 'a', 'b'], evicted: ['left1'] })
  expect(markedIn(marks, 'b', 2)).toEqual({ index: ['a', 'b'], evicted: ['left1', 'left2'] })
  expect(markedIn(marks, 'left1', 3)).toEqual({ index: ['left2', 'a', 'left1'], evicted: [] })
})

test('a footer row and its turn end pair in either order, the second one writing the mark', () => {
  expect(paired({ kind: 'idle' }, { kind: 'row', row: 'f1' })).toEqual({ pair: { kind: 'row', row: 'f1' } })
  expect(paired({ kind: 'row', row: 'f1' }, { kind: 'ended', at: 5 })).toEqual({ pair: { kind: 'idle' }, mark: { row: 'f1', at: 5 } })
  expect(paired({ kind: 'idle' }, { kind: 'ended', at: 5 })).toEqual({ pair: { kind: 'ended', at: 5 } })
  expect(paired({ kind: 'ended', at: 5 }, { kind: 'row', row: 'f2' })).toEqual({ pair: { kind: 'idle' }, mark: { row: 'f2', at: 5 } })
})

test('a second footer row or a second turn end before its other half replaces the first, so only the newest half waits', () => {
  expect(paired({ kind: 'row', row: 'f1' }, { kind: 'row', row: 'f2' })).toEqual({ pair: { kind: 'row', row: 'f2' } })
  expect(paired({ kind: 'ended', at: 5 }, { kind: 'ended', at: 9 })).toEqual({ pair: { kind: 'ended', at: 9 } })
})

test('only rows that draw as a message are marked: a prompt, a delivery and a reply with text; no tool row, tool call, thinking or hidden row', () => {
  const text = [{ type: 'text' }]
  expect(drawsAsMessage('prompt', { type: 'user', content: text })).toBe(true)
  expect(drawsAsMessage('delivery', { type: 'user', content: text })).toBe(true)
  expect(drawsAsMessage('response', { type: 'assistant', content: text })).toBe(true)
  expect(drawsAsMessage('response', { type: 'assistant', content: [{ type: 'thinking' }, { type: 'text' }] })).toBe(true)
  expect(drawsAsMessage('prompt', { type: 'user', isMeta: true, content: text })).toBe(false)
  expect(drawsAsMessage('tool-result', { type: 'user', content: [{ type: 'tool_result' }] })).toBe(false)
  expect(drawsAsMessage('response', { type: 'assistant', content: [{ type: 'tool_use' }] })).toBe(false)
  expect(drawsAsMessage('response', { type: 'assistant', content: [{ type: 'thinking' }] })).toBe(false)
  expect(drawsAsMessage('notice', { type: 'system', content: text })).toBe(false)
  expect(drawsAsMessage('attachment', { type: 'attachment', content: text })).toBe(false)
})

const transcript = (on: On) => on('session.messages', () => ({ value: conversation }))

const start = async ($: Engine, on: On) => {
  const clock = mock.clock(on, { now: new Date(2026, 9, 26, 9, 30).getTime() })
  transcript(on)
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', async (_$, e) => ({ text: e.answer }))
  on('tool.call', () => ({ result: 'ok' }))
  mock.env(on, {})
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  return clock
}

const complete = ($: Engine, turnId: string) =>
  $.turn.complete({ answer: 'Fixed: the loop was off by one.', durationMs: 5000, isAborted: false, turnId, reason: 'answer' })

for (const surface of ['terminal', 'desktop'] as const) {
  const message = (text: string, props: { isFirstOfReply?: boolean; isSummary?: true } = {}) => ({
    plugin: 'prismantis',
    component: 'AssistantMessage' as const,
    props: { text, isFirstOfReply: false, ...props },
    viewport: { columns: 100, rows: 20 },
    surface,
  })
  const rule = { type: 'Text', text: /^─+$/ } as const
  const ask = (id: string) => ({
    plugin: 'prismantis',
    component: 'ToolUse' as const,
    props: { tool_use_id: id, tool: 'AskUserQuestion', input: { questions: [] }, isRunning: false, isErrored: false, isInterrupted: false },
    viewport: { columns: 100, rows: 20 },
    surface,
  })

  test(`stepMark on ${surface}: a row stored in a running turn gets its rule from the turn's tool calls, and keeps it when the turn ends`, { options: { stepMark: true } }, async ($, on) => {
    const clock = await start($, on)
    await $.turn.start({ text: 'fix the other loop', turnId: 't1' })
    await stored($, 'r1', 'Looking at it:')
    const opening = await $.ui.mount({ ...message('Looking at it:'), requestId: 'r1' })
    await clock.advance(1000)
    await $.tool.call({ tool: 'Read', file_path: '/tmp/a.ts' })
    await stored($, 'r2', 'Fixed it too.')
    const answer = await $.ui.mount({ ...message('Fixed it too.'), requestId: 'r2' })
    expect(await opening.find(rule)).toBeUndefined()
    expect((await answer.find(rule))?.props.dimColor).toBe(true)
    expect((await answer.find({ type: 'Text', text: /^Fixed it too\.$/ }))?.props.dimColor).toBeUndefined()
    await clock.advance(1000)
    await complete($, 't1')
    expect(await opening.find(rule)).toBeUndefined()
    expect(await answer.find(rule)).toBeTruthy()
    expect(await answer.find({ type: 'Text', text: /^━+$/ })).toBeUndefined()
    await opening.unmount()
    await answer.unmount()
  })

  test(`a subagent's tool call on ${surface} makes no step of the main turn's next row`, { options: { stepMark: true } }, async ($, on) => {
    const clock = await start($, on)
    await $.turn.start({ text: 'look around', turnId: 't1' })
    await $.tool.call({ tool: 'Read', file_path: '/tmp/a.ts', agentId: 'helper' })
    await clock.advance(1000)
    const ui = await $.ui.mount(message('Nothing there.'))
    expect(await ui.find(rule)).toBeUndefined()
    await ui.unmount()
  })

  test(`a row drawn on ${surface} outside any turn takes its mark from the transcript read at session start`, { options: { stepMark: true } }, async ($, on) => {
    await start($, on)
    const opening = await $.ui.mount(message('I\'ll read the file first:'))
    expect(await opening.find(rule)).toBeUndefined()
    await opening.unmount()
    const later = await $.ui.mount(message('Found it, fixing:'))
    expect(await later.find(rule)).toBeTruthy()
    await later.unmount()
    const answer = await $.ui.mount(message('Fixed: the loop was off by one.'))
    expect(await answer.find(rule)).toBeTruthy()
    await answer.unmount()
  })

  test(`a row drawn on ${surface} before a turn starts keeps its mark through that turn`, { options: { stepMark: true } }, async ($, on) => {
    const clock = await start($, on)
    const ui = await $.ui.mount(message('Found it, fixing:'))
    await clock.advance(1000)
    await $.turn.start({ text: 'and the other loop?', turnId: 't1' })
    await $.tool.call({ tool: 'Read', file_path: '/tmp/a.ts' })
    expect(await ui.find(rule)).toBeTruthy()
    await complete($, 't1')
    expect(await ui.find(rule)).toBeTruthy()
    await ui.unmount()
  })

  test(`a summary row on ${surface} is always a step: ruled and dimmed, live too`, { options: { stepMark: true } }, async ($, on) => {
    await start($, on)
    await $.turn.start({ text: 'think first', turnId: 't1' })
    const summary = await $.ui.mount(message('Weighing the glyphs, picking a thin rule.', { isSummary: true }))
    expect(await summary.find(rule)).toBeTruthy()
    expect((await summary.find({ type: 'Text', text: /^Weighing the glyphs/ }))?.props.dimColor).toBe(true)
    await summary.unmount()
  })

  test(`the rule on ${surface} sits on its own line above the message, so the bullet stays on the text`, { options: { stepMark: true } }, async ($, on) => {
    await start($, on)
    const ui = await $.ui.mount(message('Fixed: the loop was off by one.', { isFirstOfReply: true }))
    const texts = (await ui.findAll({ type: 'Text' })).map(node => node.text ?? '')
    expect(texts.indexOf('●')).toBeGreaterThan(texts.findIndex(text => /^─+$/.test(text)))
    await ui.unmount()
  })

  test(`stepMark off on ${surface}, the default, leaves every message as it was`, async ($, on) => {
    const clock = await start($, on)
    await $.turn.start({ text: 'fix it', turnId: 't1' })
    await $.tool.call({ tool: 'Read', file_path: '/tmp/a.ts' })
    await clock.advance(1000)
    const step = await $.ui.mount(message('Found it, fixing:'))
    expect(await step.find(rule)).toBeUndefined()
    await step.unmount()
    const summary = await $.ui.mount(message('Weighing the glyphs.', { isSummary: true }))
    expect(await summary.find(rule)).toBeUndefined()
    expect((await summary.find({ type: 'Text', text: /^Weighing the glyphs/ }))?.props.dimColor).toBeUndefined()
    await summary.unmount()
  })

  test(`stepMark on ${surface} draws a thin rule above a question row with askAlign left`, { options: { stepMark: true } }, async ($, on) => {
    await start($, on)
    const left = await $.ui.mount(ask('q-1'))
    expect((await left.find(rule))?.props.dimColor).toBe(true)
    await left.unmount()
  })

  test(`stepMark on ${surface} draws no rule above a question row with askAlign right, which sits with the tool rows`, { options: { stepMark: true, askAlign: 'right' } }, async ($, on) => {
    await start($, on)
    const ui = await $.ui.mount(ask('q-2'))
    expect(await ui.find(rule)).toBeUndefined()
    await ui.unmount()
  })

  test(`stepMark off on ${surface} draws no rule above a question row`, async ($, on) => {
    await start($, on)
    const ui = await $.ui.mount(ask('q-3'))
    expect(await ui.find(rule)).toBeUndefined()
    await ui.unmount()
  })
}
