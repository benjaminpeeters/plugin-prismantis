import type { ElementTable, RenderElement } from 'claude-code'

import type { Block } from './markdown'
import type { RunMark } from '../types'
import type { CopyButton, DrawnBlock } from './render'
import { fitText, foldRows, previewBand, shellSegments, width } from './render'
import type { Style } from './theme'

// A ```handoff block lists what the person runs themselves: CLAUDE: lines go in the Claude Code
// prompt, CMD: lines in a terminal shell. Each entry's explanation follows as indented # lines,
// `# expect:` naming the outcome; `CMD: |` takes the next lines indented 4 spaces as one command.

export type HandoffKey = 'CLAUDE' | 'CMD'

export type EntryFields = { why: string; expect?: string; failure?: string; details?: string }

const KIND_NAMES = ['claude', 'terminal'] as const

type EntryKind = (typeof KIND_NAMES)[number]

export const SESSIONS = ['here', 'other'] as const

export type EntrySession = (typeof SESSIONS)[number]

type EntryBody = { command: string; notes: string[]; fields?: EntryFields }

export type HandoffEntry = (EntryBody & { key: 'CLAUDE'; session?: EntrySession }) | (EntryBody & { key: 'CMD'; session?: never })

export type DetailsFold = (id: string, key: string, noun: string) => { folded: boolean; element: RenderElement } | null

export type Handoff = { ok: true; entries: HandoffEntry[] } | { ok: false; problems: string[] }

export type SlashCommand = { command: string; args: string }

export type RunTarget = { line: string; key: string; mark: string }

export type RunButton = (slash: SlashCommand, target: RunTarget) => RenderElement | null

const ENTRY = /^(CLAUDE|CMD):\s*(.*)$/

const OTHER_KEY = /^([A-Za-z][\w-]*):(\s|$)/

const NOTE = /^ {1,3}#\s?(.*)$/

const CONTINUED = /^ {4}(.*)$/

const SLASH_NAME = '/([\\w:-]+)'

const SLASH = new RegExp(`^${SLASH_NAME}(?:\\s+([\\s\\S]*))?$`)

const SLASH_HEAD = new RegExp(`^(${SLASH_NAME})(.*)$`)

export const isHandoffLang = (lang: string): boolean => lang.toLowerCase() === 'handoff'

// A card's icons are padded so each click target is three cells wide, not one.
export const cardGlyph = (glyph: string): string => ` ${glyph} `

const slashCommand = (e: HandoffEntry): SlashCommand | undefined => {
  const match = e.key === 'CLAUDE' && !e.command.includes('\n') ? SLASH.exec(e.command) : null
  return match ? { command: match[1]!, args: (match[2] ?? '').trim() } : undefined
}

const runnable = (e: HandoffEntry): SlashCommand | undefined => (e.session === 'other' ? undefined : slashCommand(e))

const isExpect = (note: string): boolean => /^expect:/i.test(note)

const entryProblems = (e: HandoffEntry & { block: boolean }): string[] => {
  const name = e.command.split('\n')[0] || `${e.key}: |`
  const problems: string[] = []
  if (!e.command) problems.push(e.block ? `${e.key}: | has no command lines indented 4 spaces` : `${e.key}: has no command`)
  if (e.key === 'CMD' && SLASH.test(e.command)) problems.push(`CMD: ${name} is a slash command: key it CLAUDE:`)
  if (!e.notes.length) problems.push(`${name} has no # explanation`)
  return problems
}

export const parseHandoff = (lines: readonly string[]): Handoff => {
  const entries: (HandoffEntry & { block: boolean })[] = []
  const problems: string[] = []
  for (const [i, line] of lines.entries()) {
    const last = entries[entries.length - 1]
    const entry = ENTRY.exec(line)
    if (entry) {
      const block = entry[2]!.trim() === '|'
      entries.push({ key: entry[1] as HandoffKey, command: block ? '' : entry[2]!.trim(), notes: [], block })
      continue
    }
    if (line.trim() === '') continue
    const note = NOTE.exec(line)
    const continued = CONTINUED.exec(line)
    if (last?.block && !last.notes.length && continued) {
      last.command = last.command ? `${last.command}\n${continued[1]}` : continued[1]!
      continue
    }
    if (last && note) {
      last.notes.push(note[1]!.trim().replace(/^expect:\s*/i, 'expect: '))
      continue
    }
    const other = OTHER_KEY.exec(line)
    problems.push(other ? `line ${i + 1}: unknown key ${other[1]}: (use CLAUDE: or CMD:)` : `line ${i + 1} is outside any entry: ${line.trim()}`)
  }
  problems.push(...entries.flatMap(entryProblems))
  if (!entries.length && !problems.length) problems.push('no CLAUDE: or CMD: entry')
  return problems.length ? { ok: false, problems } : { ok: true, entries: entries.map(({ block: _, ...e }) => e) }
}

const HANDOFF_TOOL_NAME = 'handoff'

export const HANDOFF_TOOL = `mcp__prismantis__${HANDOFF_TOOL_NAME}`

export const SHORT_FIELD = 60

const short = (what: string) => `${what}; one line of at most ${SHORT_FIELD} characters`

const FIELD_SCHEMAS = {
  command: { type: 'string', description: 'The exact command. Kind claude: one line starting with /. Kind terminal: a shell command, several lines allowed, copied exactly as given' },
  kind: { type: 'string', enum: [...KIND_NAMES], description: 'claude: typed at a Claude Code prompt; terminal: run in a terminal shell' },
  session: { type: 'string', enum: [...SESSIONS], description: 'Kind claude only, and required there. here: the user types it in this session (the card can run it); other: in another session' },
  purpose: { type: 'string', maxLength: SHORT_FIELD, description: short('What it does, for the user') },
  expect: { type: 'string', maxLength: SHORT_FIELD, description: short('Optional: what the user sees when it works') },
  failure: { type: 'string', maxLength: SHORT_FIELD, description: short('Optional: what a failure means or what to do then') },
  details: { type: 'string', description: 'Optional: a longer explanation, shown folded under the entry' },
} as const

type ToolField = keyof typeof FIELD_SCHEMAS

const TOOL_FIELDS = Object.keys(FIELD_SCHEMAS) as ToolField[]

const REQUIRED_FIELDS = ['command', 'kind', 'purpose'] as const satisfies readonly ToolField[]

const SHORT_FIELDS = ['purpose', 'expect', 'failure'] as const satisfies readonly ToolField[]

export const HANDOFF_TOOL_SPEC = {
  name: HANDOFF_TOOL_NAME,
  description: [
    'Hand the user a command to run themselves: a Claude Code input (kind "claude"), such as /reload-plugins, /add-dir <folder> or /config, or a shell command for a terminal (kind "terminal"), such as one that needs sudo or an interactive login.',
    'Call it whenever the user must type or run such a command, at the point of your reply where they need it, instead of naming the command in prose, inline code or a code block.',
    'It draws a card with the command, your explanation, a copy button, a button that asks you to explain it, and, for a Claude Code input in this session, a button that runs it; do not repeat the command in your reply.',
    'For kind "claude", session says where the user types it: "here" for this session, "other" for another session (a new or cage session, another terminal tab), where the run button would be wrong. A terminal entry has no session.',
    'A terminal command may span several lines (a heredoc, a short script); it is copied exactly as given.',
    `purpose, expect and failure are each one short line (at most ${SHORT_FIELD} characters); anything longer goes in details, which the card folds behind a button.`,
    'Give expect and failure only when they tell the user something they could not guess.',
  ].join(' '),
  inputSchema: {
    type: 'object',
    properties: {
      entries: {
        type: 'array',
        minItems: 1,
        description: 'One entry per input, in the order the user should type them.',
        items: {
          type: 'object',
          properties: FIELD_SCHEMAS,
          required: [...REQUIRED_FIELDS],
          additionalProperties: false,
        },
      },
    },
    required: ['entries'],
    additionalProperties: false,
  },
  isDeferred: false,
}

const textOf = (fields: Record<string, unknown>, name: string): string | undefined => {
  const value = fields[name]
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

const oneOf =
  <T extends string>(list: readonly T[]) =>
  (value: string | undefined): value is T =>
    (list as readonly (string | undefined)[]).includes(value)

const isSession = oneOf(SESSIONS)

const isKind = oneOf(KIND_NAMES)

const enumProblems = (at: string, name: string, value: string | undefined, list: readonly string[]): string[] =>
  value === undefined || list.includes(value) ? [] : [`${at}.${name} ${value} is not one of ${list.join(', ')}`]

const sessionProblems = (at: string, kind: EntryKind | undefined, session: string | undefined, given: boolean): string[] => {
  const known = enumProblems(at, 'session', session, SESSIONS)
  switch (kind) {
    case 'terminal':
      return given ? [`${at}.session is only for kind claude: leave it out of a terminal command`] : []
    case 'claude':
      return session === undefined ? [`${at}.session is missing or empty: kind claude needs ${SESSIONS.join(' or ')}`] : known
    case undefined:
      return known
  }
}

const commandProblems = (at: string, kind: EntryKind | undefined, command: string | undefined): string[] => {
  if (command === undefined) return []
  switch (kind) {
    case 'terminal':
      return SLASH.test(command.trim()) ? [`${at}.command ${command.trim()} is a Claude Code input: give it kind claude`] : []
    case 'claude':
      if (command.includes('\n')) return [`${at}.command is more than one line: a Claude Code input is one line`]
      return SLASH.test(command) ? [] : [`${at}.command ${command} is not a Claude Code input: it must start with / (a shell command takes kind terminal)`]
    case undefined:
      return []
  }
}

const verbatim = (fields: Record<string, unknown>, name: string): string | undefined => {
  const value = fields[name]
  return typeof value === 'string' && value.trim() ? value.replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, '') : undefined
}

type EntryTarget = { kind: 'terminal' } | { kind: 'claude'; session: EntrySession }

const toolEntry = (body: EntryBody, target: EntryTarget): HandoffEntry => {
  switch (target.kind) {
    case 'terminal':
      return { key: 'CMD', ...body }
    case 'claude':
      return { key: 'CLAUDE', ...body, session: target.session }
  }
}

type EntryRead = { ok: true; entry: HandoffEntry } | { ok: false; problems: string[] }

const entryOf = (raw: unknown, i: number): EntryRead => {
  const at = `entries[${i}]`
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, problems: [`${at} is not an object`] }
  const fields = raw as Record<string, unknown>
  const unknown = Object.keys(fields).filter(name => !(TOOL_FIELDS as readonly string[]).includes(name)).map(name => `${at}.${name} is not a field (use ${TOOL_FIELDS.join(', ')})`)
  const missing = REQUIRED_FIELDS.filter(name => textOf(fields, name) === undefined).map(name => `${at}.${name} is missing or empty`)
  const typed = TOOL_FIELDS.filter(name => fields[name] !== undefined && typeof fields[name] !== 'string').map(name => `${at}.${name} is not text`)
  const long = SHORT_FIELDS.flatMap(name => {
    const value = textOf(fields, name)
    if (value === undefined) return []
    if (value.includes('\n')) return [`${at}.${name} is more than one line: keep it to one, put the rest in details`]
    return value.length > SHORT_FIELD ? [`${at}.${name} has ${value.length} characters, over ${SHORT_FIELD}: shorten it, put the rest in details`] : []
  })
  const rawKind = textOf(fields, 'kind')
  const kind = isKind(rawKind) ? rawKind : undefined
  const rawSession = textOf(fields, 'session')
  const session = isSession(rawSession) ? rawSession : undefined
  const command = kind === 'terminal' ? verbatim(fields, 'command') : textOf(fields, 'command')
  const problems = [
    ...unknown, ...missing, ...typed, ...enumProblems(at, 'kind', rawKind, KIND_NAMES), ...sessionProblems(at, kind, rawSession, fields.session !== undefined), ...long, ...commandProblems(at, kind, command),
  ]
  const target: EntryTarget | undefined = kind === 'terminal' ? { kind } : kind === 'claude' && session !== undefined ? { kind, session } : undefined
  if (problems.length || command === undefined || target === undefined) return { ok: false, problems }
  const optional = { expect: textOf(fields, 'expect'), failure: textOf(fields, 'failure'), details: textOf(fields, 'details') }
  const given = Object.fromEntries(Object.entries(optional).filter(([, value]) => value !== undefined))
  return { ok: true, entry: toolEntry({ command, notes: [], fields: { why: textOf(fields, 'purpose')!, ...given } }, target) }
}

export const toolHandoff = (input: unknown): Handoff => {
  const entries = input !== null && typeof input === 'object' ? (input as { entries?: unknown }).entries : undefined
  if (!Array.isArray(entries) || !entries.length) return { ok: false, problems: ['entries must be a non-empty array'] }
  const read = entries.map(entryOf)
  const problems = read.flatMap(r => (r.ok ? [] : r.problems))
  return problems.length ? { ok: false, problems } : { ok: true, entries: read.flatMap(r => (r.ok ? [r.entry] : [])) }
}

const isHandoff = (block: Block): block is Extract<Block, { kind: 'code' }> =>
  block.kind === 'code' && isHandoffLang(block.lang) && !block.isOpen

export const isHandoffCard = (block: Block): boolean => isHandoff(block)

// Every finished ```handoff block of a reply becomes one, after the last other block, so the
// person finds what to run in one place, at the end, whatever the order Claude wrote it in.
export const handoffLast = (blocks: Block[]): Block[] => {
  const found = blocks.filter(isHandoff)
  if (!found.length || (found.length === 1 && blocks[blocks.length - 1] === found[0])) return blocks
  const lines = found.flatMap((block, i) => (i ? ['', ...block.lines] : block.lines))
  const merged: Block = { kind: 'code', lang: found[0]!.lang, lines, raw: found.map(block => block.raw).join('\n\n') }
  return [...blocks.filter(block => !isHandoff(block)), merged]
}

const BADGE: Record<HandoffKey, string> = { CLAUDE: 'Claude Command', CMD: 'Terminal' }

// Border and padding on each side, and the gap after the badge.
const FRAME = 4
const GAPS = 2

export const HANDOFF_FORMAT = 'the format is in plugin-display-hint, plugin/note.md'

const handoffRejection = (problems: readonly string[]): string =>
  [...problems.map(problem => `✗ handoff: ${problem}`), `✗ handoff: not drawn as a card; ${HANDOFF_FORMAT}`].join('\n')

const LABELS = { why: 'why', expect: 'expect', failure: 'error' } as const

type LineKind = keyof typeof LABELS

const LABEL_WIDTH = Math.max(...Object.values(LABELS).map(label => label.length))

const LABEL_GAP = 1

const lineColor = ({ theme: t }: Style, kind: LineKind | null): string | undefined =>
  kind === 'expect' ? t.diffAdded : kind === 'failure' ? t.diffRemoved : t.codeComment

type Line = { kind: LineKind | null; text: string }

const linesOf = (e: HandoffEntry): Line[] =>
  e.fields
    ? [
        { kind: 'why', text: e.fields.why },
        ...(e.fields.expect ? [{ kind: 'expect' as const, text: e.fields.expect }] : []),
        ...(e.fields.failure ? [{ kind: 'failure' as const, text: e.fields.failure }] : []),
      ]
    : e.notes.map(note => (isExpect(note) ? { kind: 'expect', text: note.replace(/^expect:\s*/i, '') } : { kind: null, text: note }))

const lineWidth = (line: Line): number => (line.kind === null ? 0 : LABEL_WIDTH + LABEL_GAP) + width(line.text)

const drawLine = ({ Box, Text }: ElementTable, style: Style, line: Line, key: string): RenderElement => {
  const text = <Text color={lineColor(style, line.kind)} wrap="wrap">{line.text}</Text>
  if (line.kind === null) return <Box key={key}>{text}</Box>
  return (
    <Box key={key} flexDirection="row" columnGap={LABEL_GAP}>
      <Box width={LABEL_WIDTH} flexShrink={0}><Text dimColor>{LABELS[line.kind]}</Text></Box>
      <Box width={0} flexGrow={1}>{text}</Box>
    </Box>
  )
}

const drawDetails = ({ Box, Text }: ElementTable, style: Style, details: string | undefined, fold: DetailsFold, key: string, foldId: string): RenderElement[] => {
  if (details === undefined) return []
  const toggle = fold(`${foldId}.details`, `${key}.fold`, 'details')
  const text = <Box key={`${key}.text`} flexDirection="column">{details.split('\n').map((row, r) => <Text key={`r${r}`} color={style.theme.codeComment} wrap="wrap">{row}</Text>)}</Box>
  if (toggle === null) return [text]
  return toggle.folded ? [toggle.element] : [text, toggle.element]
}

const PROMPT: Record<HandoffKey, string> = { CLAUDE: '❯', CMD: '$' }

const PROMPT_WIDTH = 2

const bandOf = (style: Style): string | undefined => (style.handoffBand && style.background ? previewBand(style.theme, style.background) : undefined)

const commandExtra = (style: Style): number => (style.handoffPrompt ? PROMPT_WIDTH : 0) + (bandOf(style) ? 2 : 0)

type Piece = { text: string; color?: string }

const slashPieces = (style: Style, row: string): Piece[] => {
  const match = SLASH_HEAD.exec(row)
  return match ? [{ text: match[1]!, color: style.theme.codeCommand }, { text: match[3]!, color: style.theme.codeText }] : [{ text: row, color: style.theme.codeText }]
}

const commandPieces = (style: Style, e: HandoffEntry, row: string, syntax: boolean): Piece[] => {
  if (!syntax) return [{ text: row, color: style.theme.codeText }]
  if (e.key === 'CLAUDE') return slashPieces(style, row)
  return shellSegments(style, row).map(s => ({ text: s.text, color: s.color ?? style.theme.codeText }))
}

const MIN_COMMAND_ROOM = 10

export const foldedCommand = (command: string, room: number, lines: number | null): string | null => {
  if (lines === null) return null
  const folded = foldRows(command.split('\n'), room, lines)
  if (folded === null) return null
  const kept = folded.wrapped.flatMap((segments, i) => segments.slice(0, folded.keep[i]))
  return [...kept.slice(0, -1), fitText(`${(kept.at(-1) ?? '').trimEnd()}…`, room)].join('\n')
}

const drawCommand = (el: ElementTable, style: Style, e: HandoffEntry, key: string, room: number, fold: DetailsFold, foldId: string): RenderElement[] => {
  const { Box, Text } = el
  const band = bandOf(style)
  const cut = foldedCommand(e.command, room, style.handoffFold)
  const toggle = cut === null ? null : fold(`${foldId}.command`, `${key}.cmdfold`, 'full command')
  const shown = cut !== null && toggle?.folded ? cut : e.command
  const rows = shown.split('\n').map((row, r) => (
    <Text key={`r${r}`} wrap="wrap">
      {commandPieces(style, e, row, style.handoffHighlight).map((p, n) => <Text key={`p${n}`} color={p.color}>{p.text}</Text>)}
    </Text>
  ))
  return [
    <Box key={`${key}.command`} flexDirection="row" backgroundColor={band} paddingX={band ? 1 : 0}>
      {style.handoffPrompt ? <Box key="prompt" width={PROMPT_WIDTH} flexShrink={0}><Text dimColor>{PROMPT[e.key]}</Text></Box> : null}
      <Box key="rows" width={0} flexGrow={1} flexDirection="column">{rows}</Box>
    </Box>,
    ...(toggle ? [toggle.element] : []),
  ]
}

export type AskButton = (command: string, key: string) => RenderElement | null

export const explainPrompt = (command: string): string => `Before I run it, explain what this does, what it changes and what can go wrong:\n\n\`\`\`\n${command}\n\`\`\``

export type HandoffCard = {
  copyEntry: CopyButton
  copyAll: CopyButton
  run: RunButton
  ask: AskButton
  fold: DetailsFold
  marks: Readonly<Record<string, RunMark>>
  scope: string
}

const MARK_WIDTH = 1

const OTHER_SESSION = 'in another session'

export const drawHandoff = (el: ElementTable, style: Style, { entries }: Extract<Handoff, { ok: true }>, card: HandoffCard, key: string, columns: number): RenderElement => {
  const { Box, Text } = el
  const { copyEntry, run, fold, ask, copyAll, marks, scope } = card
  const t = style.theme
  const color = (k: HandoffKey) => (k === 'CLAUDE' ? t.link : t.codeCommand)
  const layout = style.handoffCard
  const indent = layout.layout === 'stacked' ? layout.indent : 0
  const tag = (e: HandoffEntry) => (e.session === 'other' ? GAPS + width(OTHER_SESSION) : 0)
  const badgeWidth = Math.max(...entries.map(e => width(BADGE[e.key]) + tag(e)))
  const runs = entries.some(runnable)
  const glyphs = (runs ? cardGlyph(style.runIcon) : '') + cardGlyph(style.explainIcon) + (style.copyButtons ? cardGlyph(style.copyIcon) : '')
  const button = 2 + width(glyphs) + (runs ? MARK_WIDTH : 0)
  const longest = Math.max(0, ...entries.flatMap(e => [...e.command.split('\n').map(row => width(row) + commandExtra(style)), ...linesOf(e).map(lineWidth)]))
  const inner = layout.layout === 'column' ? badgeWidth + GAPS + longest + button : Math.max(longest + button + indent, badgeWidth + GAPS + button)
  const natural = FRAME + inner
  const cardWidth = Math.min(columns, natural)
  const beside = layout.layout === 'column' ? badgeWidth + GAPS + button : indent
  const commandRoom = Math.max(MIN_COMMAND_ROOM, cardWidth - FRAME - beside - commandExtra(style))
  const markOf = (i: number) => `${scope}${key}.run${i}`
  const markCell = (i: number) => {
    const mark = marks[markOf(i)]
    const glyph = mark === 'ran' ? '✓' : mark === 'failed' ? '✗' : ''
    return <Box key="mark" width={MARK_WIDTH} flexShrink={0}><Text color={mark === 'ran' ? t.diffAdded : t.diffRemoved}>{glyph}</Text></Box>
  }
  const buttons = (e: HandoffEntry, i: number) => {
    const slash = runnable(e)
    return (
      <Box key="buttons" flexShrink={0} flexDirection="row">
        {slash ? markCell(i) : runs ? <Box key="mark" width={MARK_WIDTH + width(cardGlyph(style.runIcon))} flexShrink={0} /> : null}
        {slash ? run(slash, { line: e.command, key: `${key}.run${i}`, mark: markOf(i) }) : null}
        {ask(e.command, `${key}.ask${i}`)}
        {copyEntry(e.command, `${key}.copy${i}`)}
      </Box>
    )
  }
  const all = entries.length > 1 ? copyAll(entries.map(e => e.command).join('\n'), `${key}.all`, `${style.copyIcon} all`) : null
  const body = (e: HandoffEntry, i: number) => [
    ...drawCommand(el, style, e, `${key}.${i}`, commandRoom, fold, `${scope}${key}.${i}`),
    ...linesOf(e).map((line, n) => drawLine(el, style, line, `n${n}`)),
    ...drawDetails(el, style, e.fields?.details, fold, `${key}.${i}`, `${scope}${key}.${i}`),
  ]
  const badge = (e: HandoffEntry) => (
    <Text key="badge" bold color={color(e.key)}>
      {BADGE[e.key]}
      {e.session === 'other' ? <Text key="tag" bold={false} dimColor>{`${' '.repeat(GAPS)}${OTHER_SESSION}`}</Text> : null}
    </Text>
  )
  const entry = (e: HandoffEntry, i: number) => {
    if (layout.layout === 'column') {
      return (
        <Box key={`${key}.${i}`} flexDirection="row" columnGap={GAPS}>
          <Box width={badgeWidth} flexShrink={0}>{badge(e)}</Box>
          <Box width={0} flexGrow={1} flexDirection="column">{body(e, i)}</Box>
          {buttons(e, i)}
        </Box>
      )
    }
    return (
      <Box key={`${key}.${i}`} flexDirection="column">
        <Box flexDirection="row" columnGap={GAPS}>
          <Box flexGrow={1}>{badge(e)}</Box>
          {buttons(e, i)}
        </Box>
        <Box flexDirection="column" paddingLeft={indent}>{body(e, i)}</Box>
      </Box>
    )
  }
  return (
    <Box key={key} flexDirection="column" alignSelf="flex-start">
      <Box width={cardWidth} borderStyle="round" borderColor={t.codeComment} paddingX={1} flexDirection="column" rowGap={1}>
        {entries.map(entry)}
        {all ? <Box key="all" flexDirection="row" justifyContent="flex-end">{all}</Box> : null}
      </Box>
    </Box>
  )
}

export const HANDOFF_SAMPLE: Extract<Handoff, { ok: true }> = {
  ok: true,
  entries: [
    {
      key: 'CLAUDE',
      command: '/reload-plugins',
      notes: [],
      session: 'here',
      fields: { why: 'Loads the plugin you just changed', expect: 'A line saying the plugins reloaded', failure: 'A plugin error: open /plugin to read it' },
    },
    {
      key: 'CMD',
      command: 'git -C ~/projects/app log --oneline --since="2 weeks ago"',
      notes: [],
      fields: { why: 'Lists what changed lately', details: 'One line per commit, newest first. Drop --since to see the whole history.' },
    },
  ],
}

export const drawnHandoff = (el: ElementTable, style: Style, lines: readonly string[], card: HandoffCard, key: string, columns: number): DrawnBlock => {
  const handoff = parseHandoff(lines)
  return handoff.ok ? { element: drawHandoff(el, style, handoff, card, key, columns) } : { warning: handoffRejection(handoff.problems) }
}
