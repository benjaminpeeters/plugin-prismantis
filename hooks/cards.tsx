import type { ElementTable, RenderElement } from 'claude-code'

import type { CommandShell, RunMark } from '../types'
import type { CardKind, Opening } from './places'
import { HERE, opensElsewhere } from './places'
import type { CopyButton } from './render'
import type { ShellTools } from './runs'
import { fitText, foldRows, headingColor, markText, previewBand, shellSegments, softBand, width } from './render'
import type { PlaceStyle, Style, Theme } from './theme'

export type SlashCommand = { command: string; args: string }

export type RunTarget = { line: string; key: string; mark: string }

export type RunButton = (slash: SlashCommand, target: RunTarget) => RenderElement | null

export type AskButton = (command: string, key: string) => RenderElement | null

export type FillButton = (text: string, label: string, key: string) => RenderElement

export type FoldFace = { face: (folded: boolean) => RenderElement; label?: string; close?: string }

export type DetailsFold = (id: string, key: string, noun: string, look?: FoldFace) => { folded: boolean; element: RenderElement } | null

export type LineKind = 'why' | 'expect' | 'failure' | 'warning'

export type Line = { kind: LineKind | null; text: string }

export type CardEntry = { kind: CardKind; text: string; where?: string; opens?: Opening; lines: Line[]; details?: string; answers?: string[] }

export type EntryRun = { cell: RenderElement[]; below: RenderElement[] }

export type EntryPin = { glyph: string; ink: string | undefined; pinned: (i: number) => boolean; press: (i: number) => void; label: (pinned: boolean) => string }

export type CardTools = { copy: CopyButton; run: RunButton; ask: AskButton; fill: FillButton; fold: DetailsFold; marks: Readonly<Record<string, RunMark>>; scope: string; places: readonly string[]; shell: ShellTools | null; pin: EntryPin | null }

export type RunCardTools = CardTools & { entryRun: (e: CardEntry, frame: EntryFrame) => EntryRun }

export const SLASH_NAME = '/([\\w:-]+)'

export const SLASH = new RegExp(`^${SLASH_NAME}(?:\\s+([\\s\\S]*))?$`)

const SLASH_HEAD = new RegExp(`^(${SLASH_NAME})(.*)$`)

export type InputFix = { bangFix: string; notSlashHint: string }

export const claudeInputProblems = (text: string, fix: InputFix): string[] => {
  const first = text.split('\n')[0]
  if (text.includes('\n')) return [`${first} is more than one line: a Claude Code input is one line starting with /`]
  if (text.startsWith('!')) return [`${text} is a shell command, not a Claude Code input: drop the ! and ${fix.bangFix}`]
  return SLASH.test(text) ? [] : [`${text} is not a Claude Code input: it must start with / (${fix.notSlashHint})`]
}

export const cardGlyph = (glyph: string): string => ` ${glyph} `

export const runnable = (e: CardEntry): SlashCommand | undefined => {
  if (e.kind !== 'claude' || (e.where !== undefined && e.where !== HERE) || e.text.includes('\n')) return undefined
  const match = SLASH.exec(e.text)
  return match ? { command: match[1]!, args: (match[2] ?? '').trim() } : undefined
}

export const isCommand = (kind: CardKind): kind is CommandShell => kind === 'claude' || kind === 'terminal'

export const commandLine = (command: string): string => {
  const rows = command.split('\n')
  return rows.length > 1 ? `${rows[0]} …` : rows[0]!
}

const hasText = (kind: CardKind): boolean => isCommand(kind) || kind === 'type'

export const BADGE: Record<CardKind, string> = { claude: 'Claude Command', terminal: 'Terminal', type: 'Type', do: 'Do', check: 'Check', tell: 'Tell me' }

export const PROMPT: Record<CardKind, string> = { claude: '❯', terminal: '$', type: '»', do: '', check: '', tell: '' }

const PLACE_TOKENS = ['codeString', 'path', 'codeCommand', 'number', 'link', 'heading', 'inlineCode', 'tableHeader', 'bullet', 'quote'] as const

export const FRAME = 4

export const GAPS = 2

export const PROMPT_WIDTH = 2

export const MARK_WIDTH = 1

export const MIN_COMMAND_ROOM = 10

const LABELS = { why: 'why', expect: 'expect', failure: 'error', warning: 'warn' } as const

const LABEL_WIDTH = Math.max(...Object.values(LABELS).map(label => label.length))

const LABEL_GAP = 1

export type Painted = (where: string | undefined) => string | undefined

export const paintPlaces = (style: Style, entries: readonly CardEntry[], known: readonly string[]): Painted => {
  const order = [...known]
  for (const e of entries) {
    for (const name of [e.where, e.opens?.name]) if (name && name !== HERE && !order.includes(name)) order.push(name)
  }
  const here = accentOf(style)
  const colors = style.placeColors
  return where => (where === undefined ? undefined : where === HERE ? here : colors[order.indexOf(where) % colors.length])
}

export type PlacePalette = { offered: string[]; colors: string[]; tokens: readonly string[] }

export const placePalette = (theme: Theme): PlacePalette => {
  const defined = PLACE_TOKENS.map(token => theme[token]).filter((color): color is string => color !== undefined)
  const offered = defined.filter((color, i) => defined.findIndex(other => other.toLowerCase() === color.toLowerCase()) === i)
  const taken = new Set(kindColors(theme).map(color => color.toLowerCase()))
  return { offered, colors: offered.filter(color => !taken.has(color.toLowerCase())), tokens: PLACE_TOKENS }
}

export const RUN_PURPLE = '#b48ead'

const openInk = (theme: Theme): string | undefined => theme.codeFlag

const kindColors = (theme: Theme): string[] => {
  const kinds = Object.values(inksOf(theme).hex)
  return [accentInk(theme), ...kinds, checkInk(theme), theme.ask, theme.agent, RUN_PURPLE, openInk(theme)].filter((color): color is string => color !== undefined)
}

const accentInk = (theme: Theme): string | undefined => theme.accent ?? theme.link

export const accentOf = (style: Style): string | undefined => accentInk(style.theme)

export const ITEM_KINDS = ['answer', 'unanswered', 'test', 'claude', 'terminal'] as const

export type ItemKind = (typeof ITEM_KINDS)[number]

export type KindInks = { hex: Record<Exclude<ItemKind, 'claude'>, string | undefined>; brand: string | undefined }

const questionInk = (theme: Theme): string | undefined => theme.emphasis

const inksOf = (t: Theme): KindInks => ({
  hex: { answer: questionInk(t), unanswered: t.diffRemoved, test: headingColor(t, 2), terminal: headingColor(t, 1) },
  brand: t.brand,
})

export const kindInks = (style: Style): KindInks => inksOf(style.theme)

export type CardFrame = { border: 'round' | 'bold'; ink: string | undefined }

const cardKind = (kinds: readonly CardKind[]): CommandShell | null => {
  const first = kinds[0]
  return first !== undefined && isCommand(first) && kinds.every(kind => kind === first) ? first : null
}

const checkInk = (theme: Theme): string | undefined => theme.diffAdded

export const isOpenEntry = (e: CardEntry): e is CardEntry & { opens: Opening } => e.kind === 'do' && e.opens !== undefined

const entryInk = (style: Style, e: CardEntry): string | undefined => {
  if (e.kind === 'check') return checkInk(style.theme)
  if (isOpenEntry(e)) return openInk(style.theme)
  if (isCommand(e.kind)) return kindInk(style, e.kind)
  return style.theme.codeComment
}

export const entryFrame = (style: Style, e: CardEntry): CardFrame => ({ border: e.opens === undefined ? 'round' : 'bold', ink: entryInk(style, e) })

export const cardFrame = (style: Style, entries: readonly CardEntry[]): CardFrame => {
  const only = entries.length === 1 ? entries[0] : undefined
  if (only !== undefined) return entryFrame(style, only)
  const kind = cardKind(entries.map(e => e.kind))
  return { border: 'round', ink: kind === null ? style.theme.codeComment : kindInk(style, kind) }
}

export const drawFramed = (el: ElementTable, frame: CardFrame, cardWidth: number, body: RenderElement, key: string): RenderElement => (
  <el.Box key={key} width={cardWidth} borderStyle={frame.border} borderColor={frame.ink} paddingX={1} flexDirection="column">
    {body}
  </el.Box>
)

export const kindInk = (style: Style, kind: ItemKind): string | undefined => (kind === 'claude' ? kindInks(style).brand : kindInks(style).hex[kind])

const badgeColor = (style: Style, kind: CardKind): string | undefined => {
  const t = style.theme
  switch (kind) {
    case 'claude':
    case 'terminal':
      return kindInk(style, kind)
    case 'check':
      return checkInk(style.theme)
    case 'tell':
      return accentOf(style)
    case 'type':
    case 'do':
      return t.strong ?? t.codeText
  }
}

const lineColor = ({ theme: t }: Style, kind: LineKind | null): string | undefined => {
  switch (kind) {
    case 'expect':
      return t.diffAdded
    case 'failure':
    case 'warning':
      return t.diffRemoved
    default:
      return t.codeComment
  }
}

export const lineWidth = (line: Line): number => (line.kind === null ? 0 : LABEL_WIDTH + LABEL_GAP) + width(line.text)

const labelled = ({ Box, Text }: ElementTable, key: string, label: string, content: RenderElement): RenderElement => (
  <Box key={key} flexDirection="row" columnGap={LABEL_GAP}>
    <Box width={LABEL_WIDTH} flexShrink={0}><Text dimColor>{label}</Text></Box>
    <Box width={0} flexGrow={1}>{content}</Box>
  </Box>
)

const drawLine = (el: ElementTable, style: Style, line: Line, key: string): RenderElement => {
  const text = <el.Text color={lineColor(style, line.kind)} wrap="wrap">{line.text}</el.Text>
  return line.kind === null ? <el.Box key={key}>{text}</el.Box> : labelled(el, key, LABELS[line.kind], text)
}

const drawDetails = ({ Box, Text }: ElementTable, style: Style, details: string | undefined, fold: DetailsFold, key: string, foldId: string): RenderElement[] => {
  if (details === undefined) return []
  const toggle = fold(`${foldId}.details`, `${key}.fold`, 'details')
  const text = <Box key={`${key}.text`} flexDirection="column">{details.split('\n').map((row, r) => <Text key={`r${r}`} color={style.theme.codeComment} wrap="wrap">{row}</Text>)}</Box>
  if (toggle === null) return [text]
  return toggle.folded ? [toggle.element] : [text, toggle.element]
}

const bandOf = (style: Style): string | undefined => (style.handoffBand && style.background ? previewBand(style.theme, style.background) : undefined)

export const commandExtra = (style: Style): number => (style.handoffPrompt ? PROMPT_WIDTH : 0) + (bandOf(style) ? 2 : 0)

export type Piece = { text: string; color?: string }

const slashPieces = (style: Style, row: string): Piece[] => {
  const match = SLASH_HEAD.exec(row)
  return match ? [{ text: match[1]!, color: style.theme.codeCommand }, { text: match[3]!, color: style.theme.codeText }] : [{ text: row, color: style.theme.codeText }]
}

export const commandPieces = (style: Style, kind: CardKind, row: string): Piece[] => {
  if (!style.handoffHighlight || kind === 'type') return [{ text: row, color: style.theme.codeText }]
  if (kind === 'claude') return slashPieces(style, row)
  return shellSegments(style, row).map(s => ({ text: s.text, color: s.color ?? style.theme.codeText }))
}

export const foldedCommand = (command: string, room: number, lines: number | null): string | null => {
  if (lines === null) return null
  const folded = foldRows(command.split('\n'), room, lines)
  if (folded === null) return null
  const kept = folded.wrapped.flatMap((segments, i) => segments.slice(0, folded.keep[i]))
  return [...kept.slice(0, -1), fitText(`${(kept.at(-1) ?? '').trimEnd()}…`, room)].join('\n')
}

export type EntryFrame = { key: string; i: number; foldId: string; room: number; badgeWidth: number; runs: boolean; paint: Painted; reply: (answer: string) => string }

const pinButton = (el: ElementTable, pin: EntryPin, frame: EntryFrame): RenderElement => {
  const on = pin.pinned(frame.i)
  const face = cardGlyph(pin.glyph)
  return (
    <el.Button key={`${frame.key}.pin${frame.i}`} plain label={pin.label(on)} onPress={() => pin.press(frame.i)}>
      {on ? <el.Text bold color={pin.ink}>{face}</el.Text> : <el.Text dimColor>{face}</el.Text>}
    </el.Button>
  )
}

const buttonPin = (el: ElementTable, e: CardEntry, tools: CardTools, frame: EntryFrame): RenderElement | null =>
  tools.pin !== null && isCommand(e.kind) ? pinButton(el, tools.pin, frame) : null

export const pinWidth = (pin: EntryPin | null, kinds: readonly CardKind[]): number => (pin === null || !kinds.some(isCommand) ? 0 : width(cardGlyph(pin.glyph)))

const drawText = (el: ElementTable, style: Style, e: CardEntry, tools: CardTools, frame: EntryFrame): RenderElement[] => {
  const { Box, Text } = el
  if (!hasText(e.kind)) return [<Box key="text"><Text wrap="wrap">{e.text}</Text></Box>]
  const band = bandOf(style)
  const cut = foldedCommand(e.text, frame.room, style.handoffFold)
  const toggle = cut === null ? null : tools.fold(`${frame.foldId}.command`, `${frame.key}.${frame.i}.cmdfold`, 'full command')
  const shown = cut !== null && toggle?.folded ? cut : e.text
  const rows = shown.split('\n').map((row, r) => (
    <Text key={`r${r}`} wrap="wrap">
      {commandPieces(style, e.kind, row).map((p, n) => <Text key={`p${n}`} color={p.color}>{p.text}</Text>)}
    </Text>
  ))
  return [
    <Box key={`${frame.key}.${frame.i}.command`} flexDirection="row" backgroundColor={band} paddingX={band ? 1 : 0}>
      {style.handoffPrompt ? <Box key="prompt" width={PROMPT_WIDTH} flexShrink={0}><Text dimColor>{PROMPT[e.kind]}</Text></Box> : null}
      <Box key="rows" width={0} flexGrow={1} flexDirection="column">{rows}</Box>
    </Box>,
    ...(toggle ? [toggle.element] : []),
  ]
}

export const markCell = ({ Box, Text }: ElementTable, style: Style, mark: RunMark | undefined): RenderElement => {
  const glyph = mark === 'ran' ? '✓' : mark === 'failed' ? '✗' : ''
  return <Box key="mark" width={MARK_WIDTH} flexShrink={0}><Text color={mark === 'ran' ? style.theme.diffAdded : style.theme.diffRemoved}>{glyph}</Text></Box>
}

export const runMark = (scope: string, key: string, i: number): string => `${scope}${key}.run${i}`

export const copyMark = (key: string, i: number): string => `${key}.copy${i}`

export const copyAllMark = (key: string): string => `${key}.all`

export const runCellWidth = (style: Style): number => MARK_WIDTH + width(cardGlyph(style.runIcon))

export const buttonsWidth = (style: Style, kinds: readonly CardKind[], runs: boolean): number => {
  if (!kinds.some(hasText)) return 0
  const asks = kinds.some(isCommand)
  const glyphs = (runs ? cardGlyph(style.runIcon) : '') + (asks ? cardGlyph(style.explainIcon) : '') + (style.copyButtons ? cardGlyph(style.copyIcon) : '')
  return 2 + width(glyphs) + (runs ? MARK_WIDTH : 0)
}

export const slashCell = (el: ElementTable, style: Style, e: CardEntry, tools: CardTools, frame: EntryFrame): RenderElement[] => {
  const slash = runnable(e)
  const mark = runMark(tools.scope, frame.key, frame.i)
  const button = slash ? tools.run(slash, { line: e.text, key: `${frame.key}.run${frame.i}`, mark }) : null
  if (slash) return [markCell(el, style, tools.marks[mark]), ...(button ? [button] : [])]
  return frame.runs ? [<el.Box key="mark" width={runCellWidth(style)} flexShrink={0} />] : []
}

export const slashEntryRun = (el: ElementTable, style: Style, tools: CardTools) => (e: CardEntry, frame: EntryFrame): EntryRun => ({ cell: slashCell(el, style, e, tools, frame), below: [] })

const drawButtons = (el: ElementTable, e: CardEntry, tools: CardTools, frame: EntryFrame, run: EntryRun): RenderElement | null => {
  if (!hasText(e.kind)) return null
  const { Box } = el
  return (
    <Box key="buttons" flexShrink={0} flexDirection="row">
      {run.cell}
      {isCommand(e.kind) ? tools.ask(e.text, `${frame.key}.ask${frame.i}`) : null}
      {tools.copy(e.text, copyMark(frame.key, frame.i))}
      {buttonPin(el, e, tools, frame)}
    </Box>
  )
}

export const placeLabel = (where: string): string => (where === HERE ? 'this session' : where)

type Seg = { text: string } | { place: string }

const PLACE_EXTRA: Record<PlaceStyle, number> = { underline: 0, chip: 2, tint: 2, text: 0 }

const placeSegs = (e: CardEntry): Seg[] => {
  if (e.where === undefined) return []
  const opened = opensElsewhere(e.where, e.opens) ? [{ text: '  → ' }, { place: e.opens.name }] : []
  return [{ text: '  in ' }, { place: e.where }, ...opened]
}

const segsWidth = (style: Style, segs: readonly Seg[]): number =>
  segs.reduce((sum, seg) => sum + ('text' in seg ? width(seg.text) : width(placeLabel(seg.place)) + PLACE_EXTRA[style.placeStyle]), 0)

export const drawPlace = (el: ElementTable, style: Style, color: string | undefined, name: string, key: string): RenderElement => {
  switch (style.placeStyle) {
    case 'chip':
      return markText(el, 'badge', color, style.background, ` ${name} `, key)
    case 'tint':
      return <el.Text key={key} bold color={color} backgroundColor={softBand(color, style.background)}>{` ${name} `}</el.Text>
    case 'text':
      return markText(el, 'bold', color, style.background, name, key)
    case 'underline':
      return markText(el, 'underline', color, style.background, name, key)
  }
}

const drawSegs = (el: ElementTable, style: Style, paint: Painted, segs: readonly Seg[]): RenderElement[] =>
  segs.map((seg, n) => ('text' in seg ? <el.Text key={`g${n}`} dimColor>{seg.text}</el.Text> : drawPlace(el, style, paint(seg.place), placeLabel(seg.place), `g${n}`)))

export const badgeWidthOf = (style: Style, e: CardEntry): number => width(BADGE[e.kind]) + segsWidth(style, placeSegs(e))

const drawBadge = (el: ElementTable, style: Style, e: CardEntry, frame: EntryFrame): RenderElement => {
  const { Text } = el
  return (
    <Text key="badge" wrap="wrap">
      <Text key="kind" bold color={badgeColor(style, e.kind)}>{BADGE[e.kind]}</Text>
      {drawSegs(el, style, frame.paint, placeSegs(e))}
    </Text>
  )
}

const drawAnswers = (el: ElementTable, e: CardEntry, tools: CardTools, frame: EntryFrame): RenderElement[] => {
  const answers = e.answers ?? []
  if (!answers.length) return []
  return [<el.Box key="answers" flexDirection="row" flexWrap="wrap" columnGap={1}>{answers.map((answer, n) => tools.fill(frame.reply(answer), answer, `${frame.key}.answer${frame.i}.${n}`))}</el.Box>]
}

export const drawEntry = (el: ElementTable, style: Style, e: CardEntry, tools: RunCardTools, frame: EntryFrame): RenderElement => {
  const { Box } = el
  const layout = style.handoffCard
  const run = tools.entryRun(e, frame)
  const body = [
    ...drawText(el, style, e, tools, frame),
    ...run.below,
    ...e.lines.map((line, n) => drawLine(el, style, line, `n${n}`)),
    ...drawDetails(el, style, e.details, tools.fold, `${frame.key}.${frame.i}`, frame.foldId),
    ...drawAnswers(el, e, tools, frame),
  ]
  if (layout.layout === 'column') {
    return (
      <Box key={`${frame.key}.${frame.i}`} flexDirection="row" columnGap={GAPS}>
        <Box width={frame.badgeWidth} flexShrink={0}>{drawBadge(el, style, e, frame)}</Box>
        <Box width={0} flexGrow={1} flexDirection="column">{body}</Box>
        {drawButtons(el, e, tools, frame, run)}
      </Box>
    )
  }
  return (
    <Box key={`${frame.key}.${frame.i}`} flexDirection="column">
      <Box flexDirection="row" columnGap={GAPS}>
        <Box flexGrow={1}>{drawBadge(el, style, e, frame)}</Box>
        {drawButtons(el, e, tools, frame, run)}
      </Box>
      <Box flexDirection="column" paddingLeft={layout.indent}>{body}</Box>
    </Box>
  )
}

export const besideText = (style: Style, badgeWidth: number, buttons: number): number => (style.handoffCard.layout === 'column' ? badgeWidth + GAPS + buttons : style.handoffCard.indent)

export const textRoom = (style: Style, inner: number, badgeWidth: number, buttons: number): number => Math.max(MIN_COMMAND_ROOM, inner - besideText(style, badgeWidth, buttons) - commandExtra(style))

export const entryWidth = (style: Style, e: CardEntry): number =>
  Math.max(0, ...e.text.split('\n').map(row => width(row) + (hasText(e.kind) ? commandExtra(style) : 0)), ...e.lines.map(lineWidth))
