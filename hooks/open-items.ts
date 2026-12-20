import type { EngineInterface, PromptOrigin, SessionMessage, SessionReceiveInput } from 'claude-code'

import type { AnswerItem, BandCommand, BandCommandPin, CommandItem, CommandPin, OpenFound, OpenItem, OpenMarks, PinItem, Removal, ReplyPin, TestItem, UnansweredItem } from '../types'
import { copyAllMark, copyMark, isCommand, runMark } from './cards'
import { cardOf, toolHandoff } from './handoff'
import { SHORT_LINE, isObject, oneLine, trimmed } from './places'
import type { StepSet } from './steps'
import { answerText, toolSteps } from './steps'
import { refusedIds } from './turns'

const ANSWER_TOOL_NAME = 'answer'

export const ANSWER_TOOL = `mcp__prismantis__${ANSWER_TOOL_NAME}`

export const ANSWER_TOOL_SPEC = {
  name: ANSWER_TOOL_NAME,
  description: [
    'Mark where your answer to a question the user marked with ?? starts, so the user finds it again: the band above the prompt shows the summary with a button that jumps back here.',
    'Call it right before you write the answer, then write the full answer in your reply as usual; do not repeat the summary.',
    'Call it once per paragraph the user ended with ?? (the context then lists them; the whole paragraph is the question), and for no other question: a call while no such question waits for its answer is refused.',
    `summary is one line of at most ${SHORT_LINE} characters that gives the answer itself, not the topic.`,
  ].join(' '),
  inputSchema: {
    type: 'object',
    properties: {
      question: { type: 'string', description: 'The paragraph the user ended with ??, as written, collapsed to one line' },
      summary: { type: 'string', maxLength: SHORT_LINE, description: `The answer in one line of at most ${SHORT_LINE} characters` },
    },
    required: ['question', 'summary'],
    additionalProperties: false,
  },
  isDeferred: false,
}

export const ANSWER_RESULT = 'Shown to the user in the band above the prompt, with a button that jumps back to this point. Write the full answer right after this call.'

export const questionNote = (questions: readonly string[]): string =>
  `prismantis: the user ended ${questions.length === 1 ? 'this paragraph' : 'these paragraphs'} with ?? to keep track of the answer, each paragraph one question: ${questions.map(q => JSON.stringify(q)).join(', ')}. For each, call the ${ANSWER_TOOL_NAME} tool once, right before your answer to it, with the question and a one-line summary of the answer (at most ${SHORT_LINE} characters), then write the full answer and go on with the work.`

export const NO_QUESTION_WAITING = `No question the user marked with ?? waits for an answer: call ${ANSWER_TOOL_NAME} only for a question the user ended with ??, and answer any other question in your reply alone.`

export type Answer = { question: string; summary: string }

export type AnswerRead = { ok: true; answer: Answer } | { ok: false; problems: string[] }

const FIELDS = ['question', 'summary']

export const toolAnswer = (input: unknown): AnswerRead => {
  if (!isObject(input)) return { ok: false, problems: ['the input is not an object'] }
  const question = trimmed(input.question)
  const summary = trimmed(input.summary)
  const problems = [
    ...Object.keys(input).filter(name => !FIELDS.includes(name)).map(name => `${name} is not a field (use question, summary)`),
    ...(question === undefined ? ['question is missing or empty'] : oneLine('answer', 'question', question, Number.MAX_SAFE_INTEGER)),
    ...(summary === undefined ? ['summary is missing or empty'] : oneLine('answer', 'summary', summary, SHORT_LINE, 'the full answer goes in your reply')),
  ]
  return problems.length || question === undefined || summary === undefined ? { ok: false, problems } : { ok: true, answer: { question, summary } }
}

export const OPEN_SHAPE = 'openMarks-2'

export const NO_MARKS: OpenMarks = { copied: [], dismissed: [], retired: [], undo: [], asked: [], more: false }

const KEPT = 500

const ASKED_KEPT = 50

export const collapse = (text: string): string => text.trim().replace(/\s+/g, ' ')

const PARAGRAPHS = /\n[ \t]*\n/

const TRACKED = /[\p{L}\p{N}"'`)\]」』”’][?？]{2,}$/u

const MARKS_RUN = /[?？]{2,}/g

const FENCE = /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S]))/gm

const INLINE_CODE = /(`+)[^`\n]+?\1/g

const HIDDEN_MARK = '\uE000'

const hideCodeMarks = (text: string): string => text.replace(FENCE, '\n\n').replace(INLINE_CODE, code => code.replace(/[?？]/g, HIDDEN_MARK))

const showCodeMarks = (text: string): string => text.replaceAll(HIDDEN_MARK, '?')

const oneMark = (text: string): string => showCodeMarks(text.replace(MARKS_RUN, '?'))

const TAG_LINE = /^[ \t]*<\/?[A-Za-z][\w.:-]*(?:\s[^<>\n]*)?\/?>[ \t]*$/gm

export const questionsIn = (text: string): string[] =>
  hideCodeMarks(text)
    .replace(TAG_LINE, '')
    .split(PARAGRAPHS)
    .map(collapse)
    .filter(paragraph => TRACKED.test(paragraph))
    .map(oneMark)

export const trackedParagraph = (question: string): string => `${question.replace(/[?？]+$/, '')}??`

const KEYED_ORIGINS = ['composer', 'bridge'] as const satisfies readonly PromptOrigin['kind'][]

type KeyedOrigin = Extract<PromptOrigin, { kind: (typeof KEYED_ORIGINS)[number] }>

export const isKeyedByUser = (origin: PromptOrigin): origin is KeyedOrigin => KEYED_ORIGINS.some(kind => kind === origin.kind)

export type OriginRead = { kind: 'typed' } | { kind: 'not-typed' } | { kind: 'undeclared'; what: string }

const TYPED: OriginRead = { kind: 'typed' }

const NOT_TYPED: OriginRead = { kind: 'not-typed' }

const undeclaredOrigin = (what: string): OriginRead => ({ kind: 'undeclared', what })

export const undeclaredOriginNotice = (what: string): string =>
  `prismantis: a prompt came with an origin Claude Code's types do not define (${what}), so its ?? questions are not tracked; the list of origins in readOrigin (hooks/open-items.ts) needs updating`

const pluginRead = (origin: Extract<PromptOrigin, { kind: 'plugin' }>): OriginRead => {
  if (origin.asUser === undefined) return NOT_TYPED
  if (origin.asUser === true) return TYPED
  return undeclaredOrigin(`kind plugin with asUser ${JSON.stringify(origin.asUser)}`)
}

export const readOrigin = (origin: PromptOrigin): OriginRead => {
  if (isKeyedByUser(origin)) return TYPED
  switch (origin.kind) {
    case 'plugin':
      return pluginRead(origin)
    case 'sdk':
    case 'task-notification':
    case 'scheduled-trigger':
    case 'peer':
    case 'peer-send-message':
    case 'projects-relay':
    case 'channel':
    case 'coordinator':
    case 'observer':
    case 'observer-activity':
    case 'auto-continuation':
    case 'unclassified':
    case 'slack-ping':
      return NOT_TYPED
    default:
      return undeclaredOrigin(`kind ${JSON.stringify((origin satisfies never as { kind: unknown }).kind)}`)
  }
}

const SENDER = 'prismantis'

export const isSentForUser = (e: SessionReceiveInput): boolean => e.agentId === undefined && e.origin.kind === 'peer' && 'plugin' in e.origin && e.origin.plugin === SENDER

export const withQuestionNote = (text: string, notes: readonly string[]): string => [text, ...notes].join('\n\n')

export const RECEIVED_ROW = 'prismantis.received'

export type Received = { question: string; at: number }

const isReceived = (data: unknown): data is Received =>
  isObject(data) && typeof data.question === 'string' && data.question !== '' && typeof data.at === 'number' && Number.isFinite(data.at)

export const receivedFrom = (rows: readonly SessionMessage[]): Received[] =>
  rows
    .filter(row => row.name === RECEIVED_ROW)
    .map(row => {
      if (!isReceived(row.data)) throw new Error(`prismantis: a ${RECEIVED_ROW} row of this session holds ${JSON.stringify(row.data)}, not { question, at }: the ?? questions sent to this session cannot be tracked`)
      return row.data
    })

type AppendedRow = Omit<Parameters<EngineInterface['session']['append']>[0]['message'], 'name'>

export const receivedRow = (question: string, at: number): AppendedRow => ({ type: 'system', content: [], data: { question, at } satisfies Received })

export type Asks = { asked: readonly string[]; received: readonly Received[]; stamps: Readonly<Record<string, number>> }

const added = (list: readonly string[], items: readonly string[], kept: number): string[] => [...new Set([...list, ...items])].slice(-kept)

export const withAsked = (marks: OpenMarks, questions: readonly string[]): OpenMarks => ({ ...marks, asked: added(marks.asked, questions, ASKED_KEPT) })

export const withCopied = (marks: OpenMarks, key: string): OpenMarks => ({ ...marks, copied: added(marks.copied, [key], KEPT) })

const UNDO_KEPT = 200

const pushed = (marks: OpenMarks, removal: Removal): OpenMarks['undo'] => [...marks.undo, removal].slice(-UNDO_KEPT)

export const withRemoved = (marks: OpenMarks, removal: Removal, dismissed: readonly string[]): OpenMarks => ({ ...marks, dismissed: added(marks.dismissed, dismissed, KEPT), undo: pushed(marks, removal) })

export const withRowClosed = (marks: OpenMarks, ids: readonly string[], pins: readonly string[], label: string): OpenMarks => withRemoved(marks, { kind: 'one', ids: [...ids], label }, ids.filter(id => !pins.includes(id)))

export const withClosedAll = (marks: OpenMarks, ids: readonly string[], pins: readonly string[]): OpenMarks => withRemoved(marks, { kind: 'all', ids: [...ids] }, ids.filter(id => !pins.includes(id)))

export const withRetired = (marks: OpenMarks, ids: readonly string[], label: string): OpenMarks => ({ ...marks, retired: added(marks.retired, ids, KEPT), undo: pushed(marks, { kind: 'one', ids: [...ids], label }) })

export const closedIds = (marks: OpenMarks): string[] => [...marks.dismissed, ...marks.retired]

const without = (marks: OpenMarks, ids: readonly string[]): OpenMarks => ({
  ...marks,
  dismissed: marks.dismissed.filter(id => !ids.includes(id)),
  retired: marks.retired.filter(id => !ids.includes(id)),
  undo: marks.undo.map(group => ({ ...group, ids: group.ids.filter(id => !ids.includes(id)) })).filter(group => group.ids.length),
})

export const broughtBack = (marks: OpenMarks): OpenMarks => {
  const last = marks.undo.at(-1)
  return last ? without(marks, last.ids) : marks
}

export const toggledMore = (marks: OpenMarks): OpenMarks => ({ ...marks, more: !marks.more })

export type WaitingUse = { id: string; input: unknown }

const callsOf = (m: SessionMessage, tool: string, refused: ReadonlySet<string>) => (m.role === 'assistant' ? m.toolUses.filter(use => use.tool === tool && !refused.has(use.tool_use_id)) : [])

export const allWaiting = (messages: readonly SessionMessage[], handoffTool: string): WaitingUse[] => {
  const refused = refusedIds(messages)
  return messages.flatMap(m => callsOf(m, handoffTool, refused).map(use => ({ id: use.tool_use_id, input: use.input })))
}

const HANDOFF_KEY = 'h'

export const commandItems = (use: WaitingUse): CommandItem[] => {
  const handoff = toolHandoff(use.input, 'drawn')
  if (!handoff.ok) return []
  const key = `${HANDOFF_KEY}${use.id}`
  return handoff.entries.flatMap((entry, i) => {
    const card = cardOf(entry)
    if (!isCommand(card.kind)) throw new Error(`prismantis: hand-off entry ${i} of ${use.id} is a ${card.kind}, not a command`)
    return [{ kind: 'command', id: `${use.id}.${i}`, shell: card.kind, command: card.text, target: use.id, copyKey: copyMark(key, i), allKey: copyAllMark(key), runKey: runMark('', key, i) }]
  })
}

export const RAN_ROW = 'prismantis.ran'

export type Ran = { item: string; at: number }

const isRan = (data: unknown): data is Ran => isObject(data) && Object.keys(data).length === 2 && typeof data.item === 'string' && data.item !== '' && typeof data.at === 'number' && Number.isFinite(data.at)

const ranEvents = (rows: readonly SessionMessage[]): Ran[] =>
  rows.filter(row => row.name === RAN_ROW).map(row => {
    if (!isRan(row.data)) throw new Error(`prismantis: a ${RAN_ROW} row of this session holds ${JSON.stringify(row.data)}, not { item, at }: the band cannot tell which commands were run from their card`)
    return row.data
  })

export const ranFrom = (rows: readonly SessionMessage[]): string[] => ranEvents(rows).map(e => e.item)

export const ranRow = (item: string, at: number): AppendedRow => ({ type: 'system', content: [], data: { item, at } satisfies Ran })

export const FAILED_ROW = 'prismantis.failed'

export type Failed = { item: string; at: number; code: number }

const isFailed = (data: unknown): data is Failed =>
  isObject(data) && Object.keys(data).length === 3 && typeof data.item === 'string' && data.item !== '' && typeof data.at === 'number' && Number.isFinite(data.at) && Number.isInteger(data.code) && data.code !== 0

const failedEvents = (rows: readonly SessionMessage[]): Failed[] =>
  rows
    .filter(row => row.name === FAILED_ROW)
    .map(row => {
      if (!isFailed(row.data)) throw new Error(`prismantis: a ${FAILED_ROW} row of this session holds ${JSON.stringify(row.data)}, not { item, at, code } with a non-zero code: the band cannot tell which runs failed`)
      return row.data
    })

export const failedRow = (item: string, at: number, code: number): AppendedRow => {
  if (!Number.isInteger(code) || code === 0) throw new Error(`prismantis: a failed run needs a non-zero integer exit code, not ${code}`)
  return { type: 'system', content: [], data: { item, at, code } satisfies Failed }
}

export const failuresFrom = (ran: readonly SessionMessage[], failed: readonly SessionMessage[]): Record<string, number> => {
  const events = [...ranEvents(ran).map(e => ({ ...e, code: null })), ...failedEvents(failed)].sort((a, b) => a.at - b.at)
  const failing: Record<string, number> = {}
  for (const e of events) {
    if (e.code === null) delete failing[e.item]
    else failing[e.item] = e.code
  }
  return failing
}

const fenceFor = (text: string): string => '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map(m => m[0].length + 1)))

const fenced = (text: string): string => {
  const fence = fenceFor(text)
  return `${fence}\n${text}\n${fence}`
}

export const FAILURE_LINES = 20

export type RunOutput = { lines: readonly string[]; total: number }

export type FailureReport = { command: string; code: number; place: string; output: RunOutput | null }

const outputPart = (output: RunOutput | null): string => {
  if (output === null) return 'Its output went to the terminal it ran in, which prismantis does not capture: ask the user for it if you need it.'
  if (output.total === 0) return 'It printed nothing.'
  const last = output.lines.slice(-FAILURE_LINES)
  return `${last.length < output.total ? `The last ${last.length} of its ${output.total} output lines` : 'Its output'}:\n\n${fenced(last.join('\n'))}`
}

export const failureReport = (r: FailureReport): string =>
  [
    `prismantis: the user ran this hand-off command from its card (${r.place}) and it ended with exit code ${r.code}:`,
    fenced(r.command),
    outputPart(r.output),
    'Its row stays in the band above the prompt with a failure mark until a run of it succeeds.',
  ].join('\n\n')

export const ranItem = (commands: readonly CommandItem[], mark: string): CommandItem | undefined => commands.find(item => item.runKey === mark)

const isHandled = (item: CommandItem, marks: OpenMarks, ran: readonly string[]): boolean =>
  ran.includes(item.id) || marks.copied.includes(item.copyKey) || (item.allKey !== undefined && marks.copied.includes(item.allKey))

export const waitingCommands = (uses: readonly WaitingUse[], marks: OpenMarks, ran: readonly string[]): CommandItem[] =>
  uses.flatMap(commandItems).filter(item => !isHandled(item, marks, ran))

const isCommandPin = (pin: PinItem): pin is CommandPin => pin.what === 'command'

export const commandsWithPins = (commands: readonly CommandItem[], pins: readonly PinItem[], marks: OpenMarks, ran: readonly string[], failing: Readonly<Record<string, number>>): (BandCommand | ReplyPin | BandCommandPin)[] => {
  const bySubject = new Map(pins.filter(isCommandPin).map(pin => [pin.subject, pin]))
  const placed = commands.flatMap((item): (BandCommand | BandCommandPin)[] => {
    const failed = failing[item.id] ?? null
    const pin = bySubject.get(item.id)
    if (pin !== undefined) return [{ ...pin, failed }]
    return failed === null && isHandled(item, marks, ran) ? [] : [{ ...item, failed }]
  })
  const rest = pins.filter(pin => !placed.some(p => p.id === pin.id)).map((pin): ReplyPin | BandCommandPin => (pin.what === 'command' ? { ...pin, failed: failing[pin.subject] ?? null } : pin))
  return [...placed, ...rest]
}

const askedInMessage = (m: SessionMessage, keys: readonly string[]): string[] => (m.role === 'user' && m.text.trim() ? questionsIn(m.text).filter(question => keys.includes(question)) : [])

export type Answers = { answers: AnswerItem[]; unanswered: UnansweredItem[] }

const same = (a: string, b: string): boolean => collapse(a).toLowerCase() === collapse(b).toLowerCase()

const SENTENCE_END = /(?<=[.!?。！？])\s+/

export const firstSentence = (question: string): string => question.split(SENTENCE_END)[0]!

const answered = (pending: string[], question: string): void => {
  const exact = pending.findIndex(asked => same(asked, question))
  const at = exact !== -1 ? exact : pending.findIndex(asked => same(firstSentence(asked), firstSentence(question)))
  pending.splice(at === -1 ? 0 : at, 1)
}

const timeOf = (stamps: Readonly<Record<string, number>>, key: string): number => stamps[key] ?? Number.NEGATIVE_INFINITY

const arrivals = (received: readonly Received[], pend: (question: string) => void) => {
  const queue = [...received].sort((a, b) => a.at - b.at)
  return (upTo: number): void => {
    while (queue.length && queue[0]!.at <= upTo) pend(queue.shift()!.question)
  }
}

export const answersFrom = (messages: readonly SessionMessage[], asks: Asks, ignoreCall?: string): Answers => {
  const refused = new Set([...refusedIds(messages), ...(ignoreCall === undefined ? [] : [ignoreCall])])
  const pending: string[] = []
  const pend = (question: string): void => {
    if (!pending.includes(question)) pending.push(question)
  }
  const arrive = arrivals(asks.received, pend)
  const answers: AnswerItem[] = []
  for (const m of messages) {
    for (const key of askedInMessage(m, asks.asked)) {
      arrive(timeOf(asks.stamps, unansweredKey(key)))
      pend(key)
    }
    for (const use of callsOf(m, ANSWER_TOOL, refused)) {
      const parsed = toolAnswer(use.input)
      if (!parsed.ok) continue
      arrive(timeOf(asks.stamps, use.tool_use_id))
      answered(pending, parsed.answer.question)
      answers.push({ kind: 'answer', id: use.tool_use_id, question: parsed.answer.question, summary: parsed.answer.summary, target: use.tool_use_id })
    }
  }
  arrive(Number.POSITIVE_INFINITY)
  return { answers, unanswered: pending.map(question => ({ kind: 'unanswered', id: unansweredKey(question), question })) }
}

export type TrialName = { name: string; title: string }

export const setName = (set: StepSet): string => (set.title ? set.title.replace(/:\s+/, ' · ') : set.label ? `steps ${set.label}` : 'a set of steps')

const tellHeads = (set: StepSet): string[] => set.steps.flatMap((step, i) => (step.kind === 'tell' ? [answerText(set, i, '').trim()] : []))

const answersTell = (set: StepSet, text: string): boolean => {
  const heads = tellHeads(set)
  return text.split('\n').some(line => heads.some(head => line.trim().startsWith(head)))
}

const sendsTrial = (set: StepSet, text: string, trials: readonly TrialName[]): boolean =>
  trials.some(t => set.steps.some(step => step.text.includes(`/prismantis try ${t.name}`)) && text.includes(`${t.title} trial `))

export const isSetDone = (set: StepSet, text: string, trials: readonly TrialName[]): boolean => answersTell(set, text) || sendsTrial(set, text, trials)

type OpenSet = { id: string; set: StepSet }

export const openTests = (messages: readonly SessionMessage[], tool: string, trials: readonly TrialName[]): TestItem[] => {
  const refused = refusedIds(messages)
  let open: OpenSet[] = []
  for (const m of messages) {
    if (m.role === 'user' && m.text.trim()) open = open.filter(o => !isSetDone(o.set, m.text, trials))
    for (const use of callsOf(m, tool, refused)) {
      const found = toolSteps(use.input, 'drawn')
      if (found.ok) open.push({ id: use.tool_use_id, set: found.set })
    }
  }
  return open.map(o => ({ kind: 'test', id: o.id, name: setName(o.set), label: o.set.label, title: o.set.title, target: o.id }))
}

const RESOLVE_TOOL_NAME = 'resolve'

export const RESOLVE_TOOL = `mcp__prismantis__${RESOLVE_TOOL_NAME}`

export const RESOLVE_TOOL_SPEC = {
  name: RESOLVE_TOOL_NAME,
  description: [
    'Retire an item of the band above the prompt that became obsolete although the user did not act on it: a test set whose steps no longer apply, a command card the user no longer needs to run, a question the user answered another way or that a later message overtook.',
    'Do not use it for an item the user still has to act on, nor to hide an item the user may still want; the user can dismiss items with × themselves.',
    'item names one open item: a test set by its label (such as 32.) or its title, a command by its exact text or its card\'s tool call id, a question by its text or its answer call id. A call naming no open item is refused with the list of open items.',
    `reason is one line of at most ${SHORT_LINE} characters saying why it no longer applies.`,
  ].join(' '),
  inputSchema: {
    type: 'object',
    properties: {
      item: { type: 'string', description: 'The open item: a test set label or title, a command text or card id, a question text or answer id' },
      reason: { type: 'string', maxLength: SHORT_LINE, description: `Why it no longer applies, one line of at most ${SHORT_LINE} characters` },
    },
    required: ['item', 'reason'],
    additionalProperties: false,
  },
  isDeferred: false,
}

export type Resolve = { item: string; reason: string }

export type ResolveRead = { ok: true; resolve: Resolve } | { ok: false; problems: string[] }

const RESOLVE_FIELDS = ['item', 'reason']

export const toolResolve = (input: unknown): ResolveRead => {
  if (!isObject(input)) return { ok: false, problems: ['the input is not an object'] }
  const item = trimmed(input.item)
  const reason = trimmed(input.reason)
  const problems = [
    ...Object.keys(input).filter(name => !RESOLVE_FIELDS.includes(name)).map(name => `${name} is not a field (use item, reason)`),
    ...(item === undefined ? ['item is missing or empty'] : []),
    ...(reason === undefined ? ['reason is missing or empty'] : oneLine('resolve', 'reason', reason, SHORT_LINE)),
  ]
  return problems.length || item === undefined || reason === undefined ? { ok: false, problems } : { ok: true, resolve: { item, reason } }
}

const bareLabel = (label: string): string => label.replace(/\.$/, '')

const namesTest = (item: TestItem, name: string): boolean =>
  (item.label !== undefined && bareLabel(item.label) === bareLabel(name.trim())) || (item.title !== undefined && (same(item.title, name) || collapse(item.title).toLowerCase().startsWith(`${collapse(name).toLowerCase()}:`)))

export type BandItem = Exclude<OpenItem, { kind: 'pin' }>

const names = (item: BandItem, name: string): boolean => {
  if (item.id === name.trim()) return true
  switch (item.kind) {
    case 'test':
      return namesTest(item, name)
    case 'command':
      return same(item.command, name) || item.id.startsWith(`${name.trim()}.`)
    case 'answer':
    case 'unanswered':
      return same(item.question, name)
  }
}

export const matchedItems = (items: readonly BandItem[], name: string): BandItem[] => items.filter(item => names(item, name))

const itemLine = (item: BandItem): string => {
  switch (item.kind) {
    case 'test':
      return `test ${item.label ?? item.title ?? item.id}`
    case 'command':
      return `command ${item.command.split('\n')[0]} (card ${item.target})`
    case 'answer':
      return `answer to ${item.question} (${item.id})`
    case 'unanswered':
      return `question ${item.question}`
  }
}

export const unknownItem = (name: string, open: readonly BandItem[]): string =>
  `${name} names no open item of the band. ${open.length ? `Open items: ${open.map(itemLine).join('; ')}` : 'The band has no open item'}`

export const RESOLVE_RESULT = 'Retired from the band above the prompt; the user sees it is gone.'

export const ITEM_AT_ROW = 'prismantis.itemat'

export const NOTHING_FOUND: OpenFound = { answers: [], unanswered: [], tests: [], commands: [], ran: [], failed: {}, pins: [], stamps: {} }

export const FOUND_SHAPE = 'openFound-4'

export type ItemStamp = { key: string; at: number }

const isStamp = (data: unknown): data is ItemStamp =>
  isObject(data) && typeof data.key === 'string' && data.key !== '' && typeof data.at === 'number' && Number.isFinite(data.at)

export const stampsFrom = (rows: readonly SessionMessage[]): Record<string, number> => {
  const times: Record<string, number> = {}
  for (const row of rows) {
    if (row.name !== ITEM_AT_ROW) continue
    if (!isStamp(row.data)) throw new Error(`prismantis: a ${ITEM_AT_ROW} row of this session holds ${JSON.stringify(row.data)}, not { key, at }: the band cannot place its items in time`)
    if (!(row.data.key in times)) times[row.data.key] = row.data.at
  }
  return times
}

export const stampKey = (item: BandItem): string => (item.kind === 'unanswered' ? item.id : item.target)

const timeOfItem = (item: OpenItem, stamps: Readonly<Record<string, number>>): [string, number][] => {
  if (item.kind === 'pin' && item.what === 'reply') return [[item.id, item.at]]
  const key = item.kind === 'pin' ? item.target : stampKey(item)
  return key in stamps ? [[item.id, stamps[key]!]] : []
}

export const timesOfItems = (items: readonly OpenItem[], stamps: Readonly<Record<string, number>>): Record<string, number> =>
  Object.fromEntries(items.flatMap(item => timeOfItem(item, stamps)))

export const unansweredKey = (question: string): string => `q:${question}`
