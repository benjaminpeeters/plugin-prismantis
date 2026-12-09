import type { ElementTable, RenderElement } from 'claude-code'

import type { FoldState } from '../types'
import type { Entry, Group, NotesAdded, NotesKind, NotesLook, NotesView, NotesWidth, Patterns, Span, TermLook, TermPattern } from './notes'
import { CHANGE_VERBS, NOTES_COMMAND, NOTES_TITLE, groupKey, groupsOf, hiddenSub, isAdded, isGrey, isHidden, marksOf, mentionsOf, nextFold, pinned, spansOf } from './notes'
import { fitText, glyphButton, markText, width, wrapRanges } from './render'
import type { Style, Theme } from './theme'

export type Paint = { theme: Theme; background?: string; look: NotesLook; ask: (entry: Entry) => void; summarize: () => void }

export const paintOf = (style: Style, ask: Paint['ask'], summarize: Paint['summarize']): Paint => ({ theme: style.theme, background: style.background, look: style.notes, ask, summarize })

export type Sized = Paint & { columns: number; outer: number }

export type Room = { width: NotesWidth; columns: number; reply: number }

const notesColumns = ({ width, columns, reply }: Room, chrome: number): number => {
  if (width === 'text') return Math.min(columns, reply + GROUP_INDENT + chrome)
  return width === 'row' ? Math.min(columns, reply) : columns
}

export type Picker = { versions: readonly string[]; pick: (version: string) => void; top: () => void }

const colorOf = (theme: Theme, look: TermLook): string | undefined => ('token' in look.color ? theme[look.color.token] : look.color.value)

const drawMark = (el: ElementTable, paint: Paint, look: TermLook, text: string, key: string): RenderElement =>
  markText(el, look.look, colorOf(paint.theme, look), paint.background, text, key)

const drawSpan = (el: ElementTable, paint: Paint, s: Span, key: string): RenderElement | string => {
  const t = paint.theme
  const kind = s.kind
  if (kind === 'command') return <el.Text key={key} color={t[paint.look.commandColor]}>{s.text}</el.Text>
  if (kind === 'plain') return s.code ? <el.Text key={key} color={t.inlineCode}>{s.text}</el.Text> : s.text
  return drawMark(el, paint, kind.term.look, s.text, key)
}

const VERB_GLYPHS: Readonly<Record<string, string>> = { Added: '+', Fixed: '✓', Improved: '↑', Changed: '~', Removed: '−', Updated: '↻' }

type KindShape = { glyph: boolean; column: boolean; loudAdded: boolean }

const KIND_SHAPES: Record<NotesKind, KindShape> = {
  column: { glyph: false, column: true, loudAdded: false },
  'column-added': { glyph: false, column: true, loudAdded: true },
  glyph: { glyph: true, column: false, loudAdded: false },
  'glyph-added': { glyph: true, column: false, loudAdded: true },
  'glyph-column': { glyph: true, column: true, loudAdded: true },
}

const VERB_COLUMN = Math.max(...CHANGE_VERBS.map(width)) + 1

const ASK_GLYPH = '[?]'

const askButton = (el: ElementTable, paint: Paint, entry: Entry, key: string): RenderElement =>
  glyphButton(el, ASK_GLYPH, <el.Button key={`ask.${key}`} label="ask Claude to explain this entry" onPress={() => paint.ask(entry)} />, `ask.${key}`)

type Face = { color: string | undefined; bold?: boolean }

const ADDED_FACES: Record<NotesAdded, (theme: Theme) => Face> = {
  green: theme => ({ color: theme.diffAdded }),
  bright: theme => ({ color: theme.codeString }),
  strong: theme => ({ color: theme.diffAdded, bold: true }),
}

type Faces = { verb: Face; mark: Face; loud: boolean }

const facesOf = (paint: Paint, entry: Entry, shape: KindShape): Faces => {
  const t = paint.theme
  const grey = isGrey(entry)
  const loud = shape.loudAdded && isAdded(entry) && !grey
  const verb = loud ? ADDED_FACES[paint.look.added](t) : { color: t.codeComment }
  return { verb, loud, mark: loud ? verb : { color: shape.glyph || grey ? t.codeComment : t.bullet } }
}

const glyphOf = (shape: KindShape, verb: string | undefined): string => (shape.glyph ? (VERB_GLYPHS[verb ?? ''] ?? ' ') : '•')

export type Seg = { text: string; draw: (text: string, key: string) => RenderElement | string }

export type Piece = { seg: Seg; text: string }

const HANGING = 2

export const wrapSegs = (segs: readonly Seg[], first: number): Piece[][] => {
  const text = segs.map(s => s.text).join('')
  const starts: number[] = []
  let at = 0
  for (const seg of segs) {
    starts.push(at)
    at += seg.text.length
  }
  const piecesIn = (a: number, b: number): Piece[] =>
    segs.flatMap((seg, i) => {
      const from = Math.max(a, starts[i]!)
      const to = Math.min(b, starts[i]! + seg.text.length)
      return to > from ? [{ seg, text: text.slice(from, to) }] : []
    })
  return wrapRanges(text, first, first - HANGING).map(([a, b]) => piecesIn(a, b))
}

const plainSeg = (text: string, Text: ElementTable['Text'], face?: Face): Seg => ({ text, draw: (t, key) => (face ? <Text key={key} {...face}>{t}</Text> : t) })

const tagSegs = (el: ElementTable, paint: Paint, entry: Entry): { lead: Seg[]; label: Seg[] } => {
  const dim = { color: paint.theme.codeComment }
  const tag = entry.place.tag
  if (tag === undefined || tag.small) return { lead: [], label: [] }
  if (paint.look.tagStyle === 'lead') return { lead: [plainSeg(`${tag.label}: `, el.Text, dim)], label: [] }
  return paint.look.tagStyle === 'label' ? { lead: [], label: [plainSeg(` · ${tag.label}`, el.Text, dim)] } : { lead: [], label: [] }
}

const entrySegs = (el: ElementTable, paint: Sized, terms: readonly TermPattern[], entry: Entry, shape: KindShape, { verb, loud }: Faces): Seg[] => {
  const split = entry.split
  const { lead, label } = tagSegs(el, paint, entry)
  const inline = !shape.column && split ? [plainSeg(split.verb, el.Text, loud ? verb : undefined), plainSeg(' ', el.Text)] : []
  const text = split ? split.rest : entry.body
  const words = isGrey(entry) ? [plainSeg(text.replace(/`/g, ''), el.Text)] : spansOf(text, terms).map(s => ({ text: s.text, draw: (t: string, key: string) => drawSpan(el, paint, { ...s, text: t }, key) }))
  return [...lead, ...inline, ...words, ...label]
}

const MARK_WIDTH = 2

const GROUP_INDENT = 2

const chromeOf = (paint: Paint): number => MARK_WIDTH + (KIND_SHAPES[paint.look.kind].column ? VERB_COLUMN : 0) + ASK_GLYPH.length + 1

const textWidth = (paint: Sized): number => paint.columns - chromeOf(paint)

const drawEntry = (el: ElementTable, paint: Sized, terms: readonly TermPattern[], entry: Entry, key: string): RenderElement => {
  const { Box, Text } = el
  const shape = KIND_SHAPES[paint.look.kind]
  const split = entry.split
  const faces = facesOf(paint, entry, shape)
  const { verb: verbFace, mark: markFace } = faces
  const tint = isGrey(entry) ? { color: paint.theme.codeComment } : {}
  const [head = [], ...tail] = wrapSegs(entrySegs(el, paint, terms, entry, shape, faces), textWidth(paint))
  const ask = <Box key="ask" flexShrink={0} paddingLeft={1}>{askButton(el, paint, entry, key)}</Box>
  const after = paint.look.askAt === 'after'
  const last = tail.length
  const text = (pieces: Piece[], n: number) => <Text key={`l${n}`} wrap="wrap" {...tint}>{pieces.map((p, i) => p.seg.draw(p.text, `${key}.${n}.${i}`))}</Text>
  const line = (pieces: Piece[], n: number) => (after && n === last ? <Box key={`r${n}`} flexDirection="row">{text(pieces, n)}{ask}</Box> : text(pieces, n))
  return (
    <Box key={key} flexDirection="row" width="100%">
      <Text {...markFace}>{`${glyphOf(shape, split?.verb)} `}</Text>
      {shape.column ? <Box width={VERB_COLUMN} flexShrink={0}><Text {...verbFace}>{split?.verb ?? ''}</Text></Box> : null}
      <Box flexGrow={1} flexShrink={1} flexDirection="column">
        {line(head, 0)}
        {tail.length > 0 ? <Box paddingLeft={HANGING} flexDirection="column">{tail.map((pieces, n) => line(pieces, n + 1))}</Box> : null}
      </Box>
      {after ? null : <Box width={ASK_GLYPH.length + 1} flexShrink={0}>{ask}</Box>}
    </Box>
  )
}

const mentionSegs = (el: ElementTable, paint: Paint, patterns: Patterns, group: Group): Seg[] => {
  const found = mentionsOf(group, patterns)
  if (found.length === 0) return []
  const dim = { color: paint.theme.codeComment }
  const mark = ({ look }: TermPattern): Seg => ({ text: look.term, draw: (t, key) => drawMark(el, paint, look, t, key) })
  return [plainSeg(' · mentions ', el.Text, dim), ...found.flatMap((m, n) => (n > 0 ? [plainSeg(', ', el.Text, dim), mark(m)] : [mark(m)]))]
}

export const cutSegs = (segs: readonly Seg[], room: number): Piece[] => {
  const out: Piece[] = []
  let used = 0
  for (const seg of segs) {
    const w = width(seg.text)
    if (used + w > room) return room - used > 0 ? [...out, { seg, text: fitText(seg.text, room - used) }] : out
    out.push({ seg, text: seg.text })
    used += w
  }
  return out
}

const faceSegs = (el: ElementTable, paint: Paint, patterns: Patterns, group: Group, state: FoldState, shown: number): Seg[] => {
  const t = paint.theme
  const hidden = isHidden(group)
  const color = hidden ? t.codeComment : t.heading
  const dim = { color: t.codeComment }
  const extra = hidden ? [plainSeg(subCounts(group), el.Text, dim)] : state === 'open' ? [] : mentionSegs(el, paint, patterns, group)
  return [
    plainSeg(FOLD_ARROWS[state], el.Text, { color }),
    plainSeg(group.title, el.Text, { color, bold: !hidden }),
    plainSeg(`  ${group.entries.length}${foldWords(group, state, shown)}`, el.Text, dim),
    ...extra,
  ]
}

const subCounts = (group: Group): string => {
  const counts = new Map<string, number>()
  for (const e of group.entries) counts.set(hiddenSub(e), (counts.get(hiddenSub(e)) ?? 0) + 1)
  return ` · ${[...counts].map(([name, n]) => `${name} ${n}`).join(', ')}`
}

const subOf = (paint: Paint, e: Entry): string => {
  const where = e.place
  if (where.in === 'hidden') return paint.look.tagStyle === 'sub' && where.tag !== undefined ? `${where.sub} · ${where.tag.label}` : where.sub
  if (where.tag === undefined) return ''
  return paint.look.tagStyle === 'sub' || where.tag.small ? where.tag.label : ''
}

const drawBody = (el: ElementTable, paint: Sized, terms: readonly TermPattern[], group: Group, entries: Entry[]): RenderElement[] => {
  const { Box, Text } = el
  const row = (e: Entry) => drawEntry(el, paint, terms, e, `${groupKey(group.origin)}.${group.entries.indexOf(e)}`)
  const titled = [...new Set(entries.map(e => subOf(paint, e)).filter(s => s !== ''))]
  const subs = entries.some(e => subOf(paint, e) === '') ? ['', ...titled] : titled
  return subs.map(s => (
    <Box key={`sub.${s}`} flexDirection="column">
      {s === '' ? null : <Text color={paint.theme.codeComment} underline>{s}</Text>}
      {entries.filter(e => subOf(paint, e) === s).map(row)}
    </Box>
  ))
}

export type Folds = { state: (key: string, initial: FoldState) => FoldState; set: (key: string, state: FoldState) => void }

const FOLD_ARROWS: Record<FoldState, string> = { folded: '▸ ', important: '▿ ', open: '▾ ' }

const FOLD_VERBS: Record<FoldState, string> = { folded: 'fold', important: 'show the key entries of', open: 'show all of' }

const foldWords = (group: Group, state: FoldState, shown: number): string => {
  if (state === 'folded') return ' · folded'
  if (state === 'important') return shown === 0 ? ' · key entries: none' : ` · ${shown} shown: Added and yours`
  return group.folds.includes('important') ? ' · all' : ''
}

const entriesIn = (group: Group, state: FoldState): Entry[] => {
  if (state === 'open') return group.entries
  return state === 'important' ? group.entries.filter(pinned) : []
}

const drawGroup = (el: ElementTable, paint: Sized, patterns: Patterns, group: Group, folds: Folds, id: string): RenderElement => {
  const { Box, Text, Button } = el
  const name = groupKey(group.origin)
  const key = `${id}:${name}`
  const state = folds.state(key, group.fold)
  const next = nextFold(group, state)
  const entries = entriesIn(group, state)
  return (
    <Box key={name} flexDirection="column">
      <Button key={`fold.${name}`} plain label={`${FOLD_VERBS[next]} ${group.title}`} onPress={() => folds.set(key, next)}>
        <Text>{cutSegs(faceSegs(el, paint, patterns, group, state, entries.length), paint.outer).map((p, i) => p.seg.draw(p.text, `f${i}`))}</Text>
      </Button>
      {entries.length > 0 ? <Box flexDirection="column" paddingLeft={GROUP_INDENT}>{drawBody(el, paint, marksOf(patterns), group, entries)}</Box> : null}
    </Box>
  )
}

const neighbors = (view: NotesView, picker?: Picker): { older?: string; newer?: string; newest?: string } => {
  if (!picker) return {}
  const oldestAt = picker.versions.indexOf(view.versions.at(-1)!)
  const newestAt = picker.versions.indexOf(view.versions[0]!)
  if (oldestAt < 0 || newestAt < 0) throw new Error(`prismantis: the release notes show ${view.versions.join(', ')}, which the changelog does not hold`)
  return { older: picker.versions[oldestAt + 1], newer: newestAt > 0 ? picker.versions[newestAt - 1] : undefined, newest: newestAt > 1 ? picker.versions[0] : undefined }
}

export const SUMMARY_GLYPH = '\u{f0349}'

export const SUMMARY_CHIP = ` ${SUMMARY_GLYPH} `

export const SUMMARY_NAME = 'ask Claude what in these versions matters for your setup'

const summaryButton = (el: ElementTable, paint: Paint, at: 'head' | 'foot'): RenderElement => {
  const { Box, Button } = el
  return (
    <Box key={`${at}.edge`} flexGrow={1} justifyContent="flex-end">
      <Button key={`${at}.summary`} plain label={SUMMARY_NAME} onPress={paint.summarize}>
        {markText(el, 'tint', paint.theme.link, paint.background, SUMMARY_CHIP, `${at}.chip`)}
      </Button>
    </Box>
  )
}

const drawNavigation = (el: ElementTable, paint: Paint, view: NotesView, at: 'head' | 'foot', picker?: Picker): RenderElement => {
  const { Box, Text, Button } = el
  const t = paint.theme
  const { shown, note } = view
  const { older, newer, newest } = neighbors(view, picker)
  return (
    <Box key={at} flexDirection="row" columnGap={1} flexWrap="wrap">
      <Text bold color={t.heading}>{`${NOTES_TITLE}:`}</Text>
      {picker && older ? <Button key={`${at}.older`} variant="secondary" label={`‹ ${older}`} onPress={() => picker.pick(older)} /> : null}
      <Text bold color={t.accent}>{shown}</Text>
      {picker && newer ? <Button key={`${at}.newer`} variant="secondary" label={`${newer} ›`} onPress={() => picker.pick(newer)} /> : null}
      {picker && newest ? <Button key={`${at}.newest`} variant="secondary" label={`newest ${newest} »`} onPress={() => picker.pick(newest)} /> : null}
      {picker ? <Text color={t.codeComment}>{`or /${NOTES_COMMAND} pick`}</Text> : null}
      {picker && at === 'foot' ? <Button key="foot.top" variant="secondary" label="↑ top" onPress={() => picker.top()} /> : null}
      {note && at === 'head' ? <Text color={t.codeComment} wrap="wrap">{`· ${note}`}</Text> : null}
      {summaryButton(el, paint, at)}
    </Box>
  )
}

export const drawNotes = (el: ElementTable, paint: Paint, patterns: Patterns, view: NotesView, folds: Folds, id: string, room: Room, picker?: Picker): RenderElement => {
  const groups = groupsOf(view.entries, patterns)
  const columns = notesColumns(room, chromeOf(paint))
  const sized: Sized = { ...paint, columns: columns - GROUP_INDENT, outer: columns }
  return (
    <el.Box flexDirection="column" rowGap={1} width={columns}>
      {drawNavigation(el, paint, view, 'head', picker)}
      {groups.map(g => drawGroup(el, sized, patterns, g, folds, id))}
      {picker ? drawNavigation(el, paint, view, 'foot', picker) : null}
    </el.Box>
  )
}
