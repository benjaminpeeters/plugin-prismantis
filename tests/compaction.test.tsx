import { expect, mock, test } from 'claude-code/testing'
import type { On, SessionCompactInput, SessionMessage } from 'claude-code'

import { COMPACT_GUIDANCE, COMPACT_STEPS, NOTHING_TO_COMPACT, PIN_HEADER, RESUME_PROMPT, cutPastes, isTyped, keptMessages, pinnedMessages, withGuidance } from '../hooks/compaction'

const user = (text: string): SessionMessage => ({ role: 'user', text, toolUses: [] })
const assistant = (text: string): SessionMessage => ({ role: 'assistant', text, toolUses: [] })
const SUMMARY = assistant('the summary')

const engine = (on: On) => {
  const clock = mock.clock(on)
  const session = mock.session(on)
  const seen: SessionCompactInput[] = []
  const prompts: string[] = []
  on('session.compact', (_, e) => {
    seen.push(e)
    return { messages: [SUMMARY] }
  })
  on('prompt.submit', (_, e) => {
    prompts.push(e.text)
    return { text: e.text, context: e.context }
  })
  const kept = () => session.appended().map(row => JSON.stringify(row.message))
  return { seen, prompts, kept, settle: clock.settle }
}

const compact = (trigger: SessionCompactInput['trigger'], messages: SessionMessage[], instructions?: string, agentId?: string): SessionCompactInput =>
  ({ trigger, messages, ...(instructions === undefined ? {} : { instructions }), ...(agentId === undefined ? {} : { agentId }) })

test('only messages the user typed count, not frames, tool results or notices', () => {
  expect(isTyped({ role: 'user', text: 'please keep the old layout' })).toBe(true)
  expect(isTyped({ role: 'assistant', text: 'please keep the old layout' })).toBe(false)
  expect(isTyped({ role: 'user', text: 'output', toolResults: [{}] as never })).toBe(false)
  for (const frame of [
    '<task-notification> <task-id>b2</task-id>',
    '<system-reminder>x</system-reminder>',
    '<local-command-caveat>The command below</local-command-caveat>',
    '<command-name>/compact</command-name>',
    'Base directory for this skill: /x',
    '(Re-invocation of /versioning:pre-commit)',
    'This session is being continued from a previous conversation that ran out of context.',
    'Another Claude session sent a message: <x>',
    '[Request interrupted by user for tool use]',
    'The compact-spike plugin sent a message:\nSPIKE check',
    `${PIN_HEADER}\n\n› old`,
    PIN_HEADER.replace('2000', '4000'),
  ]) expect(isTyped({ role: 'user', text: frame })).toBe(false)
})

test('a pasted block is cut to a line count, the words around it stay, whatever its id', () => {
  expect(cutPastes('see <pasted_content id="">\na\nb\n</pasted_content id=""> here')).toBe('see [pasted: 2 lines cut] here')
  const text = 'look at this:\n\n<pasted_content id="d06a">\none\ntwo\nthree\n</pasted_content id="d06a">\n\nwhy?'
  expect(cutPastes(text)).toBe('look at this:\n\n[pasted: 3 lines cut]\n\nwhy?')
})

test('pinned messages are newest first, replies under three words skipped, under the header', () => {
  const pinned = pinnedMessages([user('first we keep the column layout'), assistant('ok'), user('yes'), user('then add the second\nline too')])
  expect(pinned).toBe([PIN_HEADER, '', '› then add the second\n  line too', '› first we keep the column layout'].join('\n'))
})

test('pinned messages stop at the 8000-character budget, and one message alone over it is cut', () => {
  const older = `the older one ${'a'.repeat(4000)}`
  const newest = `the newest one ${'b'.repeat(4000)}`
  expect(pinnedMessages([user(older), user(newest)])).toBe([PIN_HEADER, '', `› ${newest}`].join('\n'))
  const long = `one two three ${'c'.repeat(9000)}`
  expect(pinnedMessages([user(long)])).toBe([PIN_HEADER, '', `› one two three ${'c'.repeat(7983)}…`].join('\n'))
  expect(pinnedMessages([user('yes'), assistant('a reply with many words')])).toBeUndefined()
})

test('a cut never splits a character made of two code units', () => {
  const pinned = pinnedMessages([user(`one two three ${'c'.repeat(7982)}😀${'d'.repeat(2000)}`)])
  expect(pinned).toBe([PIN_HEADER, '', `› one two three ${'c'.repeat(7982)}😀…`].join('\n'))
})

test('a message that is a paste with fewer than three words of its own is not pinned', () => {
  const paste = '<pasted_content id="p1">\nline one\nline two\n</pasted_content id="p1">'
  expect(pinnedMessages([user(paste)])).toBeUndefined()
  expect(pinnedMessages([user(`ok ${paste}`)])).toBeUndefined()
  expect(pinnedMessages([user(`look at this ${paste}`)])).toBe([PIN_HEADER, '', '› look at this [pasted: 2 lines cut]'].join('\n'))
})

test('the entries of an earlier pinned block come after the newer messages', () => {
  const earlier = [PIN_HEADER, '', '› the newest of before\n  second line', '› the oldest of before'].join('\n')
  const pinned = pinnedMessages([user(earlier), SUMMARY, user('a message after that compaction')])
  expect(pinned).toBe([PIN_HEADER, '', '› a message after that compaction', '› the newest of before\n  second line', '› the oldest of before'].join('\n'))
})

test('a message without spaces counts its Chinese or Japanese characters as words', () => {
  expect(pinnedMessages([user('继续下一步')])).toBe([PIN_HEADER, '', '› 继续下一步'].join('\n'))
  expect(pinnedMessages([user('次のステップへ')])).toBe([PIN_HEADER, '', '› 次のステップへ'].join('\n'))
  expect(pinnedMessages([user('好的')])).toBeUndefined()
})

test('an earlier kept block is known by its first line alone, whatever budget it names', () => {
  const earlier = [PIN_HEADER.replace('2000', '4000'), '', '› kept under another budget'].join('\n')
  expect(pinnedMessages([user(earlier)])).toBe([PIN_HEADER, '', '› kept under another budget'].join('\n'))
})

test('only a header followed by at least one entry is a kept block', () => {
  expect(keptMessages(PIN_HEADER)).toBeUndefined()
  expect(keptMessages(`${PIN_HEADER}\n\nno entry here`)).toBeUndefined()
  expect(keptMessages(`${PIN_HEADER}\n\n› one\n› two\n  second line`)).toEqual(['› one', '› two\n  second line'])
})

test('messages Claude Code keeps whole after the summary are not pinned a second time', async ($, on) => {
  on('session.compact', (_, e) => ({ messages: [SUMMARY, ...e.messages.slice(-1)] }))
  const older = { ...user('keep the column layout please'), handle: 'h1' }
  const latest = { ...user('now draw the kept line dim'), handle: 'h2' }
  const result = await $.session.compact(compact('auto', [older, assistant('done'), latest]))
  expect(result.messages?.map(m => m.text)).toEqual(['the summary', 'now draw the kept line dim', `${PIN_HEADER}\n\n› keep the column layout please`])
})

test('each compaction trigger has its own steps: plugin ones pin but do not ask, precompute does neither', () => {
  expect(COMPACT_STEPS).toEqual({ manual: { pin: true, resume: true }, auto: { pin: true, resume: false }, plugin: { pin: true, resume: false }, precompute: { pin: false, resume: false } })
})

test('the guidance follows the user\'s own instructions', () => {
  expect(withGuidance(undefined)).toBe(COMPACT_GUIDANCE)
  expect(withGuidance('  keep the word lilac ')).toBe(`keep the word lilac\n\n${COMPACT_GUIDANCE}`)
})

test('a manual compaction gets the guidance, the pinned messages after the summary, and the resume prompt', async ($, on) => {
  const { seen, prompts, kept, settle } = engine(on)
  const result = await $.session.compact(compact('manual', [user('keep the column layout please'), assistant('done')], 'keep lilac'))
  await settle()
  expect(seen.map(e => e.instructions)).toEqual([`keep lilac\n\n${COMPACT_GUIDANCE}`])
  expect(result.messages?.map(m => [m.role, m.text])).toEqual([['assistant', 'the summary'], ['user', `${PIN_HEADER}\n\n› keep the column layout please`]])
  expect(kept()).toEqual([])
  expect(prompts).toEqual([RESUME_PROMPT])
})

test('a compaction of an empty session is skipped without calling the engine, which refuses empty messages', async ($, on) => {
  const { seen, prompts, settle } = engine(on)
  const result = await $.session.compact(compact('manual', []))
  await settle()
  expect(result).toEqual({ skip: NOTHING_TO_COMPACT })
  expect(seen).toEqual([])
  expect(prompts).toEqual([])
})

test('an automatic compaction gets the guidance and the pinned messages but no resume prompt', async ($, on) => {
  const { seen, prompts, settle } = engine(on)
  const result = await $.session.compact(compact('auto', [user('keep the column layout please')]))
  await settle()
  expect(seen.map(e => e.instructions)).toEqual([COMPACT_GUIDANCE])
  expect(result.messages).toHaveLength(2)
  expect(prompts).toEqual([])
})

test('a precompute gets the guidance only, and a subagent\'s compaction is left alone', async ($, on) => {
  const { seen, prompts, kept, settle } = engine(on)
  const pre = await $.session.compact(compact('precompute', [user('keep the column layout please')]))
  const sub = await $.session.compact(compact('auto', [user('keep the column layout please')], 'theirs', 'agent-1'))
  await settle()
  expect(seen.map(e => e.instructions)).toEqual([COMPACT_GUIDANCE, 'theirs'])
  expect(pre.messages).toEqual([SUMMARY])
  expect(sub.messages).toEqual([SUMMARY])
  expect(kept()).toEqual([])
  expect(prompts).toEqual([])
})

test('a skipped compaction stays skipped, with no resume prompt', async ($, on) => {
  const clock = mock.clock(on)
  const prompts: string[] = []
  on('session.compact', () => ({ skip: 'blocked' }))
  on('prompt.submit', (_, e) => {
    prompts.push(e.text)
    return { text: e.text, context: e.context }
  })
  const result = await $.session.compact(compact('manual', [user('keep the column layout please')]))
  await clock.settle()
  expect(result.skip).toBe('blocked')
  expect(prompts).toEqual([])
})

test('compaction off leaves compaction to Claude Code', { options: { compaction: false } }, async ($, on) => {
  const { seen, prompts, kept, settle } = engine(on)
  const result = await $.session.compact(compact('manual', [user('keep the column layout please')], 'keep lilac'))
  await settle()
  expect(seen.map(e => e.instructions)).toEqual(['keep lilac'])
  expect(result.messages).toEqual([SUMMARY])
  expect(kept()).toEqual([])
  expect(prompts).toEqual([])
})

for (const surface of ['terminal', 'desktop'] as const) {
  const view = { plugin: 'prismantis', viewport: { columns: 100, rows: 40 }, surface }
  const kept = [PIN_HEADER, '', '› the newest one\n  second line', '› the oldest one'].join('\n')

  test(`the kept messages draw as one dim line with a show button, not as a typed prompt, on ${surface}`, async $ => {
    const ui = await $.ui.mount({ ...view, component: 'UserMessage', props: { text: kept, origin: { kind: 'unclassified' }, isExpanded: false } })
    const line = await ui.find({ type: 'Text', text: /prismantis keeps 2 of your messages/ })
    expect(line?.text).toBe('⚲ prismantis keeps 2 of your messages across this compaction')
    expect(line?.props.dimColor).toBe(true)
    expect(await ui.find({ type: 'Text', text: /the newest one/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /verbatim, newest first/ })).toBeUndefined()
    await ui.press({ key: 'kept' })
    expect((await ui.find({ type: 'Text', text: /^› the newest one/ }))?.text).toBe('› the newest one\n  second line')
    expect(await ui.find({ type: 'Text', text: /^› the oldest one$/ })).toBeTruthy()
    await ui.unmount()
  })
}
