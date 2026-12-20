import type { TurnStepToolUse } from 'claude-code'

import { SLASH, SLASH_NAME } from './cards'
import { isDraftLang } from './draft'
import type { Handoff } from './handoff'
import { HANDOFF_TOOL, isHandoffLang, parseHandoff, toolHandoff } from './handoff'
import { FENCE, closerOf } from './markdown'
import { NOTES_RUN_ID, NOTES_SHOWN } from './notes'
import { STEPS_TOOL, toolSteps } from './steps'

const NAME = `${SLASH_NAME}(?![\\w:/-]|\\.\\w)`

const MENTION = new RegExp(`(?<![\\w/.~\\\\$@:-])${NAME}`, 'g')

const LEADING = new RegExp(`^${NAME}`)

const ALIASES: readonly (readonly string[])[] = [[NOTES_SHOWN, NOTES_RUN_ID]]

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

const blocksHanded = (blocks: readonly (readonly string[])[]): string[] =>
  blocks.length ? claudeCommands(parseHandoff(blocks.flatMap((lines, i) => (i ? ['', ...lines] : lines)))) : []

export type ReplyScan = { named: string[]; handed: string[] }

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
  return { named: [...new Set(named)], handed: blocksHanded(blocks) }
}

const canonical = (name: string): string => ALIASES.find(group => group.includes(name))?.[0] ?? name

export const unhanded = (named: readonly string[], commands: readonly { name: string }[], handed: readonly string[]): string[] => {
  const known = new Set(commands.map(c => canonical(c.name)))
  const given = new Set(handed.map(canonical))
  return named.filter(name => known.has(canonical(name)) && !given.has(canonical(name)))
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

export const REMINDER_HEAD = 'prismantis: your last reply named'

export const handoffReminder = (names: readonly string[]): string => {
  const one = names.length === 1
  const listed = names.map(name => `/${name}`).join(', ')
  return [
    `${REMINDER_HEAD} ${listed} in its text instead of handing ${one ? 'it' : 'them'} over with the handoff tool.`,
    `If the user is to run ${one ? 'it' : 'them'}, call the handoff tool now: it draws a card they can run ${one ? 'it' : 'them'} from.`,
    `If ${one ? 'it was' : 'they were'} only mentioned, say so in one line.`,
    'Do not repeat the rest of your reply.',
  ].join(' ')
}
