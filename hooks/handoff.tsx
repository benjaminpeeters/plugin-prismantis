import type { ElementTable, RenderElement } from 'claude-code'

import type { Block } from './markdown'
import type { CardEntry, CardTools, Line } from './cards'
import { FRAME, GAPS, MIN_COMMAND_ROOM, PROMPT, PROMPT_WIDTH, SLASH, badgeWidthOf, buttonsWidth, cardGlyph, commandPieces, drawEntry, entryWidth, markCell, paintPlaces, runCellWidth, runMark, runnable, textRoom } from './cards'
import type { Opened, Opening, Places, TerminalWhere, Where } from './places'
import { ANY_TERMINAL, OPENS_SCHEMA, SHORT_LINE, WHERE_SCHEMA, anyTerminalProblems, isObject, noteOpening, oneLine, oneOf, openedFrom, openingOf, placeName, placeProblems, terminalWhere, trimmed, verbatim, whereOf } from './places'
import type { CopyButton, DrawnBlock } from './render'
import { fitText, glyphButton } from './render'
import type { Style } from './theme'

// A ```handoff block lists what the person runs themselves: CLAUDE: lines go in the Claude Code
// prompt, CMD: lines in a terminal shell. Each entry's explanation follows as indented # lines,
// `# expect:` naming the outcome; `CMD: |` takes the next lines indented 4 spaces as one command.

export type HandoffKey = 'CLAUDE' | 'CMD'

export type EntryFields = { why: string; expect?: string; failure?: string; warning?: string; details?: string }

const KIND_NAMES = ['claude', 'terminal'] as const

type EntryKind = (typeof KIND_NAMES)[number]

type BlockEntry = { source: 'block'; key: HandoffKey; command: string; notes: string[] }

type ToolEntry = { source: 'tool'; command: string; fields: EntryFields; opens?: Opening } & ({ key: 'CLAUDE'; where: Where } | { key: 'CMD'; where: TerminalWhere })

export type HandoffEntry = BlockEntry | ToolEntry

export type Handoff = { ok: true; entries: HandoffEntry[] } | { ok: false; problems: string[] }

const ENTRY = /^(CLAUDE|CMD):\s*(.*)$/

const OTHER_KEY = /^([A-Za-z][\w-]*):(\s|$)/

const NOTE = /^ {1,3}#\s?(.*)$/

const CONTINUED = /^ {4}(.*)$/

export const isHandoffLang = (lang: string): boolean => lang.toLowerCase() === 'handoff'

const isExpect = (note: string): boolean => /^expect:/i.test(note)

const entryProblems = (e: BlockEntry & { block: boolean }): string[] => {
  const name = e.command.split('\n')[0] || `${e.key}: |`
  const problems: string[] = []
  if (!e.command) problems.push(e.block ? `${e.key}: | has no command lines indented 4 spaces` : `${e.key}: has no command`)
  if (e.key === 'CMD' && SLASH.test(e.command)) problems.push(`CMD: ${name} is a slash command: key it CLAUDE:`)
  if (!e.notes.length) problems.push(`${name} has no # explanation`)
  return problems
}

export const parseHandoff = (lines: readonly string[]): Handoff => {
  const entries: (BlockEntry & { block: boolean })[] = []
  const problems: string[] = []
  for (const [i, line] of lines.entries()) {
    const last = entries[entries.length - 1]
    const entry = ENTRY.exec(line)
    if (entry) {
      const block = entry[2]!.trim() === '|'
      entries.push({ source: 'block', key: entry[1] as HandoffKey, command: block ? '' : entry[2]!.trim(), notes: [], block })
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

const short = (what: string) => `${what}; one line of at most ${SHORT_LINE} characters`

const FIELD_SCHEMAS = {
  command: { type: 'string', description: 'The exact command. Kind claude: one line starting with /. Kind terminal: a shell command, several lines allowed, copied exactly as given' },
  kind: { type: 'string', enum: [...KIND_NAMES], description: 'claude: typed at a Claude Code prompt; terminal: run in a terminal shell' },
  where: WHERE_SCHEMA,
  opens: OPENS_SCHEMA,
  purpose: { type: 'string', maxLength: SHORT_LINE, description: short('What it does, for the user') },
  expect: { type: 'string', maxLength: SHORT_LINE, description: short('Optional: what the user sees when it works') },
  failure: { type: 'string', maxLength: SHORT_LINE, description: short('Optional: what a failure means or what to do then') },
  warning: { type: 'string', maxLength: SHORT_LINE, description: short('Optional: what the user must not miss (timing, a risk)') },
  details: { type: 'string', description: 'Optional: a longer explanation, shown folded under the entry' },
} as const

type ToolField = keyof typeof FIELD_SCHEMAS

const TOOL_FIELDS = Object.keys(FIELD_SCHEMAS) as ToolField[]

const REQUIRED_FIELDS = ['command', 'kind', 'where', 'purpose'] as const satisfies readonly ToolField[]

const TEXT_FIELDS = TOOL_FIELDS.filter(name => name !== 'opens' && name !== 'where')

const SHORT_LINES = ['purpose', 'expect', 'failure', 'warning'] as const satisfies readonly ToolField[]

export const handoffToolSpec = (style: Pick<Style, 'steps'>) => ({
  name: HANDOFF_TOOL_NAME,
  description: [
    'Hand the user a command to run themselves: a Claude Code input (kind "claude"), such as /reload-plugins, /add-dir <folder> or /config, or a shell command for a terminal (kind "terminal"), such as one that needs sudo or an interactive login.',
    'Call it when the user must type or run one or a few commands, at the point of your reply where they need it, instead of naming the command in prose, inline code or a code block.',
    ...(style.steps ? ['When the user has to do more than one thing in order, or anything in another place (another session, a terminal tab), call the steps tool instead: one call per set, every action a numbered step that says where it happens; its command steps draw as these same cards.'] : []),
    'It draws a card with the command, your explanation, a copy button, a button that asks you to explain it, and, for a Claude Code input in this session, a button that runs it; do not repeat the command in your reply.',
    'Every entry says where it happens: "here" for this session (a Claude Code input only), else a place\'s name. A place another card or step opened keeps its name; a place new to this entry is opened by it: give opens { name, is } and the same name in where, such as a terminal command for a new terminal tab named "Shell #1"; name places by kind and number, counted per kind across the conversation: "Shell #1", "Session #1", then "Shell #2". A vague name ("another session", "a terminal") is refused. A lone terminal command that nothing after it uses, such as a sudo install, may give where "any terminal", with no opens; a second entry in "any terminal" is refused: name the tab instead.',
    'A terminal command may span several lines (a heredoc, a short script); it is copied exactly as given.',
    `purpose, expect, failure and warning are each one short line (at most ${SHORT_LINE} characters); anything longer goes in details, which the card folds behind a button.`,
    'Give expect, failure and warning only when they tell the user something they could not guess.',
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
})

const isKind = oneOf(KIND_NAMES)

const enumProblems = (at: string, name: string, value: string | undefined, list: readonly string[]): string[] =>
  value === undefined || list.includes(value) ? [] : [`${at}.${name} ${value} is not one of ${list.join(', ')}`]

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

const shortProblems = (at: string, fields: Record<string, unknown>): string[] =>
  SHORT_LINES.flatMap(name => oneLine(at, name, trimmed(fields[name]), SHORT_LINE, 'put the rest in details'))

const shapeProblems = (at: string, fields: Record<string, unknown>): string[] => [
  ...Object.keys(fields).filter(name => !(TOOL_FIELDS as readonly string[]).includes(name)).map(name => `${at}.${name} is not a field (use ${TOOL_FIELDS.join(', ')})`),
  ...REQUIRED_FIELDS.filter(name => name !== 'where' && trimmed(fields[name]) === undefined).map(name => `${at}.${name} is missing or empty`),
  ...TEXT_FIELDS.filter(name => fields[name] !== undefined && typeof fields[name] !== 'string').map(name => `${at}.${name} is not text`),
]

type EntryRead = { ok: true; entry: ToolEntry } | { ok: false; problems: string[] }

const optionalFields = (fields: Record<string, unknown>): Partial<EntryFields> =>
  Object.fromEntries((['expect', 'failure', 'warning', 'details'] as const).flatMap(name => {
    const value = trimmed(fields[name])
    return value === undefined ? [] : [[name, value]]
  }))

const entryOf = (raw: unknown, i: number, opened: Opened): EntryRead => {
  const at = `entries[${i}]`
  if (!isObject(raw)) return { ok: false, problems: [`${at} is not an object`] }
  const rawKind = trimmed(raw.kind)
  const kind = isKind(rawKind) ? rawKind : undefined
  const command = kind === 'terminal' ? verbatim(raw.command) : trimmed(raw.command)
  const place = whereOf(at, raw.where)
  const opening = openingOf(at, raw.opens, opened.thisCall)
  const problems = [
    ...shapeProblems(at, raw), ...enumProblems(at, 'kind', rawKind, KIND_NAMES), ...place.problems, ...opening.problems,
    ...(kind !== undefined && place.where !== undefined ? placeProblems(at, kind, place.where, opening.opening, opened) : []),
    ...shortProblems(at, raw), ...commandProblems(at, kind, command),
  ]
  noteOpening(opened, opening.opening)
  if (problems.length || command === undefined || kind === undefined || place.where === undefined) return { ok: false, problems }
  const body = { source: 'tool' as const, command, fields: { why: trimmed(raw.purpose)!, ...optionalFields(raw) }, ...(opening.opening ? { opens: opening.opening } : {}) }
  return { ok: true, entry: kind === 'claude' ? { key: 'CLAUDE', where: place.where, ...body } : { key: 'CMD', where: terminalWhere(at, place.where), ...body } }
}

export const toolHandoff = (input: unknown, earlier: Places | 'drawn'): Handoff => {
  const entries = isObject(input) ? input.entries : undefined
  if (!Array.isArray(entries) || !entries.length) return { ok: false, problems: ['entries must be a non-empty array'] }
  const opened = openedFrom(earlier)
  const read = entries.map((raw, i) => entryOf(raw, i, opened))
  const wheres = read.map(r => (r.ok ? r.entry.where : undefined))
  const firstAny = wheres.indexOf(ANY_TERMINAL)
  const again = anyTerminalProblems(i => `entries[${i}]`, wheres.map((where, i) => (i === firstAny ? undefined : where)), 'not a second command in the same unnamed tab')
  const problems = [...read.flatMap(r => (r.ok ? [] : r.problems)), ...again]
  return problems.length ? { ok: false, problems } : { ok: true, entries: read.flatMap(r => (r.ok ? [r.entry] : [])) }
}

export const handoffOpenings = (handoff: Extract<Handoff, { ok: true }>): Opening[] => handoff.entries.flatMap(e => (e.source === 'tool' && e.opens ? [e.opens] : []))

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

export const HANDOFF_FORMAT = 'the format is in plugin-display-hint, plugin/note.md'

const handoffRejection = (problems: readonly string[]): string =>
  [...problems.map(problem => `✗ handoff: ${problem}`), `✗ handoff: not drawn as a card; ${HANDOFF_FORMAT}`].join('\n')

const linesOf = (e: HandoffEntry): Line[] =>
  e.source === 'tool'
    ? [
        { kind: 'why', text: e.fields.why },
        ...(e.fields.expect ? [{ kind: 'expect' as const, text: e.fields.expect }] : []),
        ...(e.fields.failure ? [{ kind: 'failure' as const, text: e.fields.failure }] : []),
        ...(e.fields.warning ? [{ kind: 'warning' as const, text: e.fields.warning }] : []),
      ]
    : e.notes.map(note => (isExpect(note) ? { kind: 'expect', text: note.replace(/^expect:\s*/i, '') } : { kind: null, text: note }))

export const cardOf = (e: HandoffEntry): CardEntry => {
  const base: CardEntry = { kind: e.key === 'CLAUDE' ? 'claude' : 'terminal', text: e.command, lines: linesOf(e) }
  if (e.source === 'block') return base
  return { ...base, where: e.where, ...(e.opens ? { opens: e.opens } : {}), ...(e.fields.details !== undefined ? { details: e.fields.details } : {}) }
}

export const explainPrompt = (command: string): string => `Before I run it, explain what this does, what it changes and what can go wrong:\n\n\`\`\`\n${command}\n\`\`\``

export type HandoffCard = CardTools & { copyAll: CopyButton; span?: number | undefined }

export const drawHandoff = (el: ElementTable, style: Style, { entries }: Extract<Handoff, { ok: true }>, card: HandoffCard, key: string, columns: number): RenderElement => {
  const { Box } = el
  const t = style.theme
  const cards = entries.map(cardOf)
  const layout = style.handoffCard
  const indent = layout.layout === 'stacked' ? layout.indent : 0
  const badgeWidth = Math.max(...cards.map(e => badgeWidthOf(style, e)))
  const runs = cards.some(e => runnable(e) !== undefined)
  const button = buttonsWidth(style, cards.map(e => e.kind), runs)
  const longest = Math.max(0, ...cards.map(e => entryWidth(style, e)))
  const inner = layout.layout === 'column' ? badgeWidth + GAPS + longest + button : Math.max(longest + button + indent, badgeWidth + GAPS + button)
  const cardWidth = Math.min(columns, card.span ?? FRAME + inner)
  const room = textRoom(style, cardWidth - FRAME, badgeWidth, button)
  const paint = paintPlaces(style, cards, card.places)
  const all = entries.length > 1 ? card.copyAll(entries.map(e => e.command).join('\n'), `${key}.all`, `${style.copyIcon} all`) : null
  return (
    <Box key={key} flexDirection="column" alignSelf="flex-start">
      <Box width={cardWidth} borderStyle="round" borderColor={t.codeComment} paddingX={1} flexDirection="column" rowGap={1}>
        {cards.map((e, i) => drawEntry(el, style, e, card, { key, i, foldId: `${card.scope}${key}.${i}`, room, badgeWidth, runs, paint, reply: answer => answer }))}
        {all ? <Box key="all" flexDirection="row" justifyContent="flex-end">{all}</Box> : null}
      </Box>
    </Box>
  )
}

export type CalledCard = { id: string; handoff: Extract<Handoff, { ok: true }> }

export type Jump = (id: string) => () => Promise<void>

const waitingLabel = (commands: number): string => `[↑ ${commands === 1 ? 'a command is' : `${commands} commands are`} waiting for you]`

const LIST_INDENT = 2

type Listed = { id: string; key: string; entry: CardEntry; i: number }

const listedRow = (el: ElementTable, style: Style, card: HandoffCard, jump: Jump, runs: boolean, room: number, { id, key, entry, i }: Listed): RenderElement => {
  const { Box, Button, Text } = el
  const slash = runnable(entry)
  const rows = entry.text.split('\n')
  const shown = fitText(rows.length > 1 ? `${rows[0]} …` : rows[0]!, room)
  const mark = runMark(card.scope, key, i)
  const runCell = slash
    ? [markCell(el, style, card.marks[mark]), card.run(slash, { line: entry.text, key: `pointer.${key}.run${i}`, mark })]
    : [<Box key="mark" width={runCellWidth(style)} flexShrink={0} />]
  return (
    <Box key={`${key}.${i}`} flexDirection="row">
      {runs ? runCell : null}
      {style.handoffPrompt ? <Box key="prompt" width={PROMPT_WIDTH} flexShrink={0}><Text dimColor>{PROMPT[entry.kind]}</Text></Box> : null}
      <Button key={`pointer.${key}.go${i}`} plain label={`go to ${rows[0]}`} onPress={jump(id)}>
        {commandPieces(style, entry.kind, shown).map((p, n) => <Text key={`p${n}`} color={p.color}>{p.text}</Text>)}
      </Button>
    </Box>
  )
}

export const drawPointer = (el: ElementTable, style: Style, cards: readonly CalledCard[], card: HandoffCard, jump: Jump, columns: number): RenderElement | null => {
  const { Box, Button } = el
  const listed = cards.flatMap(c => c.handoff.entries.map((entry, i) => ({ id: c.id, key: `h${c.id}`, entry: cardOf(entry), i })))
  if (!listed.length) return null
  const toggle = card.fold(`${card.scope}h${cards[0]!.id}.pointer`, 'pointer.fold', 'commands')
  const runs = listed.some(l => runnable(l.entry))
  const room = Math.max(MIN_COMMAND_ROOM, columns - LIST_INDENT - (runs ? runCellWidth(style) : 0) - (style.handoffPrompt ? PROMPT_WIDTH : 0))
  return (
    <Box key="handoff.pointer" flexDirection="column">
      <Box key="head" flexDirection="row" columnGap={1}>
        <Button key="pointer" plain dimColor label={waitingLabel(listed.length)} onPress={jump(cards[0]!.id)} />
        {toggle ? glyphButton(el, cardGlyph(style.listIcon), toggle.element, 'pointer.fold') : null}
      </Box>
      {toggle && !toggle.folded ? <Box key="list" flexDirection="column" paddingLeft={LIST_INDENT}>{listed.map(l => listedRow(el, style, card, jump, runs, room, l))}</Box> : null}
    </Box>
  )
}

const SHELL_1 = placeName('Shell #1')

export const HANDOFF_SAMPLE: Extract<Handoff, { ok: true }> = {
  ok: true,
  entries: [
    {
      source: 'tool',
      key: 'CLAUDE',
      command: '/reload-plugins',
      where: 'here',
      fields: { why: 'Loads the plugin you just changed', expect: 'A line saying the plugins reloaded', failure: 'A plugin error: open /plugin to read it' },
    },
    {
      source: 'tool',
      key: 'CMD',
      command: 'git -C ~/projects/app log --oneline --since="2 weeks ago"',
      where: SHELL_1,
      opens: { name: SHELL_1, is: 'terminal' },
      fields: { why: 'Lists what changed lately', details: 'One line per commit, newest first. Drop --since to see the whole history.' },
    },
  ],
}

export const drawnHandoff = (el: ElementTable, style: Style, lines: readonly string[], card: HandoffCard, key: string, columns: number): DrawnBlock => {
  const handoff = parseHandoff(lines)
  return handoff.ok ? { element: drawHandoff(el, style, handoff, card, key, columns) } : { warning: handoffRejection(handoff.problems) }
}
