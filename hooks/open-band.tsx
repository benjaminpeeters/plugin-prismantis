import type { ElementTable, RenderElement } from 'claude-code'

import { PROMPT } from './cards'
import type { AnswerItem, CommandItem, OpenItem, TestItem, UnansweredItem } from '../types'
import { fitText, tap, width } from './render'
import type { OpenItemsTime, Style } from './theme'
import { inksOf } from './trial-band'

export type Kind = 'answer' | 'unanswered' | 'test' | 'claude' | 'terminal'

export const KIND_COLORS: Record<Kind, string> = { answer: '#4FC1FF', unanswered: '#F14C4C', test: '#C586C0', claude: '#4EC9B0', terminal: '#E5C07B' }

export const ARROW_CYAN = '#29B8DB'

export type OpenView = { closed: readonly string[]; undo: readonly { ids: readonly string[]; label: string }[]; more: boolean }

type Segment = { text: string; bold?: boolean; dim?: boolean; color?: string }

type Noun = 'answer' | 'card' | 'question' | 'set'

export type ItemRow = { noun: Noun; key: string; label: string; ids: string[]; glyph: string; kind: Kind; time: number | undefined; pieces: Segment[]; target: string | undefined }

export type FoldLine = { noun: 'fold'; key: 'fold'; count: number }

export type BandLine = ItemRow | FoldLine

export type ItemActs = {
  jump: (row: ItemRow) => void
  dismiss: (row: ItemRow) => void
  more: () => void
  bringBack: () => void
}

export type FormRows = number | 'unknown'

export const HEAD_ONLY_ROWS = 2

export type ItemsView = {
  el: ElementTable
  style: Style
  items: readonly OpenItem[]
  times: Readonly<Record<string, number>>
  clock: (at: number) => string
  now: number
  open: OpenView
  formRows: FormRows
  columns: number
  rows: number
  act: ItemActs
  focus: string | null
}

const ANSWER_GLYPH = '?'

type Times = Readonly<Record<string, number>>

const answerRow = (item: AnswerItem, times: Times): ItemRow => ({
  noun: 'answer',
  key: item.id,
  ids: [item.id],
  label: item.question,
  glyph: ANSWER_GLYPH,
  kind: 'answer',
  time: times[item.id],
  pieces: [{ text: item.question, dim: true }, { text: ' → ', color: ARROW_CYAN }, { text: item.summary }],
  target: item.target,
})

const unansweredRow = (item: UnansweredItem, times: Times): ItemRow => ({ noun: 'question', key: item.id, label: item.question, ids: [item.id], glyph: '!', kind: 'unanswered', time: times[item.id], pieces: [{ text: 'unanswered: ', dim: true }, { text: item.question }], target: undefined })

const testRow = (item: TestItem, times: Times): ItemRow => ({ noun: 'set', key: item.id, label: item.name, ids: [item.id], glyph: '#', kind: 'test', time: times[item.id], pieces: [{ text: item.name }], target: item.target })

const firstLine = (command: string): string => {
  const rows = command.split('\n')
  return rows.length > 1 ? `${rows[0]} …` : rows[0]!
}

const shellKind = (item: CommandItem): Kind => (item.shell === 'claude' ? 'claude' : 'terminal')

const commandRow = (item: CommandItem, times: Times): ItemRow => ({
  noun: 'card',
  key: item.id,
  label: firstLine(item.command),
  ids: [item.id],
  glyph: PROMPT[item.shell],
  kind: shellKind(item),
  time: times[item.id],
  pieces: [{ text: firstLine(item.command) }],
  target: item.target,
})

const rowOf = (item: OpenItem, times: Times): ItemRow => {
  switch (item.kind) {
    case 'answer':
      return answerRow(item, times)
    case 'unanswered':
      return unansweredRow(item, times)
    case 'test':
      return testRow(item, times)
    case 'command':
      return commandRow(item, times)
  }
}

const KIND_ORDER: readonly OpenItem['kind'][] = ['answer', 'unanswered', 'test', 'command']

const byTime = (a: ItemRow, b: ItemRow): number => (b.time ?? -Infinity) - (a.time ?? -Infinity)

export const rowsOf = (v: ItemsView): ItemRow[] =>
  KIND_ORDER.flatMap(kind => v.items.filter(item => item.kind === kind && !v.open.closed.includes(item.id)))
    .map(item => rowOf(item, v.times))
    .sort(byTime)

export const FOLDED_ROWS = 10

const ROW_INDENT = 2

export const MAX_ROWS = 200

export type FoldedRows = { drawn: ItemRow[]; hidden: ItemRow[]; beyond: number }

export const foldRows = (rows: readonly ItemRow[], more: boolean, limit = FOLDED_ROWS): FoldedRows => {
  if (rows.length <= limit) return { drawn: [...rows], hidden: [], beyond: 0 }
  if (!more) return { drawn: rows.slice(0, limit), hidden: rows.slice(limit), beyond: 0 }
  return { drawn: rows.slice(0, MAX_ROWS), hidden: rows.slice(limit), beyond: Math.max(0, rows.length - MAX_ROWS) }
}

export const foldRow = (hidden: readonly ItemRow[]): FoldLine => ({ noun: 'fold', key: 'fold', count: hidden.length })

const JUMP_TARGET: Record<Noun, string> = { answer: 'answer', card: "command's card", question: 'question', set: "test's first card" }

const glyphTap = (v: ItemsView, key: string, glyph: string, label: string, press: () => void, color?: string): RenderElement => (
  <v.el.Button key={key} plain label={label} onPress={() => press()}>
    {color === undefined ? <v.el.Text dimColor>{tap(glyph)}</v.el.Text> : <v.el.Text bold color={color}>{tap(glyph)}</v.el.Text>}
  </v.el.Button>
)

const dismissButton = (v: ItemsView, row: ItemRow): RenderElement => glyphTap(v, `open.dismiss.${row.key}`, '×', row.ids.length > 1 ? `remove these ${row.ids.length} items from the band` : 'remove this item from the band', () => v.act.dismiss(row))

export const NO_TIME = 'no time'

const MINUTE = 60_000

export const elapsedText = (at: number, now: number): string => {
  const minutes = Math.floor(Math.max(0, now - at) / MINUTE)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mm = String(minutes % 60).padStart(2, '0')
  return days > 0 ? `${days}d ${hours}h${mm}` : `${hours}h${mm}`
}

const timeOf = (v: ItemsView): OpenItemsTime => v.style.openItemsTime

export const timeLabel = (v: ItemsView, at: number | undefined): string => {
  if (at === undefined) return `[${NO_TIME}]`
  switch (timeOf(v)) {
    case 'clock':
      return `[${v.clock(at)}]`
    case 'elapsed':
    case 'right':
      return `[${elapsedText(at, v.now)}]`
    case 'both':
      return `[${elapsedText(at, v.now)} · ${v.clock(at)}]`
  }
}

const timeSegment = (v: ItemsView, row: ItemRow, text: string): Segment =>
  row.time === undefined ? { text, bold: true, color: v.style.theme.diffRemoved } : { text, dim: true }

const fixed = (v: ItemsView, key: string, child: RenderElement): RenderElement => (
  <v.el.Box key={key} flexShrink={0}>{child}</v.el.Box>
)

const jumpKey = (line: BandLine): string => (line.noun === 'fold' ? 'open.more' : `open.jump.${line.key}`)

const jumpLabel = (v: ItemsView, line: BandLine): string => (line.noun === 'fold' ? `${v.open.more ? 'hide' : 'show'} the ${line.count} older items` : `jump to the ${JUMP_TARGET[line.noun]} in the transcript`)

const pressLine = (v: ItemsView, line: BandLine): void => (line.noun === 'fold' ? v.act.more() : v.act.jump(line))

export const DISMISS_CELLS = 3

export const foldSegments = (v: ItemsView, fold: FoldLine): Segment[] => [{ text: `[ ${v.open.more ? '−' : '+'}${fold.count} older ]`, bold: true }]

const leftSegments = (v: ItemsView, line: BandLine, timeCell: number): Segment[] => {
  if (line.noun === 'fold') return foldSegments(v, line)
  const glyph: Segment = { text: `${line.glyph} `, bold: true, color: KIND_COLORS[line.kind] }
  if (timeOf(v) === 'right') return [glyph, ...line.pieces]
  return [glyph, timeSegment(v, line, `${timeLabel(v, line.time).padEnd(timeCell)} `), ...line.pieces]
}

const rightSegments = (v: ItemsView, line: BandLine): Segment[] =>
  line.noun === 'fold' || timeOf(v) !== 'right' ? [] : [{ text: ' ' }, timeSegment(v, line, timeLabel(v, line.time))]

const fitSegments = (segments: readonly Segment[], room: number): Segment[] => {
  const out: Segment[] = []
  let left = room
  for (const seg of segments) {
    if (left <= 0) break
    const text = fitText(seg.text, left)
    out.push({ ...seg, text })
    left -= width(text)
    if (text !== seg.text) break
  }
  return out
}

const segmentsOf = (v: ItemsView, line: BandLine, timeCell: number, room: number): Segment[] => {
  const right = rightSegments(v, line)
  const rightWidth = right.reduce((sum, seg) => sum + width(seg.text), 0)
  const fitted = fitSegments(leftSegments(v, line, timeCell), room - rightWidth)
  const used = fitted.reduce((sum, seg) => sum + width(seg.text), 0) + rightWidth
  return [...fitted, ...(used < room ? [{ text: ' '.repeat(room - used) }] : []), ...right]
}

const BACK_GLYPH = '↺'

const CORNER_CELLS = width(tap(BACK_GLYPH)) + 1

const lineRoom = (v: ItemsView, corner: boolean): number => v.columns - ROW_INDENT - DISMISS_CELLS - 1 - (corner ? CORNER_CELLS : 0)

export const hoverOf = (tint: string | undefined): { color: string | undefined; backgroundColor: string; dimColor: false; bold: false } => ({ color: tint, backgroundColor: 'text', dimColor: false, bold: false })

export type RowFace = { rowHover: { backgroundColor: string | undefined }; segments: (Segment & { hover: ReturnType<typeof hoverOf> })[] }

export const rowFace = (v: ItemsView, line: BandLine, timeCell: number, tint: string | undefined, corner = false): RowFace => ({
  rowHover: { backgroundColor: tint },
  segments: segmentsOf(v, line, timeCell, lineRoom(v, corner)).map(seg => ({ ...seg, hover: hoverOf(tint) })),
})

const lineButton = (v: ItemsView, line: BandLine, face: RowFace): RenderElement => {
  const { Box, Button, Text } = v.el
  return (
    <Box key="row" flexShrink={1} flexGrow={1}>
      <Button key={jumpKey(line)} plain label={jumpLabel(v, line)} onPress={() => pressLine(v, line)}>
        <Text wrap="truncate-end">
          {face.segments.map((seg, i) => (
            <Text key={`s${i}`} bold={seg.bold} dimColor={seg.dim} color={seg.color} hover={seg.hover}>{seg.text}</Text>
          ))}
        </Text>
      </Button>
    </Box>
  )
}

const lineOf = (v: ItemsView, line: BandLine, timeCell: number, corner: RenderElement | null): RenderElement => {
  const { Box } = v.el
  const tint = inksOf(v.style).current
  const face = rowFace(v, line, timeCell, tint, corner !== null)
  const focused = v.focus === jumpKey(line)
  return (
    <Box key={line.key} flexDirection="row" columnGap={1} hover={face.rowHover} {...(focused ? { backgroundColor: tint } : {})}>
      {fixed(v, 'dismiss', line.noun === 'fold' ? <Box width={DISMISS_CELLS} /> : dismissButton(v, line))}
      {lineButton(v, line, face)}
      {corner === null ? null : fixed(v, 'back', corner)}
    </Box>
  )
}

const beyondLine = (v: ItemsView, fold: FoldedRows): RenderElement | null =>
  fold.beyond ? <v.el.Text key="beyond" dimColor wrap="wrap">{`${fold.beyond} more not drawn: the band draws at most ${MAX_ROWS} rows; dismiss with × or ask Claude to retire what no longer applies`}</v.el.Text> : null

export const backLabel = (open: OpenView): string | undefined => {
  const last = open.undo.at(-1)
  if (!last) return undefined
  return `bring back the last item you removed: ${last.label}${open.undo.length > 1 ? ` · ${open.undo.length - 1} more removed before it` : ''}`
}

const backCorner = (v: ItemsView): RenderElement | null => {
  const label = backLabel(v.open)
  return label === undefined ? null : glyphTap(v, 'open.back', BACK_GLYPH, label, () => v.act.bringBack(), inksOf(v.style).accent)
}

export const foldLimit = (bandRows: number, formRows: FormRows): number => (formRows === 'unknown' ? FOLDED_ROWS : Math.max(1, Math.min(FOLDED_ROWS, bandRows - 1 - formRows)))

export const bandLines = (fold: FoldedRows): BandLine[] => (fold.hidden.length ? [...fold.drawn, foldRow(fold.hidden)] : fold.drawn)

const itemsSection = (v: ItemsView): RenderElement | null => {
  const corner = backCorner(v)
  const fold = foldRows(rowsOf(v), v.open.more, foldLimit(v.rows, v.formRows))
  const lines = bandLines(fold)
  if (!lines.length && !corner) return null
  const timeCell = Math.max(0, ...fold.drawn.map(row => width(timeLabel(v, row.time))))
  const last = lines.at(-1)
  return (
    <v.el.Box key="open" flexDirection="column" backgroundColor={inksOf(v.style).ground}>
      <v.el.Box key="rows" flexDirection="column" paddingLeft={ROW_INDENT}>
        {lines.map(line => lineOf(v, line, timeCell, line === last ? corner : null))}
        {beyondLine(v, fold)}
        {last === undefined && corner !== null ? <v.el.Box key="back" flexDirection="row" justifyContent="flex-end">{corner}</v.el.Box> : null}
      </v.el.Box>
    </v.el.Box>
  )
}

export const drawOpenBand = (v: ItemsView, form: RenderElement | null): RenderElement | null => {
  const items = itemsSection(v)
  if (!items && !form) return null
  return <v.el.Box flexDirection="column" rowGap={form && items ? 1 : 0}>{items}{form}</v.el.Box>
}

export const drawAnswerMark = (el: ElementTable, style: Style, question: string, key: string, toBand: () => void): RenderElement => (
  <el.Box key={key} flexDirection="row" columnGap={1}>
    <el.Button key={`${key}.band`} plain label="put this answer back in the band" onPress={() => toBand()}>
      <el.Text bold color={inksOf(style).accent}>{ANSWER_GLYPH}</el.Text>
    </el.Button>
    <el.Text key="question" dimColor wrap="wrap">{`answer to: ${question}`}</el.Text>
  </el.Box>
)
