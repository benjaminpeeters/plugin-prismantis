import type { SessionCompactTrigger, SessionMessage } from 'claude-code'
import { PASTE } from './render'

const PIN_TOKENS = 2000

const CHARS_PER_TOKEN = 4

const PIN_CHARS = PIN_TOKENS * CHARS_PER_TOKEN

const MIN_WORDS = 3

const PIN_MARK = "The user's own messages from before this compaction, verbatim, newest first."

export const PIN_HEADER = `${PIN_MARK}\nAt most about ${PIN_TOKENS} tokens; pasted blocks are cut, their full text is in the transcript.`

export const COMPACT_GUIDANCE = [
  'Write this summary for the session that continues the work. Use only the parts that fit the task:',
  "- Goal: what the user wants and how it changed, with the user's reasons quoted.",
  '- Status: each step (done, in progress, to do), what was verified and how, and what is not verified yet.',
  '- Next: the next step, and whether the user agreed to it. If none was agreed, say so; never invent one.',
  '- Decisions: what was decided and why; approaches that failed and why, so they are not retried.',
  '- Mark what is observed fact and what is assumption.',
  '- Carry forward what still holds from an earlier summary.',
  `- Leave out what files, git or a plan file already hold. The user's most recent messages (about ${PIN_TOKENS} tokens) are attached verbatim after the summary: do not repeat those, but keep what older user messages asked for.`,
].join('\n')

export const RESUME_PROMPT = [
  'The conversation was just compacted. Before any work: check the summary against the current state (git status and log, and the plan file if one is named) and say in a line or two what differs, if anything.',
  'Then ask the user how to continue with AskUserQuestion: when the summary names a next step the user agreed to, the first option is "Continue with <step>, as agreed (Recommended)"; the others come from the open items.',
  'Do not start work before the answer. This replaces the note at the end of the summary about continuing without asking.',
].join(' ')

export const NOTHING_TO_COMPACT = 'Not enough messages to compact.'

type CompactSteps =Readonly<{ pin: boolean; resume: boolean }>

export const COMPACT_STEPS: Readonly<Record<SessionCompactTrigger, CompactSteps>> = {
  manual: { pin: true, resume: true },
  auto: { pin: true, resume: false },
  plugin: { pin: true, resume: false },
  precompute: { pin: false, resume: false },
}

const FRAMES: readonly RegExp[] = [
  /^<task-notification/,
  /^<system-reminder/,
  /^<local-command-(caveat|stdout|stderr)/,
  /^<command-name>/,
  /^Base directory for this skill:/,
  /^\(Re-invocation of \//,
  /^This session is being continued from a previous conversation/,
  /^Another Claude session sent a message/,
  /^\[SYSTEM NOTIFICATION/,
  /^\[Request interrupted by user/,
  /^The [\w:.-]+ plugin sent a message:/,
]

type CompactMessage = Pick<SessionMessage, 'role' | 'text' | 'toolResults' | 'handle'>

export const isTyped = (m: CompactMessage): boolean => {
  const text = m.text.trim()
  return m.role === 'user' && !m.toolResults?.length && text !== '' && !text.startsWith(PIN_MARK) && !FRAMES.some(frame => frame.test(text))
}

export const cutPastes = (text: string): string =>
  text.replace(PASTE, (_, _id: string, body: string) => `[pasted: ${body.split('\n').length} lines cut]`).trim()

const WORD = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu

const wordCount = (text: string): number => text.match(WORD)?.length ?? 0

const ENTRY = '› '

const NEXT_ENTRY = new RegExp(`\\n(?=${ENTRY})`)

const entry = (text: string): string => `${ENTRY}${text.replace(/\n/g, '\n  ')}`

export const keptMessages = (text: string): string[] | undefined => {
  const trimmed = text.trim()
  if (!trimmed.startsWith(PIN_MARK)) return undefined
  const body = trimmed.indexOf(`\n\n${ENTRY}`)
  return body < 0 ? undefined : trimmed.slice(body + 2).split(NEXT_ENTRY)
}

const KEPT_MARK = '⚲'

export const keptLine = (count: number): string => `${KEPT_MARK} prismantis keeps ${count} of your messages across this compaction`

const earlierPins = (m: CompactMessage): string[] => (m.role === 'user' ? keptMessages(m.text) ?? [] : [])

const entriesOf = (m: CompactMessage): string[] => {
  if (!isTyped(m)) return earlierPins(m)
  return wordCount(m.text.replace(PASTE, '')) < MIN_WORDS ? [] : [entry(cutPastes(m.text))]
}

const cut = (line: string): string => `${Array.from(line).slice(0, PIN_CHARS - 1).join('')}…`

export const pinnedMessages = (messages: readonly CompactMessage[]): string | undefined => {
  const kept: string[] = []
  let used = 0
  for (const line of [...messages].reverse().flatMap(entriesOf)) {
    if (used + line.length > PIN_CHARS) {
      if (!kept.length) kept.push(cut(line))
      break
    }
    kept.push(line)
    used += line.length + 1
  }
  return kept.length ? [PIN_HEADER, '', ...kept].join('\n') : undefined
}

export const pinnedOutside = (messages: readonly CompactMessage[], kept: readonly CompactMessage[]): string | undefined => {
  const handles = new Set(kept.flatMap(m => (m.handle === undefined ? [] : [m.handle])))
  return pinnedMessages(messages.filter(m => m.handle === undefined || !handles.has(m.handle)))
}

export const withGuidance = (instructions: string | undefined): string => [instructions?.trim(), COMPACT_GUIDANCE].filter(Boolean).join('\n\n')
