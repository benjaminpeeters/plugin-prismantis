import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { handoffReminder, reminderOf, reminderTopic, scanReply } from '../hooks/handoff-check'
import { REFUSED_SAMPLE, setupParts, setupSteps, setupText } from '../hooks/help'
import { PRESET_NAMES } from '../hooks/presets'
import { NEXT_NOTE, REMIND_RESULT, REMIND_TOOL, STAND_IN_LABEL, cutLine, readReminderRow, readRemindInput, remindCallId, reminderWords } from '../hooks/reminder'
import { resolveStyle } from '../hooks/theme'
import { DECIDED } from '../hooks/trials'
import { labelled } from './buttons'
import { DEFAULTS } from './manifest-defaults'

const REPLY = ['```handoff', 'CLAUDE: ! xdg-open /tmp/x.pdf', '  # opens the PDF', '```'].join('\n')

const reminder = reminderOf([], scanReply(REPLY).problems)
if (reminder === undefined) throw new Error('the sample reply must draw a reminder')
const FULL = handoffReminder(reminder)
const TOPIC = reminderTopic(reminder)

test('handoffReminder takes inline, next or prompt and handoffReminderFold disclosure, button or preview, inline and disclosure by default; anything else fails naming the option', () => {
  expect(resolveStyle(DEFAULTS).handoffReminder).toBe('inline')
  expect(resolveStyle(DEFAULTS).handoffReminderFold).toBe('disclosure')
  for (const value of ['inline', 'next', 'prompt']) expect(resolveStyle({ ...DEFAULTS, handoffReminder: value }).handoffReminder).toBe(value)
  for (const value of ['disclosure', 'button', 'preview']) expect(resolveStyle({ ...DEFAULTS, handoffReminderFold: value }).handoffReminderFold).toBe(value)
  for (const value of ['', 'band', 'Inline', true]) expect(() => resolveStyle({ ...DEFAULTS, handoffReminder: value })).toThrow(/handoffReminder must be one of inline, next, prompt/)
  for (const value of ['', 'mark', true]) expect(() => resolveStyle({ ...DEFAULTS, handoffReminderFold: value })).toThrow(/handoffReminderFold must be one of disclosure, button, preview/)
})

test('the picks of the reminder trial are decided: handoffReminder inline, handoffReminderFold disclosure, the mark ◈ and the prompt text', () => {
  for (const [variable, pick] of [['handoffReminder', 'inline'], ['handoffReminderFold', 'disclosure'], ['reminderMark', '◈'], ['reminderPrompt', 'mark + topic']] as const) {
    expect(DECIDED.some(d => d.feature === 'reminder' && d.variable === variable && d.pick === pick)).toBe(true)
  }
})

test('the reminder call reads its topic and words, has none while its input still streams, and refuses words that are not text', () => {
  for (const partial of [{}, { topic: 'fix' }, { topic: 'fix', words: '' }, { topic: '', words: 'prism' }, { words: FULL }]) expect(readRemindInput(partial)).toBeUndefined()
  expect(readRemindInput({ topic: TOPIC, words: FULL })).toEqual({ topic: TOPIC, words: FULL })
  expect(() => readRemindInput({ topic: TOPIC, words: 3 })).toThrow("The prismantis reminder call's topic and words are not text")
  expect(() => readRemindInput({ topic: 3 })).toThrow("The prismantis reminder call's topic and words are not text")
  expect(() => readRemindInput('x')).toThrow("The prismantis reminder call's input is not an object")
  expect(remindCallId('a1-b2', 3)).toBe('toolu_remind_a1b2_3')
})

test('a kept reminder row reads its words and topic and refuses a row without them', () => {
  expect(readReminderRow({ text: FULL, data: { topic: TOPIC } })).toEqual({ topic: TOPIC, words: FULL })
  expect(() => readReminderRow({ data: { topic: TOPIC } })).toThrow('The prismantis reminder row has no text to draw')
  expect(() => readReminderRow({ text: FULL, data: {} })).toThrow("The prismantis reminder row's data is not { topic }")
})

test('a reminder gives its topic and words in one place, and the preview line is cut to the columns by width', () => {
  expect(reminderWords(reminder)).toEqual({ topic: TOPIC, words: FULL })
  expect(cutLine('名前を変えてください', 7)).toBe('名前を…')
  expect(cutLine('a  b\nc', 10)).toBe('a b c')
  expect(cutLine('abcdefghijkl', 5)).toBe('abcd…')
  expect(() => cutLine('abc', 1)).toThrow('A folded reminder needs at least 2 columns, got 1')
})

const start = async ($: Engine, on: On) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 25, 9, 30).getTime() })
  const session = mock.session(on)
  on('session.messages', () => ({ value: [] }))
  on('command.list', () => ({ value: [] }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', async (_$, e) => ({ text: e.answer }))
  on('turn.step', async function* (_$, e) {
    yield { kind: 'text', index: 0, text: REPLY }
    yield { kind: 'stop', stopReason: 'end_turn', usage: null }
    return { turnId: e.turnId, index: e.index, answer: REPLY, toolUses: [], stopReason: 'end_turn' as const, usage: null }
  })
  const registered: string[] = []
  on('tool.register', (_$, e) => {
    registered.push(e.name)
    return { value: { tool: `mcp__prismantis__${e.name}` } }
  })
  const prompts: { text: string; context: readonly string[] }[] = []
  const drops = new Set<string>()
  const hangs = new Set<string>()
  let typed = 0
  on('prompt.submit', async (_$, e) => {
    prompts.push({ text: e.text, context: e.context ?? [] })
    if (drops.has(e.text)) return { drop: 'refused in this test' }
    if (hangs.has(e.text)) return new Promise<never>(() => undefined)
    if (e.origin.kind === 'composer' && e.turnId === undefined) await $.turn.start({ text: e.text, turnId: `typed${++typed}` })
    return { text: e.text, context: e.context }
  })
  const toasts: string[] = []
  on('ui.toast', (_$, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  mock.env(on, {})
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  const rows = () => session.appended().map(row => row.message).filter(message => 'name' in message && message.name === 'prismantis.reminder')
  return { prompts, rows, toasts, registered, drops, hangs, settle: clock.settle }
}

const CALL_PROPS = { tool_use_id: 'toolu_remind_t1_0', tool: REMIND_TOOL, input: { topic: TOPIC, words: FULL }, isRunning: false, isErrored: false, isInterrupted: false, isExpanded: false }

const step = async ($: Engine, turnId: string, index: number) => {
  const stream = $.turn.step({ turnId, index, model: 'claude', messageCount: 1 })
  const chunks: unknown[] = []
  for (;;) {
    const pulled = await stream.next()
    if (pulled.done) return { chunks, result: pulled.value }
    chunks.push(pulled.value)
  }
}

const turn = async ($: Engine, turnId: string, text: string) => {
  await $.turn.start({ text, turnId })
  await $.turn.complete({ answer: REPLY, durationMs: 1000, isAborted: false, turnId, reason: 'answer' })
}

test('inline, the default: the response that ends in a refused block gets a prismantis remind call instead of ending, nothing is sent as a prompt, and the reply to it is not checked', async ($, on) => {
  const { prompts, rows, toasts, registered, settle } = await start($, on)
  expect(registered).toContain('remind')
  await $.turn.start({ text: 'open it', turnId: 't1' })
  const first = await step($, 't1', 0)
  const input = { topic: TOPIC, words: FULL }
  expect(first.chunks).toContainEqual({ kind: 'tool', index: 1, id: 'toolu_remind_t1_0', name: REMIND_TOOL })
  expect(first.chunks).toContainEqual({ kind: 'input', index: 1, json: JSON.stringify(input) })
  expect(first.chunks.at(-1)).toMatchObject({ kind: 'stop', stopReason: 'tool_use' })
  expect(first.result).toMatchObject({ stopReason: 'tool_use', toolUses: [{ name: REMIND_TOOL, input }] })
  expect((await $.tool.call({ tool: REMIND_TOOL, tool_use_id: 'toolu_remind_t1_0', ...input })).result).toBe(REMIND_RESULT)
  const again = await step($, 't1', 1)
  expect(again.result.stopReason).toBe('end_turn')
  await $.turn.complete({ answer: REPLY, durationMs: 1000, isAborted: false, turnId: 't1', reason: 'answer' })
  await settle()
  expect(prompts).toEqual([])
  expect(rows()).toEqual([])
  expect(toasts.filter(t => t.includes('remind'))).toEqual([])
})

test('a subagent\'s response gets no remind call', async ($, on) => {
  await start($, on)
  const stream = $.turn.step({ turnId: 'a1', index: 0, model: 'claude', messageCount: 1, agentId: 'agent-1' })
  const chunks: unknown[] = []
  for await (const chunk of stream) chunks.push(chunk)
  expect(chunks.some(c => (c as { kind: string }).kind === 'tool')).toBe(false)
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`the remind call draws as one folded line that opens to the exact words and folds again (${surface})`, async ($, on) => {
    await start($, on)
    const ui = await $.ui.mount({ plugin: 'prismantis', surface, component: 'ToolUse', props: CALL_PROPS, viewport: { columns: 120, rows: 40 } } as never)
    expect(await ui.find({ text: /^◈ ▸ prismantis reminder: fix its handoff block$/ })).toBeTruthy()
    expect(await ui.find({ text: FULL })).toBeFalsy()
    expect(await labelled(ui, 'show the instructions prismantis sent Claude')).toBeTruthy()
    await ui.press({ key: 'reminder.fold.rows' })
    expect(await ui.find({ text: FULL })).toBeTruthy()
    expect(await ui.find({ text: /^◈ ▾ prismantis reminder: fix its handoff block$/ })).toBeTruthy()
    await ui.press({ key: 'reminder.fold.rows' })
    expect(await ui.find({ text: FULL })).toBeFalsy()
    await ui.unmount()
  })
}

test('preview: the folded line starts the instructions, cut at the edge', { options: { handoffReminderFold: 'preview' } }, async ($, on) => {
  await start($, on)
  const ui = await $.ui.mount({ plugin: 'prismantis', surface: 'terminal', component: 'ToolUse', props: CALL_PROPS, viewport: { columns: 64, rows: 40 } } as never)
  const head = await ui.find({ text: /^◈ ▸ prismantis: your last reply/ })
  expect(head?.text).toMatch(/…$/)
  expect(head?.text.length).toBeLessThanOrEqual(64)
  await ui.unmount()
})

test('button: the line names the reminder and a show button opens it', { options: { handoffReminderFold: 'button' } }, async ($, on) => {
  await start($, on)
  const ui = await $.ui.mount({ plugin: 'prismantis', surface: 'terminal', component: 'ToolUse', props: CALL_PROPS, viewport: { columns: 120, rows: 40 } } as never)
  expect(await ui.find({ text: /^◈ prismantis reminder to Claude$/ })).toBeTruthy()
  await ui.press({ key: 'reminder.fold' })
  expect(await ui.find({ text: FULL })).toBeTruthy()
  await ui.unmount()
})

const complete = ($: Engine, turnId: string) => $.turn.complete({ answer: REPLY, durationMs: 1000, isAborted: false, turnId, reason: 'answer' })

test('next: nothing is sent, the folded row holds the words, the next typed message carries them once, and only that message\'s turn is exempt', { options: { handoffReminder: 'next' } }, async ($, on) => {
  const { prompts, rows, registered, settle } = await start($, on)
  expect(registered).not.toContain('remind')
  await turn($, 't1', 'open it')
  await settle()
  expect(prompts).toEqual([])
  expect(rows()).toEqual([{ type: 'system', name: 'prismantis.reminder', content: [{ type: 'text', text: FULL }], data: { topic: TOPIC } }])
  await $.prompt.submit({ text: 'ok', wait: false, origin: { kind: 'composer' } })
  await complete($, 'typed1')
  await settle()
  expect(rows()).toHaveLength(1)
  await $.prompt.submit({ text: 'ok', wait: false, origin: { kind: 'composer' } })
  await complete($, 'typed2')
  await settle()
  expect(prompts.map(p => p.text)).toEqual(['ok', 'ok'])
  expect(prompts[0]!.context).toContain(FULL)
  expect(prompts[1]!.context).not.toContain(FULL)
  expect(rows()).toHaveLength(2)
})

test('next: a typed message a hook refuses keeps the words for the next one and exempts no turn', { options: { handoffReminder: 'next' } }, async ($, on) => {
  const { prompts, rows, drops, settle } = await start($, on)
  await turn($, 't1', 'open it')
  await settle()
  drops.add('ok')
  await $.prompt.submit({ text: 'ok', wait: false, origin: { kind: 'composer' } })
  await $.prompt.submit({ text: 'go on', wait: false, origin: { kind: 'composer' } })
  await complete($, 'typed1')
  await settle()
  expect(prompts.map(p => p.text)).toEqual(['ok', 'go on'])
  expect(prompts[0]!.context).toContain(FULL)
  expect(prompts[1]!.context).toContain(FULL)
  expect(rows()).toHaveLength(1)
  await $.prompt.submit({ text: 'ok then', wait: false, origin: { kind: 'composer' } })
  await complete($, 'typed2')
  await settle()
  expect(prompts[2]!.context).not.toContain(FULL)
  expect(rows()).toHaveLength(2)
})

test('next: every waiting reminder rides on the next typed message, and all leave the queue once it entered', { options: { handoffReminder: 'next' } }, async ($, on) => {
  const { prompts, rows, settle } = await start($, on)
  await turn($, 't1', 'open it')
  await turn($, 't2', 'and this')
  await settle()
  expect(rows()).toHaveLength(2)
  await $.prompt.submit({ text: 'ok', wait: false, origin: { kind: 'composer' } })
  await complete($, 'typed1')
  await $.prompt.submit({ text: 'next', wait: false, origin: { kind: 'composer' } })
  await settle()
  expect(prompts[0]!.context.filter(block => block === FULL)).toHaveLength(2)
  expect(prompts[1]!.context).not.toContain(FULL)
})

test('next: a carried prompt left in the state, as when a reload cuts its submit short, never exempts a turn of another text', { options: { handoffReminder: 'next' } }, async ($, on) => {
  const { rows, hangs, settle } = await start($, on)
  await turn($, 't1', 'open it')
  await settle()
  hangs.add('cut short')
  void $.prompt.submit({ text: 'cut short', wait: false, origin: { kind: 'composer' } })
  await settle()
  await turn($, 't2', 'something else')
  await settle()
  expect(rows()).toHaveLength(2)
})

test('next: a message typed over a running turn or a slash command does not take the words', { options: { handoffReminder: 'next' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'open it')
  await settle()
  await $.prompt.submit({ text: 'meanwhile', wait: false, origin: { kind: 'composer' }, turnId: 't1' } as never)
  await $.prompt.submit({ text: 'and then', wait: false, origin: { kind: 'composer' } })
  expect(prompts[0]!.context).not.toContain(FULL)
  expect(prompts[1]!.context).toContain(FULL)
})

test('prompt: the whole reminder is sent as a prompt in prismantis\'s name, with no row', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, rows, settle } = await start($, on)
  await turn($, 't1', 'open it')
  await settle()
  expect(prompts.map(p => p.text)).toEqual([FULL])
  expect(rows()).toEqual([])
})

test('/prismantis setup reminders and reminder-fold draw each style of the reminder for the sample refused block', async $ => {
  const steps = setupSteps(PRESET_NAMES)
  expect(steps.find(s => s.key === 'handoffReminder')).toMatchObject({ name: 'reminders', options: ['inline', 'next', 'prompt'] })
  expect(steps.find(s => s.key === 'handoffReminderFold')).toMatchObject({ name: 'reminder-fold', options: ['disclosure', 'button', 'preview'] })
  const sample = reminderOf([], scanReply(REFUSED_SAMPLE).problems)
  if (sample === undefined) throw new Error('the setup sample must draw a reminder')
  const draw = async (key: 'handoffReminder' | 'handoffReminderFold', args: string) => {
    const text = setupText(setupParts(PRESET_NAMES, steps.findIndex(step => step.key === key)))
    return $.ui.mount({ plugin: 'prismantis', surface: 'terminal', component: 'CommandOutput', props: { command: 'prismantis', args, text, isErrored: false }, viewport: { columns: 160, rows: 200 } })
  }
  const places = await draw('handoffReminder', 'setup reminders')
  expect(await places.findAll({ type: 'Text', text: /^◈ ▸ prismantis reminder: fix its handoff block$/ })).toHaveLength(2)
  expect(await places.find({ type: 'Text', text: NEXT_NOTE })).toBeTruthy()
  expect(await places.find({ type: 'Text', text: STAND_IN_LABEL })).toBeTruthy()
  expect(await places.find({ type: 'Text', text: handoffReminder(sample) })).toBeTruthy()
  await places.unmount()
  const folds = await draw('handoffReminderFold', 'setup reminder-fold')
  expect(await folds.find({ type: 'Text', text: /^◈ ▸ prismantis reminder: fix its handoff block$/ })).toBeTruthy()
  expect(await folds.find({ type: 'Text', text: /^◈ prismantis reminder to Claude$/ })).toBeTruthy()
  expect(await folds.find({ type: 'Text', text: /^◈ ▸ prismantis: your last reply/ })).toBeTruthy()
  await folds.unmount()
})
