import type { TurnStepToolUse } from 'claude-code'

import { SLASH, SLASH_NAME } from './cards'
import { isDraftLang } from './draft'
import type { Handoff } from './handoff'
import { HANDOFF_TOOL, isHandoffLang, mergedHandoff, parseHandoff, toolHandoff } from './handoff'
import { FENCE, closerOf } from './markdown'
import { runName } from './notes'
import { STEPS_TOOL, toolSteps } from './steps'

const NAME = `${SLASH_NAME}(?![\\w:/-]|\\.\\w)`

const MENTION = new RegExp(`(?<![\\w/.~\\\\$@:-])${NAME}`, 'g')

const LEADING = new RegExp(`^${NAME}`)

const nameOf = (raw: string): string[] => {
  const name = raw.replace(/[:-]+$/, '')
  return name ? [name] : []
}

const mentionsIn = (line: string): string[] => [...line.matchAll(MENTION)].flatMap(m => nameOf(m[1]!))

const leadingIn = (line: string): string[] => {
  const found = LEADING.exec(line.trimStart())
  return found ? nameOf(found[1]!) : []
}

const slashName = (command: string): string[] => {
  const found = SLASH.exec(command.trim())
  return found ? [found[1]!] : []
}

export const claudeCommands = (handoff: Handoff): string[] =>
  handoff.ok ? handoff.entries.flatMap(e => (e.key === 'CLAUDE' ? slashName(e.command) : [])) : []

type Fence = { closer: RegExp; kind: 'handoff'; lines: string[] } | { closer: RegExp; kind: 'quiet' | 'code' }

const openFence = (run: string, lang: string): Fence => {
  const closer = closerOf(run)
  if (isHandoffLang(lang)) return { closer, kind: 'handoff', lines: [] }
  return { closer, kind: isDraftLang(lang) ? 'quiet' : 'code' }
}

type FenceStep = { fence: Fence | undefined; names: string[]; block?: string[] }

const inFence = (fence: Fence, line: string): FenceStep => {
  if (fence.closer.test(line)) return { fence: undefined, names: [], ...(fence.kind === 'handoff' ? { block: fence.lines } : {}) }
  if (fence.kind === 'handoff') return { fence: { ...fence, lines: [...fence.lines, line] }, names: [] }
  return { fence, names: fence.kind === 'code' ? leadingIn(line) : [] }
}

type Some<T> = readonly [T, ...T[]]

const isSome = <T>(list: readonly T[]): list is Some<T> => list.length > 0

type BlocksRead = { handed: string[]; problems: [] } | { handed: []; problems: Some<string> }

const blocksRead = (blocks: readonly (readonly string[])[]): BlocksRead => {
  if (!blocks.length) return { handed: [], problems: [] }
  const handoff = parseHandoff(mergedHandoff(blocks))
  if (handoff.ok) return { handed: claudeCommands(handoff), problems: [] }
  if (!isSome(handoff.problems)) throw new Error('parseHandoff refused a handoff block without naming a problem')
  return { handed: [], problems: handoff.problems }
}

export type ReplyScan = { named: string[] } & BlocksRead

export const scanReply = (answer: string): ReplyScan => {
  const named: string[] = []
  const blocks: string[][] = []
  let fence: Fence | undefined
  for (const line of answer.replace(/\r\n?/g, '\n').split('\n')) {
    if (fence) {
      const step = inFence(fence, line)
      fence = step.fence
      named.push(...step.names)
      if (step.block) blocks.push(step.block)
      continue
    }
    const open = FENCE.exec(line)
    if (open) fence = openFence(open[1]!, open[2] ?? '')
    else named.push(...mentionsIn(line))
  }
  return { named: [...new Set(named)], ...blocksRead(blocks) }
}

export const unhanded = (named: readonly string[], commands: readonly { name: string }[], handed: readonly string[]): string[] => {
  const known = new Set(commands.map(c => runName(c.name)))
  const given = new Set(handed.map(runName))
  return named.filter(name => known.has(runName(name)) && !given.has(runName(name)))
}

const handedBy = (use: TurnStepToolUse): string[] => {
  if (use.name === HANDOFF_TOOL) return claudeCommands(toolHandoff(use.input, 'drawn'))
  if (use.name === STEPS_TOOL) {
    const found = toolSteps(use.input, 'drawn')
    return found.ok ? found.set.steps.flatMap(step => (step.kind === 'claude' ? slashName(step.text) : [])) : []
  }
  return []
}

export const handedCommands = (uses: readonly TurnStepToolUse[]): string[] => uses.flatMap(handedBy)

export type HandedOver = Record<string, string[]>

export const withHanded = (kept: HandedOver, turnId: string, names: readonly string[]): HandedOver => ({ ...kept, [turnId]: [...(kept[turnId] ?? []), ...names] })

export const REMINDER_HEAD = 'prismantis: your last reply'

export const COMMAND_NEEDS: Readonly<Record<string, string>> = {
  compact: 'Give /compact the instruction of what the summary must keep, written after the command: /compact <what to keep: the task, its state, the next step>.',
}

const needsOf = (names: readonly string[]): string[] =>
  [...new Set(names.map(runName))].flatMap(name => {
    const need = COMMAND_NEEDS[name]
    return need === undefined ? [] : [need]
  })

export type Reminder = { names: Some<string>; problems: readonly string[] } | { names: readonly string[]; problems: Some<string> }

export const reminderOf = (names: readonly string[], problems: readonly string[]): Reminder | undefined => {
  if (isSome(names)) return { names, problems }
  return isSome(problems) ? { names, problems } : undefined
}

const commandList = (names: readonly string[]): string => names.map(name => `/${name}`).join(', ')

const blockSentences = (problems: readonly string[]): string[] =>
  problems.length
    ? [`${REMINDER_HEAD}'s handoff block was not drawn as a card: ${problems.join('; ')}.`, 'Hand its entries over again, fixed: with the handoff tool, or in a corrected block.']
    : []

const mentionSentence = (names: readonly string[], blocks: boolean): string => {
  const one = names.length === 1
  if (!blocks) return `If ${one ? 'it was' : 'they were'} only mentioned, ignore this reminder.`
  return `If ${commandList(names)} ${one ? 'was' : 'were'} only mentioned, leave ${one ? 'it' : 'them'}.`
}

const namedSentences = (names: readonly string[], blocks: boolean): string[] => {
  if (!names.length) return []
  const them = names.length === 1 ? 'it' : 'them'
  return [
    `${blocks ? 'It also' : REMINDER_HEAD} named ${commandList(names)} in its text instead of handing ${them} over with the handoff tool.`,
    `If the user is to run ${them}, call the handoff tool now: it draws a card they can run ${them} from.`,
    ...needsOf(names),
    mentionSentence(names, blocks),
  ]
}

export const handoffReminder = ({ names, problems }: Reminder): string =>
  [...blockSentences(problems), ...namedSentences(names, problems.length > 0), 'Do not repeat the rest of your reply.'].join(' ')

export const reminderTopic = ({ names, problems }: Reminder): string =>
  [...(names.length ? [`hand over ${commandList(names)}`] : []), ...(problems.length ? ['fix its handoff block'] : [])].join(' and ')
