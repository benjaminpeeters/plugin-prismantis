import type { ElementTable, RenderElement } from 'claude-code'

import type { ItemKind } from './cards'
import { PROMPT, commandLine, kindInk } from './cards'
import type { AnswerItem, BandCommand, BandCommandPin, CommandShell, OpenItem, Removal, ReplyPin, TestItem, UnansweredItem } from '../types'
import { firstSentence, trackedParagraph } from './open-items'
import { PIN_GLYPH, pinInk } from './pins'
import { fitText, tap, width } from './render'
import type { OpenItemsTime, Style } from './theme'
import { inksOf } from './trial-band'

export type OpenView = { closed: readonly string[]; undo: readonly Removal[]; more: boolean }

type Segment = { text: string; bold?: boolean; dim?: boolean; color?: string }

type Noun = 'answer' | 'card' | 'question' | 'set' | 'reply' | 'pinned card'

type RowBase = { key: string; label: string; ids: string[]; glyph: string; ink: string | undefined; time: number | undefined; pieces: Segment[] }

type PinNoun = 'reply' | 'pinned card'

export type ItemRow =
  | (RowBase & { noun: 'question'; target: undefined; pin?: undefined })
  | (RowBase & { noun: Exclude<Noun, 'question' | PinNoun>; target: string; pin?: undefined })
  | (RowBase & { noun: PinNoun; target: string; pin: string })

export type FoldLine = { noun: 'fold'; key: 'fold'; count: number }

export type BandLine = ItemRow | FoldLine

export type ItemActs = {
  jump: (row: ItemRow) => void
  dismiss: (row: ItemRow) => void
  closeAll: (rows: readonly ItemRow[]) => void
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

const answerInk = (style: Style): { color: string } | { dim: true } => {
  const ink = kindInk(style, 'answer')
  return ink === undefined ? { dim: true } : { color: ink }
}

const questionSegment = (style: Style, text: string): Segment => ({ text, ...answerInk(style) })


const answerRow = (item: AnswerItem, times: Times, style: Style): ItemRow => ({
  noun: 'answer',
  key: item.id,
  ids: [item.id],
  label: item.question,
  glyph: ANSWER_GLYPH,
  ink: kindInk(style, 'answer'),
  time: times[item.id],
  pieces: [questionSegment(style, firstSentence(item.question)), questionSegment(style, ' → '), { text: item.summary }],
  target: item.target,
})

const unansweredRow = (item: UnansweredItem, times: Times, style: Style): ItemRow => ({ noun: 'question', key: item.id, label: item.question, ids: [item.id], glyph: '!', ink: kindInk(style, 'unanswered'), time: times[item.id], pieces: [{ text: 'unanswered: ', dim: true }, { text: firstSentence(item.question) }], target: undefined })

const testRow = (item: TestItem, times: Times, style: Style): ItemRow => ({ noun: 'set', key: item.id, label: item.name, ids: [item.id], glyph: '#', ink: kindInk(style, 'test'), time: times[item.id], pieces: [{ text: item.name }], target: item.target })

const shellKind = (shell: CommandShell): ItemKind => (shell === 'claude' ? 'claude' : 'terminal')

type CommandFace = Pick<RowBase, 'glyph' | 'ink' | 'pieces'>

type FaceOf = { style: Style; shell: CommandShell; line: string; failed: number | null; pinned: boolean }

const pinTail = (f: FaceOf): Segment[] => (f.pinned ? [{ text: ' ' }, { text: PIN_GLYPH, bold: true, color: pinInk(f.style) }] : [])

export const FAILED_GLYPH = '✗'

const commandFace = (f: FaceOf): CommandFace => ({
  glyph: f.failed === null ? PROMPT[f.shell] : FAILED_GLYPH,
  ink: f.failed === null ? kindInk(f.style, shellKind(f.shell)) : f.style.theme.diffRemoved,
  pieces: [{ text: f.line }, ...pinTail(f)],
})

const commandRow = (item: BandCommand, times: Times, style: Style): ItemRow => ({
  noun: 'card',
  key: item.id,
  label: commandLine(item.command),
  ids: [item.id],
  time: times[item.id],
  target: item.target,
  ...commandFace({ style, shell: item.shell, line: commandLine(item.command), failed: item.failed, pinned: false }),
})

const pinRow = (item: ReplyPin | BandCommandPin, times: Times, style: Style): ItemRow => {
  const base = { key: item.id, label: item.line, pin: item.id, time: times[item.id] }
  if (item.what === 'command') return { ...base, noun: 'pinned card', target: item.target, ids: [item.id, item.subject], ...commandFace({ style, shell: item.shell, line: item.line, failed: item.failed, pinned: true }) }
  return { ...base, noun: 'reply', target: item.subject, ids: [item.id], glyph: PIN_GLYPH, ink: pinInk(style), pieces: [{ text: item.line }] }
}

const rowOf = (v: ItemsView, item: OpenItem): ItemRow => {
  switch (item.kind) {
    case 'answer':
      return answerRow(item, v.times, v.style)
    case 'unanswered':
      return unansweredRow(item, v.times, v.style)
    case 'test':
      return testRow(item, v.times, v.style)
    case 'command':
      return commandRow(item, v.times, v.style)
    case 'pin':
      return pinRow(item, v.times, v.style)
  }
}

const KIND_ORDER: readonly OpenItem['kind'][] = ['answer', 'unanswered', 'test', 'command', 'pin']

const orderKind = (item: OpenItem): OpenItem['kind'] => (item.kind === 'pin' && item.what === 'command' ? 'command' : item.kind)

const byTime = (a: ItemRow, b: ItemRow): number => (b.time ?? -Infinity) - (a.time ?? -Infinity)

export const rowsOf = (v: ItemsView): ItemRow[] =>
  KIND_ORDER.flatMap(kind => v.items.filter(item => orderKind(item) === kind && !v.open.closed.includes(item.id)))
    .map(item => rowOf(v, item))
    .sort(byTime)

export const FOLDED_ROWS = 10

export const ROW_INDENT = 2

export const MAX_ROWS = 200

export type FoldedRows = { drawn: ItemRow[]; hidden: ItemRow[]; beyond: number }

export const foldRows = (rows: readonly ItemRow[], more: boolean, limit = FOLDED_ROWS): FoldedRows => {
  if (rows.length <= limit) return { drawn: [...rows], hidden: [], beyond: 0 }
  if (!more) return { drawn: rows.slice(0, limit), hidden: rows.slice(limit), beyond: 0 }
  return { drawn: rows.slice(0, MAX_ROWS), hidden: rows.slice(limit), beyond: Math.max(0, rows.length - MAX_ROWS) }
}

export const foldRow = (hidden: readonly ItemRow[]): FoldLine => ({ noun: 'fold', key: 'fold', count: hidden.length })

const JUMP_TARGET: Record<Exclude<Noun, 'question'>, string> = { answer: 'answer', card: "command's card", set: "test's first card", reply: 'pinned reply', 'pinned card': "pinned command's card" }

export const UNPIN_ROW_LABEL = 'unpin this reply: remove it from the band'

export const UNPIN_COMMAND_ROW_LABEL = 'unpin this command and remove it from the band'

const dismissLabel = (row: ItemRow): string => {
  if (row.noun === 'reply') return UNPIN_ROW_LABEL
  if (row.noun === 'pinned card') return UNPIN_COMMAND_ROW_LABEL
  return row.ids.length > 1 ? `remove these ${row.ids.length} items from the band` : 'remove this item from the band'
}

const dismissButton = (v: ItemsView, row: ItemRow): RenderElement => (
  <v.el.Button key={`open.dismiss.${row.key}`} plain label={dismissLabel(row)} onPress={() => v.act.dismiss(row)}>
    <v.el.Text dimColor>{tap('×')}</v.el.Text>
  </v.el.Button>
)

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

export const REMIND_LABEL = 'put a reminder and the question again at the head of the prompt'

const jumpLabel = (v: ItemsView, line: BandLine): string => {
  if (line.noun === 'fold') return `${v.open.more ? 'hide' : 'show'} the ${line.count} older items`
  return line.noun === 'question' ? REMIND_LABEL : `jump to the ${JUMP_TARGET[line.noun]} in the transcript`
}

const pressLine = (v: ItemsView, line: BandLine): void => (line.noun === 'fold' ? v.act.more() : v.act.jump(line))

export const DISMISS_CELLS = 3

export const foldSegments = (v: ItemsView, fold: FoldLine): Segment[] => [{ text: `[ ${v.open.more ? '−' : '+'}${fold.count} older ]`, bold: true }]

export const leadSegments = (row: ItemRow): Segment[] => [{ text: `${row.glyph} `, bold: true, color: row.ink }]

const leftSegments = (v: ItemsView, line: BandLine, timeCell: number): Segment[] => {
  if (line.noun === 'fold') return foldSegments(v, line)
  const lead = leadSegments(line)
  if (timeOf(v) === 'right') return [...lead, ...line.pieces]
  return [...lead, timeSegment(v, line, `${timeLabel(v, line.time).padEnd(timeCell)} `), ...line.pieces]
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

const segmentsOf = (v: ItemsView, line: BandLine, timeCell: number, room: number, timed: boolean): Segment[] => {
  const right = timed ? rightSegments(v, line) : []
  const rightWidth = right.reduce((sum, seg) => sum + width(seg.text), 0)
  const fitted = fitSegments(leftSegments(v, line, timeCell), room - rightWidth)
  const used = fitted.reduce((sum, seg) => sum + width(seg.text), 0) + rightWidth
  return [...fitted, ...(used < room ? [{ text: ' '.repeat(room - used) }] : []), ...right]
}

const BACK_GLYPH = '↺'

type Part = { key: string; el: RenderElement; cells: number }

const partsCells = (parts: readonly Part[]): number => parts.reduce((sum, part) => sum + part.cells + 1, 0)

const lineRoom = (v: ItemsView, trail: number): number => v.columns - ROW_INDENT - DISMISS_CELLS - 1 - trail

type Hover = { color: string; backgroundColor: string; dimColor: false; bold: false } | { inverse: true; dimColor: false; bold: false }

export const hoverOf = (tint: string | undefined): Hover => (tint === undefined ? { inverse: true, dimColor: false, bold: false } : { color: tint, backgroundColor: 'text', dimColor: false, bold: false })

export type RowFace = { rowHover: { backgroundColor: string } | undefined; segments: (Segment & { hover: Hover })[] }

export const rowFace = (v: ItemsView, line: BandLine, timeCell: number, tint: string | undefined, trail = 0, timed = true): RowFace => ({
  rowHover: tint === undefined ? undefined : { backgroundColor: tint },
  segments: segmentsOf(v, line, timeCell, lineRoom(v, trail), timed).map(seg => ({ ...seg, hover: hoverOf(tint) })),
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

const lineOf = (v: ItemsView, line: BandLine, timeCell: number, trail: readonly Part[]): RenderElement => {
  const { Box } = v.el
  const tint = inksOf(v.style).current
  const face = rowFace(v, line, timeCell, tint, partsCells(trail), trail.length === 0)
  const focused = v.focus === jumpKey(line)
  return (
    <Box key={line.key} flexDirection="row" columnGap={1} {...(face.rowHover ? { hover: face.rowHover } : {})} {...(focused && tint !== undefined ? { backgroundColor: tint } : {})}>
      {fixed(v, 'dismiss', line.noun === 'fold' ? <Box width={DISMISS_CELLS} /> : dismissButton(v, line))}
      {lineButton(v, line, face)}
      {trail.map(part => fixed(v, part.key, part.el))}
    </Box>
  )
}

const beyondLine = (v: ItemsView, fold: FoldedRows): RenderElement | null =>
  fold.beyond ? <v.el.Text key="beyond" dimColor wrap="wrap">{`${fold.beyond} more not drawn: the band draws at most ${MAX_ROWS} rows; dismiss with × or ask Claude to retire what no longer applies`}</v.el.Text> : null

const removed = (last: Removal): string => {
  switch (last.kind) {
    case 'all':
      return `the ${last.ids.length} items you closed with close all`
    case 'one':
      return last.ids.length > 1 ? `the ${last.ids.length} items removed together: ${last.label}` : `the last item you removed: ${last.label}`
  }
}

export const backLabel = (open: OpenView): string | undefined => {
  const last = open.undo.at(-1)
  if (!last) return undefined
  return `bring back ${removed(last)}${open.undo.length > 1 ? ` · ${open.undo.length - 1} more removed before it` : ''}`
}

type PartSpec = { key: string; button: string; text: string; label: string; press: () => void; ink: { bold: true; color?: string } }

const partOf = (v: ItemsView, spec: PartSpec): Part => ({
  key: spec.key,
  cells: width(spec.text),
  el: (
    <v.el.Button key={spec.button} plain label={spec.label} onPress={() => spec.press()}>
      <v.el.Text {...spec.ink}>{spec.text}</v.el.Text>
    </v.el.Button>
  ),
})

const backPart = (v: ItemsView): Part | null => {
  const label = backLabel(v.open)
  return label === undefined ? null : partOf(v, { key: 'back', button: 'open.back', text: tap(BACK_GLYPH), label, press: () => v.act.bringBack(), ink: { bold: true, color: inksOf(v.style).accent } })
}

export const CLOSE_ALL_TEXT = '[ close all ]'

export const closeAllTitle = (count: number): string => `close all ${count} items of the band at once (one ↺ brings them all back)`

const closeAllPart = (v: ItemsView, rows: readonly ItemRow[]): Part | null =>
  rows.length < 2 ? null : partOf(v, { key: 'closeall', button: 'open.closeall', text: CLOSE_ALL_TEXT, label: closeAllTitle(rows.length), press: () => v.act.closeAll(rows), ink: { bold: true } })

export const foldLimit = (bandRows: number, formRows: FormRows): number => (formRows === 'unknown' ? FOLDED_ROWS : Math.max(1, Math.min(FOLDED_ROWS, bandRows - 1 - formRows)))

export const bandLines = (fold: FoldedRows): BandLine[] => (fold.hidden.length ? [...fold.drawn, foldRow(fold.hidden)] : fold.drawn)


const itemsSection = (v: ItemsView): RenderElement | null => {
  const rows = rowsOf(v)
  const back = backPart(v)
  const corner = [closeAllPart(v, rows), back].filter((part): part is Part => part !== null)
  const fold = foldRows(rows, v.open.more, foldLimit(v.rows, v.formRows))
  const lines = bandLines(fold)
  if (!lines.length && !back) return null
  const timeCell = Math.max(0, ...fold.drawn.map(row => width(timeLabel(v, row.time))))
  const last = lines.length - 1
  return (
    <v.el.Box key="open" flexDirection="column" backgroundColor={inksOf(v.style).ground}>
      <v.el.Box key="rows" flexDirection="column" paddingLeft={ROW_INDENT}>
        {lines.map((line, i) => lineOf(v, line, timeCell, i === last ? corner : []))}
        {beyondLine(v, fold)}
        {!lines.length && back !== null ? <v.el.Box key="back" flexDirection="row" justifyContent="flex-end">{back.el}</v.el.Box> : null}
      </v.el.Box>
    </v.el.Box>
  )
}

export const drawOpenBand = (v: ItemsView, form: RenderElement | null): RenderElement | null => {
  const items = itemsSection(v)
  if (!items && !form) return null
  return <v.el.Box flexDirection="column" rowGap={form && items ? 1 : 0}>{items}{form}</v.el.Box>
}

export const ASK_LABEL = 'ask about this answer: puts a line about it at the head of the prompt'

export const answerPrompt = (question: string, summary: string): string => `About your answer to "${question}" (${summary}): `

const ANSWER_LEAD = /^(?:About your answer to "[^\n]*?" \([^\n]*?\): |Reminder: you have not answered this yet:\n\n[^\n]*?\?\?\n\n)/

export const reminderPrompt = (question: string): string => `Reminder: you have not answered this yet:\n\n${trackedParagraph(question)}\n\n`

export const withoutLead = (draft: string): string => draft.replace(ANSWER_LEAD, '')

const GUTTER_CELLS = 2

export type AnswerMark = { el: ElementTable; style: Style; question: string; key: string; columns: number; ask: () => void }

const markInk = (style: Style): { color: string } | { dimColor: true } => {
  const ink = kindInk(style, 'answer')
  return ink === undefined ? { dimColor: true } : { color: ink }
}

export const drawAnswerMark = (m: AnswerMark): RenderElement => (
  <m.el.Box key={m.key} flexDirection="column">
    <m.el.Box key="above" paddingLeft={GUTTER_CELLS}>
      <m.el.Text dimColor wrap="truncate-end">{'─'.repeat(Math.max(0, m.columns - GUTTER_CELLS))}</m.el.Text>
    </m.el.Box>
    <m.el.Box key="mark" flexDirection="row">
      <m.el.Box key="gutter" width={GUTTER_CELLS} flexShrink={0}>
        <m.el.Button key={`${m.key}.ask`} plain label={ASK_LABEL} onPress={() => m.ask()}>
          <m.el.Text bold color={kindInk(m.style, 'answer')}>{ANSWER_GLYPH}</m.el.Text>
        </m.el.Button>
      </m.el.Box>
      <m.el.Text key="question" wrap="wrap" {...markInk(m.style)}>{`answer to: ${m.question}`}</m.el.Text>
    </m.el.Box>
  </m.el.Box>
)
