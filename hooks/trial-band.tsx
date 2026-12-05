import type { ElementTable, RenderElement } from 'claude-code'

import type { BandSite, TrialDelivery, TrialMark, TrialRun, TrialTab } from '../types'
import { accentOf } from './cards'
import { shade, tap, width } from './render'
import type { Style } from './theme'
import type { BandRow, Picks, TrialCheck, TrialOption, TrialSpec, TrialVariable } from './trials'
import { CLOSE, LEGEND_KEY, MARKS, MOVE_KEY, SEND_KEY, UNMARKED, checkEditKey, checkKey, chosenOption, isChosen, keptNotes, markGlyph, markedCount, markedRatio, noteLead, notesOf, optionKey, rowOf, variableEditKey, rowsChosen, selectKey, sendLabel, tabKey, variableOf } from './trials'

const sameRow = (a: BandRow | null, b: BandRow | null): boolean => a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b)

export type BandPress = { key: string; ctrl?: true; meta?: true }

export type BandCommand =
  | { do: 'pass' }
  | { do: 'move'; by: 1 | -1 }
  | { do: 'choose'; variable: string; n: number }
  | { do: 'mark'; id: string; mark: TrialMark }
  | { do: 'edit'; target: string }
  | { do: 'select'; variable: string }
  | { do: 'note' }
  | { do: 'legend' }
  | { do: 'tab' }
  | { do: 'pane' }
  | { do: 'send' }
  | { do: 'refuse'; why: string }

const PASS: BandCommand = { do: 'pass' }

const ON_A_ROW = 'move the ring onto a row first (j and k, Tab, or the arrows)'

const digitCommand = (feature: TrialSpec, focus: string, n: number): BandCommand => {
  const row = rowOf(focus)
  if (row === null) return { do: 'refuse', why: `A digit picks in the row the ring is on: ${ON_A_ROW}` }
  if ('variable' in row) {
    const variable = variableOf(feature, row.variable)
    return variable.options[n - 1] ? { do: 'choose', variable: variable.name, n } : { do: 'refuse', why: `${variable.name} has options 1 to ${variable.options.length}` }
  }
  const mark = MARKS[n - 1]
  return mark ? { do: 'mark', id: row.check, mark: mark.mark } : { do: 'refuse', why: `A check takes marks 1 to ${MARKS.length}: ${MARKS.map((m, i) => `${i + 1} ${m.glyph}`).join(' ')}` }
}

const editCommand = (focus: string): BandCommand => {
  const row = rowOf(focus)
  if (row === null) return { do: 'refuse', why: `e comments on the row the ring is on: ${ON_A_ROW}` }
  return { do: 'edit', target: 'variable' in row ? row.variable : row.check }
}

const selectCommand = (focus: string): BandCommand => {
  const row = rowOf(focus)
  return row !== null && 'variable' in row ? { do: 'select', variable: row.variable } : { do: 'refuse', why: `x chooses the look row the ring is on: ${ON_A_ROW}` }
}

const LETTERS = new Map<string, (feature: TrialSpec, focus: string) => BandCommand>([
  ['j', () => ({ do: 'move', by: 1 })],
  ['k', () => ({ do: 'move', by: -1 })],
  ['t', () => ({ do: 'tab' })],
  ['p', () => ({ do: 'pane' })],
  ['s', feature => (feature.checks.length ? { do: 'send' } : PASS)],
  ['n', () => ({ do: 'note' })],
  ['e', (_feature, focus) => editCommand(focus)],
  ['x', (_feature, focus) => selectCommand(focus)],
  ['?', () => ({ do: 'legend' })],
])

export const BAND_KEYS: readonly string[] = [...LETTERS.keys(), ...'0123456789']

export const bandKey = (feature: TrialSpec, focus: string, press: BandPress): BandCommand => {
  if (press.ctrl || press.meta) return PASS
  const letter = LETTERS.get(press.key)
  if (letter) return letter(feature, focus)
  return /^\d$/.test(press.key) ? digitCommand(feature, focus, Number(press.key)) : PASS
}

const ringRows = (feature: TrialSpec, picks: Picks, tab: TrialTab): string[] =>
  tab === 'looks' ? feature.variables.map(x => optionKey(x.name, chosenOption(feature, picks, x.name))) : feature.checks.map(c => checkEditKey(c.id))

export const stepRing = (feature: TrialSpec, picks: Picks, focus: string, by: 1 | -1, tab: TrialTab): string | undefined => {
  const keys = ringRows(feature, picks, tab)
  const at = keys.findIndex(k => sameRow(rowOf(k), rowOf(focus)))
  return keys[at === -1 ? (by === 1 ? 0 : keys.length - 1) : Math.min(keys.length - 1, Math.max(0, at + by))]
}

const MARK_WAY = `a click on a check's mark moves it on: ${MARKS.map(m => m.glyph).join(' ')} ${UNMARKED}`

export const NOTES_LINE = `✎ or e: comment on a row · n: note on the run · it goes in the prompt after ${noteLead(null).trim()}, Enter keeps it · notes add up; -<n> instead of a text removes note n`

export const KEYS_LINE = [
  'ctrl+x tab: keys',
  'j k move by row',
  'Enter presses',
  'a digit picks in the ▸ row',
  'x chooses the ▸ row',
  't looks or checks',
  'e comment',
  'n note',
  'p pane or band',
  's send',
  '? legend',
  `/prismantis try ${CLOSE} ends the band`,
].join(' · ')

export const legendLines = (): string[] => [
  [`${MARKS.map(m => `${m.glyph} ${m.word}`).join(' ')} ${UNMARKED} not marked`, MARK_WAY, '✎ comment on the row', `${CHOSEN_GLYPH} chosen row, ${OPEN_GLYPH} not chosen yet`, 'the lit chip is the current pick', "▸ the ring's row"].join(' · '),
  NOTES_LINE,
  KEYS_LINE,
]

export type BandActions = {
  choose: (variable: string, n: number) => void
  mark: (id: string, mark: TrialMark) => void
  cycle: (id: string) => void
  edit: (target: string) => void
  note: () => void
  legend: () => void
  select: (variable: string) => void
  tab: (tab: TrialTab) => void
  pane: () => void
  send: () => Promise<void>
}

export type BandView = { el: ElementTable; style: Style; feature: TrialSpec; run: TrialRun; columns: number; rows: number; focus: string | null; site: BandSite; act: BandActions }

type Inks = { accent: string | undefined; rule: string | undefined; current: string | undefined; ground: string | undefined; legend: string | undefined }

const CURRENT_SHARE = 0.35

const TINT_SHARE = 0.12

const LEGEND_SHARE = 0.6

export const inksOf = (style: Style): Inks => {
  const accent = accentOf(style)
  return {
    accent,
    rule: style.theme.rule,
    current: shade(accent, style.background, CURRENT_SHARE),
    ground: shade(accent, style.background, TINT_SHARE),
    legend: shade(style.theme.rule, style.background, LEGEND_SHARE),
  }
}

const CHECKS_ROW = 'checks'

const NOTE_ROW = 'note'

const GUTTER = 2

const DETAIL_ROWS = 3

const CHIP_ENDS = 2

const TAP = 3

const CHOSEN_GLYPH = '◆'

const OPEN_GLYPH = '◇'

const cut = (v: BandView): 'truncate-end' | 'wrap' => (v.site === 'band' ? 'truncate-end' : 'wrap')

const chip = (v: BandView, label: string, current: boolean): RenderElement => {
  const inks = inksOf(v.style)
  return <v.el.Text bold={current} dimColor={!current} backgroundColor={current ? inks.current : inks.rule}>{` ${label} `}</v.el.Text>
}

const optionLabel = (n: number, option: TrialOption): string => `${n} ${option.short}`

const optionCell = (feature: TrialSpec): number => Math.max(...feature.variables.flatMap(v => v.options.map((o, i) => width(optionLabel(i + 1, o))))) + CHIP_ENDS + 1

const labelWidth = (v: BandView): number => Math.max(...[...v.feature.variables.map(x => x.name), CHECKS_ROW, NOTE_ROW].map(width)) + 2

const bodyRoom = (v: BandView): number => Math.max(1, v.columns - GUTTER - labelWidth(v))

const linesOf = (text: string, room: number): number => Math.max(1, Math.ceil(width(text) / Math.max(1, room)))

const wrapLines = (widths: readonly number[], room: number): number => {
  let lines = 1
  let used = 0
  for (const w of widths) {
    if (used + w > room && used) {
      lines++
      used = w
    } else used += w
  }
  return lines
}

const optionButton = (v: BandView, variable: TrialVariable, n: number): RenderElement => {
  const option = variable.options[n - 1]!
  return (
    <v.el.Button key={optionKey(variable.name, n)} plain label={`${variable.name}${n}: ${option.say}`} onPress={() => v.act.choose(variable.name, n)}>
      {chip(v, optionLabel(n, option), chosenOption(v.feature, v.run.picks, variable.name) === n)}
    </v.el.Button>
  )
}

const optionsBody = (v: BandView, variable: TrialVariable): RenderElement => {
  const cell = optionCell(v.feature)
  return (
    <v.el.Box flexDirection="row" flexWrap="wrap">
      {variable.options.map((_, i) => <v.el.Box key={`o${i}`} width={cell} flexShrink={0}>{optionButton(v, variable, i + 1)}</v.el.Box>)}
    </v.el.Box>
  )
}

const markColor = (style: Style, mark: TrialMark): string | undefined => {
  const t = style.theme
  const colors: Record<TrialMark, string | undefined> = { passed: t.diffAdded, likely: t.diffAdded, partly: t.heading, failed: t.diffRemoved, unclear: accentOf(style), unassessed: undefined }
  return colors[mark]
}

const markFace = (v: BandView, mark: TrialMark | undefined, text: string): RenderElement =>
  mark !== undefined ? <v.el.Text bold color={markColor(v.style, mark)}>{text}</v.el.Text> : <v.el.Text dimColor>{text}</v.el.Text>

const numbered = (notes: readonly string[]): string[] => notes.map((n, i) => (notes.length > 1 ? `${i + 1}. ${n}` : n))

const withComments = (run: TrialRun, target: string, text: string): string => {
  const notes = notesOf(run, target)
  return notes.length ? `${text} · ✎ ${numbered(notes).join(' · ')}` : text
}

const cycleButton = (v: BandView, check: TrialCheck): RenderElement => {
  const mark = v.run.checks[check.id]
  return (
    <v.el.Button key={checkKey(check.id)} plain label={`${withComments(v.run, check.id, `${check.id} ${check.text}`)} · a click gives the next mark, ${MARKS.map(m => m.glyph).join(' ')} then ${UNMARKED}`} onPress={() => v.act.cycle(check.id)}>
      {markFace(v, mark, tap(markGlyph(mark)))}
    </v.el.Button>
  )
}

const editButton = (v: BandView, target: string, key: string): RenderElement => {
  const has = keptNotes(v.run, target) > 0
  return (
    <v.el.Button key={key} plain label={`add a comment on ${target}: puts ${noteLead(target)}in the prompt`} onPress={() => v.act.edit(target)}>
      <v.el.Text dimColor={!has} color={has ? inksOf(v.style).accent : undefined}>{tap('✎')}</v.el.Text>
    </v.el.Button>
  )
}

const selectButton = (v: BandView, variable: TrialVariable): RenderElement => {
  const chosen = isChosen(v.run, variable.name)
  return (
    <v.el.Button key={selectKey(variable.name)} plain label={chosen ? `${variable.name}: chosen; a click (or x) takes the choice back` : `choose the current ${variable.name} option as your pick (x)`} onPress={() => v.act.select(variable.name)}>
      <v.el.Text bold={chosen} dimColor={!chosen} color={chosen ? v.style.theme.diffAdded : undefined}>{tap(chosen ? CHOSEN_GLYPH : OPEN_GLYPH)}</v.el.Text>
    </v.el.Button>
  )
}

const commentLines = (v: BandView, notes: readonly string[], key: string): RenderElement[] =>
  numbered(notes).map((note, i) => (
    <v.el.Text key={`${key}.${i}`} dimColor italic wrap={cut(v)}>{`↳ ${note}`}</v.el.Text>
  ))

const checkBody = (v: BandView, check: TrialCheck): RenderElement => (
  <v.el.Box flexDirection="column">
    <v.el.Box key="line" flexDirection="row">
      {cycleButton(v, check)}
      {editButton(v, check.id, checkEditKey(check.id))}
      <v.el.Box key="text" flexShrink={1}><v.el.Text wrap={cut(v)}>{`${check.id} ${check.text}`}</v.el.Text></v.el.Box>
    </v.el.Box>
    {commentLines(v, notesOf(v.run, check.id), 'comment')}
  </v.el.Box>
)

const variableBody = (v: BandView, variable: TrialVariable): RenderElement => (
  <v.el.Box flexDirection="column">
    <v.el.Box key="line" flexDirection="row">
      {selectButton(v, variable)}
      {editButton(v, variable.name, variableEditKey(variable.name))}
      <v.el.Box key="options" flexShrink={1} marginLeft={1}>{optionsBody(v, variable)}</v.el.Box>
    </v.el.Box>
    {commentLines(v, notesOf(v.run, variable.name), 'comment')}
  </v.el.Box>
)

type DrawnRow = { key: string; armed: boolean; body: RenderElement }

const armedAt = (v: BandView, row: BandRow): boolean => v.focus !== null && sameRow(rowOf(v.focus), row)

const gutter = (v: BandView, armed: boolean): RenderElement => (
  <v.el.Box key="gutter" width={GUTTER} flexShrink={0}>
    <v.el.Text color={inksOf(v.style).accent}>{armed ? '▸' : ' '}</v.el.Text>
  </v.el.Box>
)

const section = (v: BandView, label: string, rows: readonly DrawnRow[]): RenderElement[] => {
  const name = labelWidth(v)
  return rows.map((r, i) => (
    <v.el.Box key={r.key} flexDirection="row">
      {gutter(v, r.armed)}
      <v.el.Box key="label" width={name} flexShrink={0}>{i ? null : <v.el.Text bold>{label}</v.el.Text>}</v.el.Box>
      <v.el.Box key="body" flexShrink={1}>{r.body}</v.el.Box>
    </v.el.Box>
  ))
}

const looksRows = (v: BandView): RenderElement[] =>
  v.feature.variables.flatMap(x => section(v, x.name, [{ key: `row.${x.name}`, armed: armedAt(v, { variable: x.name }), body: variableBody(v, x) }]))

const checkRows = (v: BandView): RenderElement[] =>
  section(v, CHECKS_ROW, v.feature.checks.map(c => ({ key: `row.check.${c.id}`, armed: armedAt(v, { check: c.id }), body: checkBody(v, c) })))

const noteRows = (v: BandView): RenderElement[] =>
  v.run.note.length ? section(v, NOTE_ROW, [{ key: 'row.note', armed: false, body: <v.el.Box flexDirection="column">{commentLines(v, v.run.note, 'note')}</v.el.Box> }]) : []

const shownTab = (v: BandView): TrialTab => (v.feature.variables.length ? v.run.view.tab : 'checks')

const tabRows = (v: BandView): RenderElement[] => (shownTab(v) === 'looks' ? looksRows(v) : checkRows(v))

export const rowDetail = (feature: TrialSpec, run: TrialRun, focus: string): string | undefined => {
  const row = rowOf(focus)
  if (row === null) return undefined
  if ('variable' in row) {
    const variable = feature.variables.find(x => x.name === row.variable)
    return variable && withComments(run, variable.name, `${variable.name}: ${variable.what}`)
  }
  const check = feature.checks.find(c => c.id === row.check)
  return check && withComments(run, check.id, `${check.id} ${check.text}`)
}

const detailOf = (v: BandView): string | undefined => (v.site === 'band' && v.focus !== null ? rowDetail(v.feature, v.run, v.focus) : undefined)

const detailLine = (v: BandView, detail: string): RenderElement => (
  <v.el.Box key="detail" paddingLeft={GUTTER}><v.el.Text wrap="wrap" maxLines={DETAIL_ROWS}>{detail}</v.el.Text></v.el.Box>
)

const legendBlock = (v: BandView): RenderElement => (
  <v.el.Box key="legend" flexDirection="column" paddingX={1} backgroundColor={inksOf(v.style).legend}>
    {legendLines().map((line, i) => <v.el.Text key={`l${i}`} wrap="wrap">{line}</v.el.Text>)}
  </v.el.Box>
)

const keyFace = (v: BandView, key: string, label: string): RenderElement => (
  <v.el.Text>
    <v.el.Text key="k" bold color={inksOf(v.style).accent}>{`${key} `}</v.el.Text>
    <v.el.Text key="l">{label}</v.el.Text>
  </v.el.Text>
)

const deliveryText = (delivery: TrialDelivery): string => (delivery.delivered ? 'sent' : `not sent: ${delivery.reason}`)

type HeadButton = { key: string; letter: string; label: string; tip: string; press: () => unknown }

const moveLabel = (run: TrialRun): string => (run.view.inPane ? '⇲ band' : '⇱ pane')

const headButtonsOf = (v: BandView): HeadButton[] => [
  ...(v.feature.checks.length
    ? [{ key: SEND_KEY, letter: 's', label: sendLabel(v.run), tip: v.run.to === null ? 'put the results in the prompt' : `send the results to session ${v.run.to}`, press: v.act.send }]
    : []),
  { key: MOVE_KEY, letter: 'p', label: moveLabel(v.run), tip: v.run.view.inPane ? 'move the trial back into the band and close the pane' : 'move the trial into a pane beside the transcript', press: v.act.pane },
]

const headTexts = (v: BandView): string[] => [rowsChosen(v.feature, v.run), ...(v.feature.checks.length ? [markedCount(v.feature, v.run)] : []), ...(v.run.delivery ? [deliveryText(v.run.delivery)] : [])]

const headParts = (v: BandView): RenderElement[] => {
  const { Button, Text } = v.el
  return [
    ...headTexts(v).map((text, i) => <Text key={`t${i}`} dimColor>{text}</Text>),
    ...headButtonsOf(v).map(b => <Button key={b.key} plain label={b.tip} onPress={b.press}>{keyFace(v, b.letter, b.label)}</Button>),
  ]
}

const headWidth = (v: BandView): number => [...headTexts(v).map(width), ...headButtonsOf(v).map(b => 2 + width(b.label))].reduce((sum, w) => sum + w + 2, 0)

const titleText = (v: BandView): string => `${v.feature.title} trial ${v.run.run}`

const MIN_FILL = 3

const ruleWidth = (v: BandView): number => 3 + width(titleText(v)) + 2

const headFits = (v: BandView): boolean => ruleWidth(v) + MIN_FILL + headWidth(v) <= v.columns

const head = (v: BandView): RenderElement => {
  const { Box, Text } = v.el
  const inks = inksOf(v.style)
  const fits = headFits(v)
  const fill = fits ? v.columns - ruleWidth(v) - headWidth(v) : Math.max(MIN_FILL, v.columns - ruleWidth(v))
  const parts = <Box key="buttons" flexDirection="row" flexWrap="wrap" columnGap={2} flexShrink={0} paddingLeft={fits ? 0 : GUTTER}>{headParts(v)}</Box>
  const rule = (
    <Box key="rule" flexDirection="row">
      <Text key="lead" color={inks.rule}>── </Text>
      <Text key="title" bold color={inks.accent}>{titleText(v)}</Text>
      <Text key="fill" color={inks.rule}>{` ${'─'.repeat(fill)} `}</Text>
      {fits ? parts : null}
    </Box>
  )
  return fits ? <Box key="head">{rule}</Box> : <Box key="head" flexDirection="column">{rule}{parts}</Box>
}

const tabsRow = (v: BandView): RenderElement => {
  const looks: [TrialTab, string][] = v.feature.variables.length ? [['looks', 'looks']] : []
  const tabs: [TrialTab, string][] = [...looks, ['checks', `checks ${markedRatio(v.feature, v.run)}`]]
  return (
    <v.el.Box key="tabs" flexDirection="row" columnGap={1} paddingLeft={GUTTER}>
      {tabs.map(([tab, label]) => (
        <v.el.Button key={tabKey(tab)} plain label={`show the ${tab} (t)`} onPress={() => v.act.tab(tab)}>
          {chip(v, label, shownTab(v) === tab)}
        </v.el.Button>
      ))}
      <v.el.Button key={LEGEND_KEY} plain label="show or hide what the symbols and keys mean (?)" onPress={v.act.legend}>
        {chip(v, '? legend', v.run.view.legend)}
      </v.el.Button>
    </v.el.Box>
  )
}

const variableHeight = (v: BandView, variable: TrialVariable): number =>
  wrapLines(variable.options.map(() => optionCell(v.feature)), bodyRoom(v) - 2 * TAP - 1) + keptNotes(v.run, variable.name)

const checkHeight = (v: BandView, check: TrialCheck): number => 1 + keptNotes(v.run, check.id)

const bodyHeight = (v: BandView): number =>
  (shownTab(v) === 'looks' ? v.feature.variables.map(x => variableHeight(v, x)) : v.feature.checks.map(c => checkHeight(v, c))).reduce((a, b) => a + b, 0) + keptNotes(v.run, null)

const legendHeight = (v: BandView): number => legendLines().reduce((sum, line) => sum + linesOf(line, v.columns - 2), 0)

const HEAD_ROWS = 2

const legendReplacesRows = (v: BandView): boolean => {
  const detail = detailOf(v)
  const used = HEAD_ROWS + (headFits(v) ? 0 : 1) + bodyHeight(v) + (detail === undefined ? 0 : Math.min(DETAIL_ROWS, linesOf(detail, v.columns - GUTTER)))
  return v.site === 'band' && used + legendHeight(v) > v.rows
}

const formParts = (v: BandView): RenderElement[] => {
  if (v.run.view.legend && legendReplacesRows(v)) return [legendBlock(v)]
  const detail = detailOf(v)
  return [...tabRows(v), ...noteRows(v), ...(detail === undefined ? [] : [detailLine(v, detail)]), ...(v.run.view.legend ? [legendBlock(v)] : [])]
}

const headOnly = (v: BandView): boolean => v.site === 'band' && v.run.view.inPane

export const drawTrialForm = (v: BandView): RenderElement => (
  <v.el.Box key="trial" flexDirection="column" backgroundColor={inksOf(v.style).ground}>
    {head(v)}
    {headOnly(v) ? null : [tabsRow(v), ...formParts(v)]}
  </v.el.Box>
)

export const missingTrial = ({ Text }: ElementTable, style: Style, run: TrialRun): RenderElement => (
  <Text key="trial" color={style.theme.diffRemoved} wrap="wrap">{`✗ The band holds trial run ${run.run}, a ${run.feature} trial, but no ${run.feature} trial is offered now: its option is off, or the trial was removed. \`/prismantis try ${CLOSE}\` ends the band.`}</Text>
)
