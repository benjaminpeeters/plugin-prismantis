import type { SessionMessage } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { ANSWER_TOOL, NOTHING_DONE, NO_MARKS, RECEIVED_ROW, allWaiting, answersFrom, receivedFrom, receivedRow, broughtBack, closedIds, isSetDone, matchedItems, openTests, questionNote, questionsIn, setName, toolAnswer, toolResolve, unknownItem, waitingCommands, withAsked, withCopied, withDismissed, withRetired } from '../hooks/open-items'
import type { Asks } from '../hooks/open-items'
import { STEPS_TOOL } from '../hooks/steps'
import type { ShellRun } from '../types'

const prompt = (text: string): SessionMessage => ({ role: 'user', text, toolUses: [] })
const results = (id: string, isError = false): SessionMessage => ({ role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: id, text: 'ok', isError }] })
const call = (id: string, tool: string, input: Record<string, unknown>, text = ''): SessionMessage => ({ role: 'assistant', text, toolUses: [{ tool_use_id: id, tool, input }] })
const card = (command: string, kind: 'claude' | 'terminal') => ({ entries: [{ kind, where: kind === 'claude' ? 'here' : 'any terminal', command, purpose: 'A step of the work' }] })
const answer = (question: string, summary: string) => ({ question, summary })
const asks = (asked: readonly string[]): Asks => ({ asked, received: [], stamps: {} })

test('the answer tool takes a question and a one-line summary of at most 60 characters, and refuses anything else with the reason', () => {
  expect(toolAnswer(answer('what is accent?', "the theme's orange accent colour"))).toEqual({ ok: true, answer: answer('what is accent?', "the theme's orange accent colour") })
  expect(toolAnswer({ question: 'q?' })).toEqual({ ok: false, problems: ['summary is missing or empty'] })
  expect(toolAnswer(answer('q?', 'x'.repeat(61)))).toEqual({ ok: false, problems: ['answer.summary has 61 characters, over 60: shorten it, the full answer goes in your reply'] })
  expect(toolAnswer(answer('q?', 'two\nlines'))).toMatchObject({ ok: false, problems: ['answer.summary is more than one line: keep it to one, the full answer goes in your reply'] })
  expect(toolAnswer({ ...answer('q?', 'a'), extra: 1 })).toEqual({ ok: false, problems: ['extra is not a field (use question, summary)'] })
})

test('only a paragraph the user ends with two or more question marks is tracked, the whole paragraph, each ?? shown as one ?', () => {
  expect(questionsIn('what is accent??')).toEqual(['what is accent?'])
  expect(questionsIn('what is accent???')).toEqual(['what is accent?'])
  expect(questionsIn('アクセントは何？？')).toEqual(['アクセントは何?'])
  expect(questionsIn('what does "accent" mean??')).toEqual(['what does "accent" mean?'])
  expect(questionsIn('and the lines (the purple ones)??')).toEqual(['and the lines (the purple ones)?'])
  expect(questionsIn('what is accent? Is it orange?')).toEqual([])
  expect(questionsIn('why?? and fix the band')).toEqual([])
  expect(questionsIn('Test #26: 1 ✓\nWhy does it fold?? Is it fast?')).toEqual([])
  expect(questionsIn('The band folds at ten. Why ten? Is it the height?\nOr a fixed limit??')).toEqual(['The band folds at ten. Why ten? Is it the height? Or a fixed limit?'])
  expect(questionsIn('First, why fold??\n\nAnd the colours: why pink??\n\nfix the rest')).toEqual(['First, why fold?', 'And the colours: why pink?'])
  expect(questionsIn('Test #26: 1 ✓\n\nWhy does it fold??')).toEqual(['Why does it fold?'])
})

test('?? after a space, mid-word or inside code is not a tracked question', () => {
  expect(questionsIn('a ?? b')).toEqual([])
  expect(questionsIn('git status says ?? notes.md')).toEqual([])
  expect(questionsIn('the a??b case')).toEqual([])
  expect(questionsIn('run `x ?? y`')).toEqual([])
  expect(questionsIn('see `const a = b ?? c??`')).toEqual([])
  expect(questionsIn('```ts\nconst why = a ?? b??\n```\nthat is all')).toEqual([])
  expect(questionsIn('why this??\n```ts\nconst a = b ?? c\n```')).toEqual(['why this?'])
  expect(questionsIn('what does `a ?? b` return??')).toEqual(['what does `a ?? b` return?'])
})

test('the note names the ?? questions of a prompt; a prompt with none has no question to note', () => {
  expect(questionsIn('rename the option. why?? and what about tables??')).toEqual(['rename the option. why? and what about tables?'])
  expect(questionNote(['what is accent?'])).toContain('this paragraph with ?? to keep track of the answer, each paragraph one question: "what is accent?". For each, call the answer tool once')
  expect(questionNote(['why?', 'and what about tables?'])).toContain('these paragraphs with ?? to keep track of the answer, each paragraph one question: "why?", "and what about tables?". For each, call the answer tool once')
  expect(questionsIn('what does this option do?')).toEqual([])
  expect(questionsIn('Test #26: tableEdge1 bold ?, checks: 1 ✓ 2 ✗')).toEqual([])
})

test('a question typed with ?? is found in the prompt that asked it, whatever the marks', () => {
  const asked = withAsked(NO_MARKS, ['why does it fold?', 'and what does `a ?? b` return?']).asked
  expect(answersFrom([prompt('ok.\n\nwhy does it  fold???')], asks(asked)).unanswered.map(u => u.question)).toEqual(['why does it fold?'])
  expect(answersFrom([prompt('and what does `a ?? b` return??')], asks(asked)).unanswered.map(u => u.question)).toEqual(['and what does `a ?? b` return?'])
  expect(answersFrom([prompt('why does it fold?？')], asks(asked)).unanswered).toEqual([{ kind: 'unanswered', id: 'q:why does it fold?', question: 'why does it fold?' }])
  expect(answersFrom([prompt('About your answer to "why does it fold?" (ten rows fit): so why?')], asks(asked)).unanswered).toEqual([])
})

test('a line that is only a markup tag ends a paragraph, so a ?? paragraph wrapped in an envelope such as a peer session\'s message is still tracked', () => {
  expect(questionsIn('<cross-session-message from="uds:/run/x.sock" from-mode="prompting">\nTrial 1: baseline, note: "why fold??"\n\nwhy fold??\n</cross-session-message>')).toEqual(['why fold?'])
  expect(questionsIn('<note>\nwhy fold??\n</note>\nfix the rest')).toEqual(['why fold?'])
  expect(questionsIn('why fold?? <br>')).toEqual([])
})

test('a ?? question sent to this session waits from the time it came: an answer call made after it closes it, one made before it or with no recorded time does not', () => {
  const received = [{ question: 'why fold?', at: 200 }]
  const before = [prompt('build it'), call('a1', ANSWER_TOOL, answer('why fold?', 'ten rows fit'))]
  expect(answersFrom(before, { asked: [], received, stamps: { a1: 100 } }).unanswered.map(u => u.question)).toEqual(['why fold?'])
  expect(answersFrom(before, { asked: [], received, stamps: {} }).unanswered.map(u => u.question)).toEqual(['why fold?'])
  expect(answersFrom(before, { asked: [], received, stamps: { a1: 300 } }).unanswered).toEqual([])
  const both = [prompt('what is accent??'), call('a1', ANSWER_TOOL, answer('the colours', 'pink'))]
  expect(answersFrom(both, { asked: ['what is accent?'], received, stamps: { a1: 300 } }).unanswered.map(u => u.question)).toEqual(['why fold?'])
  expect(answersFrom([prompt('build it')], { asked: [], received: [...received, { question: 'why fold?', at: 400 }], stamps: {} }).unanswered.map(u => u.question)).toEqual(['why fold?'])
})

test('waiting questions keep the order they came in, sent or typed: an answer naming neither closes the oldest, a sent one before a later typed one', () => {
  const messages = [prompt('build it'), prompt('what is accent??'), call('a1', ANSWER_TOOL, answer('the colours', 'pink'))]
  const asks = { asked: ['what is accent?'], received: [{ question: 'why fold?', at: 100 }], stamps: { 'q:what is accent?': 200, a1: 300 } }
  expect(answersFrom(messages, asks).unanswered.map(u => u.question)).toEqual(['what is accent?'])
  const later = { ...asks, received: [{ question: 'why fold?', at: 250 }] }
  expect(answersFrom(messages, later).unanswered.map(u => u.question)).toEqual(['why fold?'])
})

test('a received row holds the question and its time, and is read back as it was kept', () => {
  const row = receivedRow('why fold?', 100)
  expect(row).toEqual({ type: 'system', content: [], data: { question: 'why fold?', at: 100 } })
  expect(receivedFrom([{ role: 'user', text: '', toolUses: [], name: RECEIVED_ROW, data: row.data }])).toEqual([{ question: 'why fold?', at: 100 }])
})

test('a received row that is not { question, at } fails loudly; well-formed rows are read in order', () => {
  const row = (data: unknown): SessionMessage => ({ role: 'user', text: '', toolUses: [], name: RECEIVED_ROW, data })
  expect(receivedFrom([row({ question: 'why?', at: 5 }), { role: 'user', text: '', toolUses: [], name: 'prismantis.itemat', data: {} }])).toEqual([{ question: 'why?', at: 5 }])
  expect(() => receivedFrom([row({ question: '', at: 5 })])).toThrow('not { question, at }')
})

test('an answer call closes the pending paragraph it names, by the whole paragraph or by its first sentence, before falling back to the oldest', () => {
  const asked = withAsked(NO_MARKS, ['What is accent?', 'Why fold? It is slow?']).asked
  const ask = prompt('What is accent??\n\nWhy fold? It is slow??')
  expect(answersFrom([ask, call('a1', ANSWER_TOOL, answer('Why fold?', 'ten rows fit'))], asks(asked)).unanswered.map(u => u.question)).toEqual(['What is accent?'])
  expect(answersFrom([ask, call('a1', ANSWER_TOOL, answer('Why fold? It is slow?', 'ten rows fit'))], asks(asked)).unanswered.map(u => u.question)).toEqual(['What is accent?'])
  expect(answersFrom([ask, call('a1', ANSWER_TOOL, answer('the colours', 'pink'))], asks(asked)).unanswered.map(u => u.question)).toEqual(['Why fold? It is slow?'])
})

test('a ?? question asked again after its answer waits again, so a new answer call is taken; asked twice before an answer it waits once', () => {
  const asked = withAsked(NO_MARKS, ['why?']).asked
  const first = [prompt('why??'), call('a1', ANSWER_TOOL, answer('why?', 'because')), results('a1')]
  expect(answersFrom(first, asks(asked)).unanswered).toEqual([])
  expect(answersFrom([...first, prompt('hm.\n\nwhy??')], asks(asked)).unanswered.map(u => u.question)).toEqual(['why?'])
  expect(answersFrom([prompt('why??'), prompt('really\n\nwhy??')], asks(asked)).unanswered.map(u => u.question)).toEqual(['why?'])
  const again = [...first, prompt('hm.\n\nwhy??'), call('a2', ANSWER_TOOL, answer('why?', 'because, again'))]
  expect(answersFrom(again, asks(asked))).toMatchObject({ unanswered: [], answers: [{ id: 'a1' }, { id: 'a2' }] })
  expect(answersFrom(again, asks(asked), 'a2').unanswered.map(u => u.question)).toEqual(['why?'])
})

test('each answer call closes the question it names, or the oldest one asked before it when it names none; the rest are unanswered', () => {
  const asked = withAsked(NO_MARKS, ['what is accent?', 'and the lines?']).asked
  const messages = [prompt('Test #26 done.\n\nwhat is accent??\n\nand the lines??'), call('a1', ANSWER_TOOL, answer('what is accent?', "the theme's orange"))]
  expect(answersFrom(messages, asks(asked))).toEqual({ answers: [{ kind: 'answer', id: 'a1', question: 'what is accent?', summary: "the theme's orange", target: 'a1' }], unanswered: [{ kind: 'unanswered', id: 'q:and the lines?', question: 'and the lines?' }] })
  const second = [messages[0]!, call('a2', ANSWER_TOOL, answer('And  the LINES?', 'purpose lines'))]
  expect(answersFrom(second, asks(asked)).unanswered.map(u => u.question)).toEqual(['what is accent?'])
  const unnamed = [messages[0]!, call('a3', ANSWER_TOOL, answer('the accent colour', 'the orange'))]
  expect(answersFrom(unnamed, asks(asked)).unanswered.map(u => u.question)).toEqual(['and the lines?'])
  const refused = [...messages, call('a2', ANSWER_TOOL, answer('and the lines?', 'purpose lines')), results('a2', true)]
  expect(answersFrom(refused, asks(asked)).unanswered.map(u => u.question)).toEqual(['and the lines?'])
  expect(answersFrom([prompt('no questions here')], asks(asked))).toEqual({ answers: [], unanswered: [] })
})

test('waiting commands are every hand-off entry of any reply, less refused calls and entries run or copied through their card', () => {
  const messages = [prompt('build it'), call('h0', HANDOFF_TOOL, card('/config', 'claude')), results('h0'), prompt('now the band'), call('h1', HANDOFF_TOOL, card('/reload-plugins', 'claude')), results('h1'), call('h2', HANDOFF_TOOL, card('ls', 'terminal')), results('h2'), call('h3', HANDOFF_TOOL, card('/x', 'claude')), results('h3', true)]
  const groups = allWaiting(messages, HANDOFF_TOOL)
  expect(groups.map(u => u.id)).toEqual(['h0', 'h1', 'h2'])
  const ids = (marks = NO_MARKS, runs = {}) => waitingCommands(groups, marks, { runs, shell: {} }).map(i => i.id)
  expect(ids()).toEqual(['h0.0', 'h1.0', 'h2.0'])
  expect(ids(NO_MARKS, { 'hh0.run0': 'ran' })).toEqual(['h1.0', 'h2.0'])
  expect(ids(NO_MARKS, { 'hh0.run0': 'failed' })).toEqual(['h0.0', 'h1.0', 'h2.0'])
  expect(ids(withCopied(NO_MARKS, 'hh2.copy0'))).toEqual(['h0.0', 'h1.0'])
  expect(ids(withCopied(NO_MARKS, 'hh1.all'))).toEqual(['h0.0', 'h2.0'])
  expect(withDismissed(NO_MARKS, ['h0.0'], '/config').dismissed).toEqual(['h0.0'])
})

const shellRun = (state: 'running' | 'done', code = 0): ShellRun =>
  state === 'running'
    ? { id: 'r', command: 'ls', startedAt: 1, runner: 'background', view: 'card', output: [], lineCount: 0, state: 'running' }
    : { id: 'r', command: 'ls', startedAt: 1, runner: 'background', view: 'card', output: [], lineCount: 0, state: 'done', endedAt: 2, ending: 'exit', code }

test('a command run from a pane, tab, window, bg or custom button leaves the band once its latest run ends with exit 0, the rule the card uses for its ✓', () => {
  const groups = allWaiting([prompt('go'), call('h1', HANDOFF_TOOL, card('ls', 'terminal')), results('h1')], HANDOFF_TOOL)
  const ids = (runs: readonly ShellRun[]) => waitingCommands(groups, NO_MARKS, { runs: {}, shell: { 'hh1.run0': runs } }).map(i => i.id)
  expect(ids([])).toEqual(['h1.0'])
  expect(ids([shellRun('running')])).toEqual(['h1.0'])
  expect(ids([shellRun('done', 2)])).toEqual(['h1.0'])
  expect(ids([shellRun('done')])).toEqual([])
  expect(ids([shellRun('done', 1), shellRun('done')])).toEqual(['h1.0'])
  expect(ids([{ ...shellRun('done'), runner: 'tab', files: { status: 's', err: 'e', script: 'x' } } as ShellRun])).toEqual([])
})

const set33 = { title: 'Test #33: open-items band', label: '33.', steps: [{ kind: 'claude', text: '/prismantis try answers', where: 'here' }, { kind: 'tell', text: 'Did the jump land?', where: 'here' }] }
const set32 = { title: 'Test #32: step problem lead', label: '32.', steps: [{ kind: 'do', text: 'Open the pane', where: 'here' }, { kind: 'tell', text: 'Seen it?', where: 'here' }] }
const TRIALS = [{ name: 'answers', title: 'Open items band' }]

test('an open test set is a band item until a tell answer starts with its step label, a trial it runs sends its results, or it is dismissed', () => {
  const opened = [prompt('go'), call('s33', STEPS_TOOL, set33), results('s33'), call('s32', STEPS_TOOL, set32), results('s32')]
  expect(openTests(opened, STEPS_TOOL, TRIALS).map(t => [t.id, t.name, t.target])).toEqual([['s33', 'Test #33 · open-items band', 's33'], ['s32', 'Test #32 · step problem lead', 's32']])
  expect(openTests([...opened, prompt('32.2: yes, seen')], STEPS_TOOL, TRIALS).map(t => t.id)).toEqual(['s33'])
  expect(openTests([...opened, prompt('32.12: no')], STEPS_TOOL, TRIALS).map(t => t.id)).toEqual(['s33', 's32'])
  expect(openTests([...opened, prompt('32.1: done')], STEPS_TOOL, TRIALS).map(t => t.id)).toEqual(['s33', 's32'])
  const sent = prompt('<peer from prismantis> Open items band trial 4: row2, picks: row2 lead ✓, checks: toanswer ✓')
  expect(openTests([...opened, sent], STEPS_TOOL, TRIALS).map(t => t.id)).toEqual(['s32'])
  expect(openTests([prompt('32.2: early'), call('s32', STEPS_TOOL, set32), results('s32')], STEPS_TOOL, TRIALS).map(t => t.id)).toEqual(['s32'])
  expect(isSetDone({ steps: [{ kind: 'tell', text: 'Ok?', where: 'here' }] }, 'Step 1: fine', TRIALS)).toBe(true)
  expect(setName({ label: '7.', steps: [] })).toBe('steps 7.')
})

test('a steps call is one band entry, the test set: its Claude Code and terminal steps never become command entries; only hand-off cards do', () => {
  const set = { title: 'Test #34: steps commands', label: '34.', steps: [{ kind: 'claude', text: '/reload-plugins', where: 'here' }, { kind: 'terminal', text: 'ls', where: 'Shell #1', opens: { name: 'Shell #1', is: 'terminal' } }, { kind: 'tell', text: 'Seen it?', where: 'here' }] }
  const messages = [prompt('go'), call('s1', STEPS_TOOL, set), results('s1'), call('h1', HANDOFF_TOOL, card('tsc -p .', 'terminal')), results('h1')]
  const items = [...openTests(messages, STEPS_TOOL, TRIALS), ...waitingCommands(allWaiting(messages, HANDOFF_TOOL), NO_MARKS, NOTHING_DONE)]
  expect(items.map(item => [item.kind, item.id])).toEqual([['test', 's1'], ['command', 'h1.0']])
  expect(allWaiting([call('s1', STEPS_TOOL, set)], HANDOFF_TOOL)).toEqual([])
})

test('the resolve tool takes an item and a one-line reason; an item names a test by label or title, a command by text or card id, a question by its text', () => {
  expect(toolResolve({ item: '32.', reason: 'the step moved to Test #34' })).toEqual({ ok: true, resolve: { item: '32.', reason: 'the step moved to Test #34' } })
  expect(toolResolve({ item: '32.' })).toEqual({ ok: false, problems: ['reason is missing or empty'] })
  expect(toolResolve({ item: '32.', reason: 'x'.repeat(61) })).toEqual({ ok: false, problems: ['resolve.reason has 61 characters, over 60'] })
  const opened = [prompt('go'), call('s32', STEPS_TOOL, set32), results('s32'), call('h1', HANDOFF_TOOL, card('/reload-plugins', 'claude')), results('h1')]
  const items = [
    ...openTests(opened, STEPS_TOOL, TRIALS),
    ...waitingCommands(allWaiting(opened, HANDOFF_TOOL), NO_MARKS, NOTHING_DONE),
    ...answersFrom([prompt('also: what is accent?'), call('a1', ANSWER_TOOL, answer('what is accent?', 'the orange'))], asks(['also: what is accent?'])).answers,
    { kind: 'unanswered' as const, id: 'q:and why?', question: 'and why?' },
  ]
  const ids = (name: string) => matchedItems(items, name).map(i => i.id)
  expect(ids('32.')).toEqual(['s32'])
  expect(ids('32')).toEqual(['s32'])
  expect(ids('Test #32')).toEqual(['s32'])
  expect(ids('test #32: step problem lead')).toEqual(['s32'])
  expect(ids('/reload-plugins')).toEqual(['h1.0'])
  expect(ids('h1')).toEqual(['h1.0'])
  expect(ids('What is accent?')).toEqual(['a1'])
  expect(ids('and why?')).toEqual(['q:and why?'])
  expect(ids('3')).toEqual([])
  expect(unknownItem('3', items)).toBe('3 names no open item of the band. Open items: test 32.; command /reload-plugins (card h1); answer to what is accent? (a1); question and why?')
  const retired = withRetired(withDismissed(NO_MARKS, ['h1.0'], '/reload-plugins'), ['s32'], '32.')
  expect(retired.retired).toEqual(['s32'])
  expect(closedIds(retired)).toEqual(['h1.0', 's32'])
  expect(closedIds(broughtBack(retired))).toEqual(['h1.0'])
  expect(closedIds(broughtBack(broughtBack(retired)))).toEqual([])
  expect(broughtBack(NO_MARKS)).toBe(NO_MARKS)
})
