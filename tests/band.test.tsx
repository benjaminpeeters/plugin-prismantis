import type { ElementTable } from 'claude-code'
import type { TestBody } from 'claude-code/testing'
import { expect, test } from 'claude-code/testing'

import type { BandSite, TrialState } from '../types'

import type { BandActions } from '../hooks/trial-band'
import { BAND_KEYS, KEYS_LINE, NOTES_LINE, bandKey, drawTrialForm, legendLines, rowDetail, stepRing } from '../hooks/trial-band'
import type { TrialSpec } from '../hooks/trials'
import { LEGEND_KEY, MOVE_KEY, SEND_KEY, TRIAL_STATE, afterLead, bandRun, checkInRun, checkKey, checkEditKey, checkSummary, keptNotes, legendInRun, markInRun, moveInRun, noteInRun, noteLead, noteProblem, noteReply, optionKey, pickInRun, picksLine, readNote, rowOf, rowsChosen, selectInRun, selectKey, startRun, tabInRun, tabKey, variableEditKey } from '../hooks/trials'
import { questionsIn } from '../hooks/open-items'
import { tap, width } from '../hooks/render'
import { resolveStyle } from '../hooks/theme'
import { DEFAULTS } from './manifest-defaults'
import type { Drawn } from './tree'
import { nodesOf, textOf } from './tree'

const SPEC: TrialSpec = {
  name: 'cards',
  title: 'Sample cards',
  variables: [
    { name: 'edge', what: 'the border', options: [{ short: 'round', say: 'round corners' }, { short: 'square', say: 'square corners' }] },
    { name: 'mark', what: 'the marker', options: [{ short: 'dot', say: 'a dot' }, { short: 'star', say: 'a star' }, { short: 'none', say: 'no marker' }] },
  ],
  checks: [
    { id: '1', text: 'the border is round' },
    { id: '2', text: 'the marker shows' },
  ],
}

const RUN = { origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } } as const

const run = (state = startRun(TRIAL_STATE, SPEC, {}, null)) => bandRun(state)!

const add = (target: string | null, text: string) => ({ kind: 'add' as const, target, text })

const promptStandIn = (on: Parameters<TestBody>[1]) => {
  const filled: string[] = []
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
  on('prompt.fill', (_$, e) => {
    filled.push(e.text)
    return { isFilled: true } as never
  })
  return filled
}

test('a ?? paragraph in a note or a comment follows the sent line as a paragraph of its own, ending in ??, so the session that reads it tracks it; a send without one is the line alone', () => {
  const state = startRun(TRIAL_STATE, SPEC, {}, null)
  const asked = noteInRun(noteInRun(noteInRun(state, 1, add('edge', 'too round.\n\nwhy round??')), 1, add(null, 'looks fine. Why a star??')), 1, add(null, 'and `a ?? b`, fine?'))
  const sent = checkSummary(SPEC, run(asked))
  expect(sent).toBe('Sample cards trial 1: baseline, picks: edge1 round ?, mark1 dot ?, checks: 1 ○ 2 ○, comments: edge "too round.\\n\\nwhy round??", note: "looks fine. Why a star??" "and `a ?? b`, fine?"\n\nwhy round??\n\nlooks fine. Why a star??')
  expect(questionsIn(sent)).toEqual(['why round?', 'looks fine. Why a star?'])
  const plain = noteInRun(state, 1, add(null, 'why round?'))
  expect(checkSummary(SPEC, run(plain))).toBe('Sample cards trial 1: baseline, picks: edge1 round ?, mark1 dot ?, checks: 1 ○ 2 ○, note: "why round?"')
  expect(questionsIn(checkSummary(SPEC, run(plain)))).toEqual([])
})

test('a mark is set by a click and cleared by a second click on it; another mark replaces it', () => {
  const state = startRun(TRIAL_STATE, SPEC, {}, null)
  const likely = markInRun(state, 1, '2', 'likely')
  expect(run(likely).checks).toEqual({ '2': 'likely' })
  expect(run(markInRun(likely, 1, '2', 'unclear')).checks).toEqual({ '2': 'unclear' })
  expect(run(markInRun(likely, 1, '2', 'likely')).checks).toEqual({})
  expect(() => markInRun(state, 1, '2', 'maybe' as never)).toThrow('maybe is not a trial mark')
})

test('notes add up: a second note on the run or on a row is kept beside the first, -<n> removes note n, and the sent line carries all of them in order', () => {
  const state = startRun(TRIAL_STATE, SPEC, { mark: 3 }, null)
  const two = noteInRun(noteInRun(state, 1, add(null, 'first')), 1, add(null, 'second, with "quotes"'))
  expect(run(two).note).toEqual(['first', 'second, with "quotes"'])
  const rows = noteInRun(noteInRun(two, 1, add('2', 'lands low')), 1, add('2', 'by one line'))
  const marked = noteInRun(markInRun(rows, 1, '1', 'passed'), 1, add('mark', 'too loud'))
  expect(checkSummary(SPEC, run(marked))).toBe('Sample cards trial 1: mark3, picks: edge1 round ?, mark3 none ?, checks: 1 ✓ 2 ○, comments: mark "too loud" 2 "lands low" "by one line", note: "first" "second, with \\"quotes\\""')
  const removed = noteInRun(marked, 1, { kind: 'remove', target: '2', n: 1 })
  expect(run(removed).comments['2']).toEqual(['by one line'])
  expect(run(noteInRun(removed, 1, { kind: 'remove', target: '2', n: 1 })).comments).toEqual({ mark: ['too loud'] })
  expect(noteProblem(run(marked), { kind: 'remove', target: '2', n: 3 })).toBe('2 has no note 3: its notes are 1 to 2')
  expect(noteProblem(run(marked), { kind: 'remove', target: null, n: 5 })).toBe('the run has no note 5: its notes are 1 to 2')
  expect(noteProblem(run(marked), add(null, 'x'))).toBeUndefined()
  expect(() => noteInRun(marked, 1, { kind: 'remove', target: 'edge', n: 1 })).toThrow('edge has no note 1: it has none')
  expect(keptNotes(run(marked), '2')).toBe(2)
  expect(rowDetail(SPEC, run(marked), checkKey('2'))).toBe('2 the marker shows · ✎ 1. lands low · 2. by one line')
})

test('/prismantis note: a variable name or check id first names the row, -<n> removes note n, an empty text or an unknown number is refused', () => {
  expect(readNote(SPEC, ' 2 lands low ')).toEqual({ ok: true, change: add('2', 'lands low') })
  expect(readNote(SPEC, 'mark too loud')).toEqual({ ok: true, change: add('mark', 'too loud') })
  expect(readNote(SPEC, 'looks fine overall')).toEqual({ ok: true, change: add(null, 'looks fine overall') })
  expect(readNote(SPEC, '2 -1')).toEqual({ ok: true, change: { kind: 'remove', target: '2', n: 1 } })
  expect(readNote(SPEC, '-2')).toEqual({ ok: true, change: { kind: 'remove', target: null, n: 2 } })
  expect(readNote(SPEC, '2')).toEqual({ ok: false, problem: 'nothing written after /prismantis note 2: write a text to add a note, or -<n> to remove note n' })
  expect(readNote(SPEC, '')).toMatchObject({ ok: false })
  expect(readNote(SPEC, '7 nope')).toEqual({ ok: false, problem: 'the Sample cards trial has no check 7: its checks are 1, 2' })
  expect(afterLead(SPEC, '/prismantis note edge rounder')).toBe('rounder')
  expect(noteReply(SPEC, add('mark', 'x'), 2, 3)).toBe('Comment 2 kept on row mark (trial run 3).')
  expect(noteReply(SPEC, add(null, 'x'), 2, 3)).toBe('Note 2 kept on trial run 3.')
  expect(noteReply(SPEC, { kind: 'remove', target: '2', n: 1 }, 0, 3)).toBe('Comment 1 removed from check 2 (trial run 3); 0 left.')
  expect(noteLead('2')).toBe('/prismantis note 2 ')
})

test('choosing a row marks its current option as the pick; switching the option takes the choice back; the line lists every variable', () => {
  const state = pickInRun(startRun(TRIAL_STATE, SPEC, {}, null), SPEC, 1, 'mark', 2)
  const chosen = selectInRun(selectInRun(state, SPEC, 1, 'mark'), SPEC, 1, 'edge')
  expect(rowsChosen(SPEC, run(chosen))).toBe('rows chosen 2/2')
  expect(picksLine(SPEC, run(chosen))).toBe('edge1 round ✓, mark2 star ✓')
  expect(picksLine(SPEC, run(pickInRun(chosen, SPEC, 1, 'mark', 3)))).toBe('edge1 round ✓, mark3 none ?')
  expect(picksLine(SPEC, run(pickInRun(pickInRun(chosen, SPEC, 1, 'mark', 2), SPEC, 1, 'edge', 1)))).toBe('edge1 round ✓, mark2 star ✓')
  expect(rowOf(selectKey('edge'))).toEqual({ variable: 'edge' })
})

test('moving to the pane and back is a run state', () => {
  const state = startRun(TRIAL_STATE, SPEC, {}, null)
  expect(run(state).view).toEqual({ legend: false, tab: 'looks', inPane: false })
  expect(run(moveInRun(state, 1)).view.inPane).toBe(true)
  expect(run(moveInRun(moveInRun(state, 1), 1)).view.inPane).toBe(false)
  expect(run(moveInRun(markInRun(state, 1, '1', 'passed'), 1)).checks).toEqual({ '1': 'passed' })
})

test('band keys: j and k move by row within the tab, a digit picks, x chooses, e comments, t tabs, p moves between band and pane, ? the legend', () => {
  const key = (focus: string, k: string) => bandKey(SPEC, focus, { key: k })
  expect(key('', 'j')).toEqual({ do: 'move', by: 1 })
  expect(key(optionKey('mark', 1), '3')).toEqual({ do: 'choose', variable: 'mark', n: 3 })
  expect(key(checkKey('2'), '3')).toEqual({ do: 'mark', id: '2', mark: 'likely' })
  expect(key(SEND_KEY, '1')).toMatchObject({ do: 'refuse' })
  expect(key(optionKey('edge', 1), 'x')).toEqual({ do: 'select', variable: 'edge' })
  expect(key(optionKey('edge', 1), 'e')).toEqual({ do: 'edit', target: 'edge' })
  expect(key('', 'p')).toEqual({ do: 'pane' })
  expect(key('', 't')).toEqual({ do: 'tab' })
  expect(key('', '?')).toEqual({ do: 'legend' })
  expect(key('', 'c')).toEqual({ do: 'pass' })
  expect([...BAND_KEYS].sort()).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '?', 'e', 'j', 'k', 'n', 'p', 's', 't', 'x'])
  expect(key('', 'h')).toEqual({ do: 'pass' })
  expect(stepRing(SPEC, { mark: 2 }, '', 1, 'looks')).toBe(optionKey('edge', 1))
  expect(stepRing(SPEC, { mark: 2 }, variableEditKey('edge'), 1, 'looks')).toBe(optionKey('mark', 2))
  expect(stepRing(SPEC, {}, '', -1, 'checks')).toBe(checkEditKey('2'))
  expect(rowOf(selectKey('edge'))).toEqual({ variable: 'edge' })
  expect(rowOf(checkEditKey('2'))).toEqual({ check: '2' })
  expect(rowOf(SEND_KEY)).toBeNull()
})

test('the legend names the marks and how a check takes them, ✎, ◆, the current pick, the ring row, notes and the keys', () => {
  expect(legendLines()).toEqual([
    "✓ works ✗ fails ~ likely ◐ partly ? unclear – cannot tell ○ not marked · a click on a check's mark moves it on: ✓ ✗ ~ ◐ ? – ○ · ✎ comment on the row · ◆ chosen row, ◇ not chosen yet · the lit chip is the current pick · ▸ the ring's row",
    NOTES_LINE,
    KEYS_LINE,
  ])
  expect(NOTES_LINE).toContain('notes add up; -<n> instead of a text removes note n')
  expect(KEYS_LINE).toContain('p pane or band')
})

const STAND_IN = { Box: 'Box', Text: 'Text', Button: 'Button', Input: 'Input' } as unknown as ElementTable

const STYLE = resolveStyle(DEFAULTS)

type Harness = { tree: () => Drawn[]; byKey: (key: string) => Drawn | undefined; texts: () => string[]; press: (key: string) => void; state: () => TrialState }

const harness = (options: { site?: BandSite; rows?: number; columns?: number; focus?: string | null; state?: TrialState } = {}): Harness => {
  let state = options.state ?? startRun(TRIAL_STATE, SPEC, {}, null)
  const change = (next: (s: TrialState) => TrialState) => {
    state = next(state)
  }
  const act: BandActions = {
    choose: (variable, n) => change(s => pickInRun(s, SPEC, 1, variable, n)),
    mark: (id, mark) => change(s => markInRun(s, 1, id, mark)),
    cycle: id => change(s => checkInRun(s, 1, id)),
    edit: () => undefined,
    note: () => undefined,
    legend: () => change(s => legendInRun(s, 1)),
    select: variable => change(s => selectInRun(s, SPEC, 1, variable)),
    tab: tab => change(s => tabInRun(s, 1, tab)),
    pane: () => change(s => moveInRun(s, 1)),
    send: async () => undefined,
  }
  const draw = () =>
    nodesOf(drawTrialForm({ el: STAND_IN, style: STYLE, feature: SPEC, run: bandRun(state)!, columns: options.columns ?? 185, rows: options.rows ?? 40, focus: options.focus ?? null, site: options.site ?? 'band', act }))
  const keyOf = (node: Drawn) => node.key ?? (node.props?.key as string | undefined)
  return {
    tree: draw,
    byKey: key => draw().find(node => keyOf(node) === key),
    texts: () => draw().filter(node => node.type === 'Text').map(textOf),
    press: key => {
      const button = draw().find(node => keyOf(node) === key && node.type === 'Button')
      if (!button?.onPress) throw new Error(`no button ${key} is drawn`)
      button.onPress()
    },
    state: () => state,
  }
}

test('every one-glyph button is three cells wide: the glyph with a clickable cell on each side', () => {
  const band = harness()
  for (const key of [selectKey('edge'), variableEditKey('mark')]) expect(width(textOf(band.byKey(key)))).toBe(3)
  band.press(tabKey('checks'))
  for (const key of [checkKey('1'), checkEditKey('2')]) expect(width(textOf(band.byKey(key)))).toBe(3)
  expect(tap('✓')).toBe(' ✓ ')
})

test('the band draws its head, the looks | checks tabs with a ? legend chip, and one tab of rows; a press changes the run', () => {
  const band = harness()
  expect(band.texts()).toContain('Sample cards trial 1')
  for (const key of [tabKey('looks'), tabKey('checks'), LEGEND_KEY, SEND_KEY, MOVE_KEY, optionKey('edge', 2), optionKey('mark', 3)]) expect(band.byKey(key)).toBeTruthy()
  expect(band.byKey(checkKey('1'))).toBeUndefined()
  band.press(optionKey('mark', 2))
  band.press(selectKey('mark'))
  expect(picksLine(SPEC, bandRun(band.state())!)).toBe('edge1 round ?, mark2 star ✓')
  expect(band.texts()).toContain('rows chosen 1/2')
  band.press(tabKey('checks'))
  band.press(checkKey('1'))
  expect(bandRun(band.state())!.checks).toEqual({ '1': 'passed' })
  expect(band.byKey(optionKey('edge', 1))).toBeUndefined()
})

test('with the legend open the band never outgrows its area: the legend takes the place of the rows when both do not fit', () => {
  const roomy = harness({ rows: 40 })
  roomy.press(LEGEND_KEY)
  roomy.press(tabKey('checks'))
  expect(roomy.byKey(checkKey('2'))).toBeTruthy()
  expect(roomy.texts()).toContain(NOTES_LINE)
  expect(roomy.byKey('legend')?.props?.backgroundColor).toEqual(expect.any(String))
  const tight = harness({ rows: 6, state: roomy.state() })
  expect(tight.byKey(checkKey('1'))).toBeUndefined()
  expect(tight.texts()).toContain(NOTES_LINE)
  tight.press(LEGEND_KEY)
  expect(tight.byKey(checkKey('1'))).toBeTruthy()
})

test('⇱ pane leaves the band only its head; the pane draws the same head, tabs and rows as the band, with full check texts', () => {
  const band = harness()
  expect(textOf(band.byKey(MOVE_KEY))).toBe('p ⇱ pane')
  band.press(MOVE_KEY)
  expect(textOf(band.byKey(MOVE_KEY))).toBe('p ⇲ band')
  expect(band.byKey(tabKey('looks'))).toBeUndefined()
  const pane = harness({ site: 'pane', columns: 84, state: band.state() })
  for (const key of [tabKey('looks'), LEGEND_KEY, MOVE_KEY, SEND_KEY, optionKey('edge', 1), selectKey('edge'), variableEditKey('edge')]) expect(pane.byKey(key)).toBeTruthy()
  pane.press(tabKey('checks'))
  expect(pane.tree().find(node => node.type === 'Text' && textOf(node) === '1 the border is round')?.props?.wrap).toBe('wrap')
  const inBand = harness({ state: moveInRun(pane.state(), 1) })
  expect(inBand.tree().find(node => node.type === 'Text' && textOf(node) === '1 the border is round')?.props?.wrap).toBe('truncate-end')
})

test('two run notes and two comments on a check show numbered under their row; one note shows unnumbered', () => {
  const noted = noteInRun(noteInRun(noteInRun(noteInRun(startRun(TRIAL_STATE, SPEC, {}, null), 1, add(null, 'first')), 1, add(null, 'second')), 1, add('2', 'lands low')), 1, add('2', 'by one line'))
  const band = harness({ state: tabInRun(noteInRun(noted, 1, add('1', 'only one')), 1, 'checks') })
  for (const text of ['↳ 1. first', '↳ 2. second', '↳ 1. lands low', '↳ 2. by one line', '↳ only one']) expect(band.texts()).toContain(text)
})

test('the ring row is marked ▸ and its full text, with its comments, shows under the rows in the band', () => {
  const state = tabInRun(noteInRun(startRun(TRIAL_STATE, SPEC, {}, null), 1, add('2', 'lands low')), 1, 'checks')
  const band = harness({ state, focus: checkEditKey('2') })
  expect(band.texts()).toContain('▸')
  expect(textOf(band.byKey('detail'))).toBe('2 the marker shows · ✎ lands low')
  expect(harness({ state }).byKey('detail')).toBeUndefined()
})

test('a note with no open band is refused and the typed command goes back in the prompt', async ($, on) => {
  const filled = promptStandIn(on)
  expect(await $.command.run({ command: 'prismantis', args: 'note 2 too early', ...RUN })).toMatchObject({ text: '✗ No trial band is open: `/prismantis try last` brings the last one back; your text is back in the prompt', isTextDisplayOnly: true })
  expect(filled).toEqual(['/prismantis note 2 too early'])
})
