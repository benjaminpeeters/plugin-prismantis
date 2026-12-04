import type { TestBody } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { BAND_KEYS, KEYS_LINE, NOTES_LINE, bandKey, legendLines, rowDetail, stepRing, tap } from '../hooks/trial-band'
import type { TrialSpec } from '../hooks/trials'
import { LEGEND_KEY, MOVE_KEY, SEND_KEY, TRIAL_STATE, afterLead, bandRun, checkKey, checkEditKey, checkSummary, keptNotes, markInRun, moveInRun, noteInRun, noteLead, noteProblem, noteReply, optionKey, pickInRun, picksLine, readNote, rowOf, rowsChosen, selectInRun, selectKey, startRun, tabKey, variableEditKey } from '../hooks/trials'
import { width } from '../hooks/render'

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

const band = (maxRows: number) =>
  ({
    plugin: 'prismantis',
    surface: 'terminal',
    component: 'AbovePrompt',
    props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows, bodyColumns: 185, scroll: { offset: 0, bodyRows: maxRows - 1 }, view: {} },
    viewport: { columns: 190, rows: 54 },
  }) as never

const PANE = { plugin: 'prismantis', surface: 'terminal', component: 'Pane', requestId: 'prismantis-trial', props: { title: 'Card looks trial 1', isFocused: false, bodyColumns: 84, placement: 'dock', scroll: { offset: 0, bodyRows: 90 }, view: {} }, viewport: { columns: 190, rows: 98 } } as never

const output = (text: string) => ({ plugin: 'prismantis', surface: 'terminal', component: 'CommandOutput', props: { command: 'prismantis', args: 'try cards', text, isErrored: false }, viewport: { columns: 120, rows: 200 } }) as never

const run = (state = startRun(TRIAL_STATE, SPEC, {}, null)) => bandRun(state)!

const add = (target: string | null, text: string) => ({ kind: 'add' as const, target, text })

const promptStandIn = (on: Parameters<TestBody>[1], draft = '') => {
  const filled: string[] = []
  on('prompt.read', () => ({ value: { text: draft, cursor: 0 } }) as never)
  on('prompt.fill', (_$, e) => {
    filled.push(e.text)
    return { isFilled: true } as never
  })
  return filled
}

const paneStandIn = (on: Parameters<TestBody>[1]) => {
  const log: string[] = []
  on('ui.open', (_, e) => {
    log.push(`open ${e.id}`)
    return { value: { isPlaced: true as const } }
  })
  on('ui.close', (_, e) => {
    log.push(`close ${e.id}`)
    return { value: undefined }
  })
  return log
}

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

test('a ring move the band denies leaves the ring where it was: no ▸ and no row detail for a row the ring never reached', async ($, on) => {
  promptStandIn(on)
  let deny = false
  on('ui.focus', { plugin: '*' }, () => (deny ? { deny: 'not drawn' } : {}))
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  const line = await $.ui.mount(band(30))
  await line.press({ key: tabKey('checks') })
  const focus = (element: string) => $.ui.focus({ component: 'AbovePrompt', requestId: 'band', plugin: 'prismantis', element, origin: { kind: 'plugin' } } as never)
  await focus(checkKey('1'))
  expect(await line.find({ type: 'Text', text: /^▸$/ })).toBeTruthy()
  deny = true
  await focus(checkKey('6'))
  const detail = await line.find({ key: 'detail' })
  expect(detail?.text.startsWith('1 cards sit')).toBe(true)
  await line.unmount()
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

test('every one-glyph button is three cells wide: the glyph with a clickable cell on each side', async ($, on) => {
  promptStandIn(on)
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  const ui = await $.ui.mount(band(40))
  const face = async (key: string) => (await ui.find({ key }))?.text ?? ''
  for (const key of [selectKey('placeStyle'), variableEditKey('stepsTitle')]) expect(width(await face(key))).toBe(3)
  await ui.press({ key: tabKey('checks') })
  for (const key of [checkKey('1'), checkEditKey('6')]) expect(width(await face(key))).toBe(3)
  expect(tap('✓')).toBe(' ✓ ')
  await ui.unmount()
})

test('with the legend open the band never outgrows its area: the legend takes the place of the rows when both do not fit', async ($, on) => {
  promptStandIn(on)
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  const roomy = await $.ui.mount(band(40))
  await roomy.press({ key: LEGEND_KEY })
  await roomy.press({ key: tabKey('checks') })
  expect(await roomy.find({ key: checkKey('6') })).toBeTruthy()
  expect(await roomy.find({ type: 'Text', text: NOTES_LINE })).toBeTruthy()
  await roomy.unmount()
  const tight = await $.ui.mount(band(10))
  expect(await tight.find({ key: checkKey('1') })).toBeUndefined()
  expect(await tight.find({ type: 'Text', text: NOTES_LINE })).toBeTruthy()
  expect(await tight.find({ key: 'legend' })).toMatchObject({ props: { backgroundColor: expect.any(String) } })
  await tight.press({ key: LEGEND_KEY })
  expect(await tight.find({ key: checkKey('1') })).toBeTruthy()
  await tight.unmount()
})

test('⇱ pane moves the trial into a pane drawn like the band, the band keeps its head; ⇲ band moves it back and closes the pane; a reload opens the pane again', async ($, on) => {
  promptStandIn(on)
  mock.env(on, {})
  on('session.start', () => ({ cwd: '/tmp' }))
  const panes = paneStandIn(on)
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  const line = await $.ui.mount(band(30))
  expect(await line.find({ type: 'Text', text: /^⇱ pane$/ })).toBeTruthy()
  await line.press({ key: MOVE_KEY })
  expect(panes).toEqual(['open prismantis-trial'])
  expect(await line.find({ key: tabKey('looks') })).toBeUndefined()
  expect(await line.find({ type: 'Text', text: /^⇲ band$/ })).toBeTruthy()
  const pane = await $.ui.mount(PANE)
  for (const key of [tabKey('looks'), LEGEND_KEY, MOVE_KEY, SEND_KEY, optionKey('placeStyle', 1), selectKey('placeStyle'), variableEditKey('placeStyle')]) expect(await pane.find({ key })).toBeTruthy()
  expect(await pane.find({ type: 'Text', text: /^── $/ })).toBeTruthy()
  await pane.press({ key: tabKey('checks') })
  expect(await pane.find({ key: checkKey('1') })).toBeTruthy()
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  expect(panes).toEqual(['open prismantis-trial', 'open prismantis-trial'])
  await pane.press({ key: MOVE_KEY })
  expect(panes.at(-1)).toBe('close prismantis-trial')
  expect(await line.find({ key: checkKey('1') })).toBeTruthy()
  expect(await pane.find({ type: 'Text', text: /sits in the band/ })).toBeTruthy()
  await pane.unmount()
  await line.unmount()
})

test('two run notes and two comments on a check both show, numbered, and both come in the sent line; -1 removes one', async ($, on) => {
  const filled = promptStandIn(on)
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  const line = await $.ui.mount(band(30))
  await line.press({ key: tabKey('checks') })
  expect(await $.command.run({ command: 'prismantis', args: 'note first general one', ...RUN })).toMatchObject({ text: 'Note 1 kept on trial run 1.', isTextDisplayOnly: true })
  expect(await $.command.run({ command: 'prismantis', args: 'note second general one', ...RUN })).toMatchObject({ text: 'Note 2 kept on trial run 1.' })
  await $.command.run({ command: 'prismantis', args: 'note 3 lands low', ...RUN })
  expect(await $.command.run({ command: 'prismantis', args: 'note 3 by one line', ...RUN })).toMatchObject({ text: 'Comment 2 kept on check 3 (trial run 1).' })
  for (const text of [/^↳ 1\. first general one$/, /^↳ 2\. second general one$/, /^↳ 1\. lands low$/, /^↳ 2\. by one line$/]) expect(await line.find({ type: 'Text', text })).toBeTruthy()
  await line.press({ key: SEND_KEY })
  expect(filled.at(-1)).toBe('Card looks trial 1: baseline, picks: placeStyle1 underline ?, stepsTitle1 strip ?, checks: 1 ○ 2 ○ 3 ○ 4 ○ 5 ○ 6 ○ 7 ○ 8 ○, comments: 3 "lands low" "by one line", note: "first general one" "second general one"')
  expect(await $.command.run({ command: 'prismantis', args: 'note 3 -1', ...RUN })).toMatchObject({ text: 'Comment 1 removed from check 3 (trial run 1); 1 left.' })
  expect(await line.find({ type: 'Text', text: /^↳ by one line$/ })).toBeTruthy()
  expect(await $.command.run({ command: 'prismantis', args: 'note 3 -4', ...RUN })).toMatchObject({ text: '✗ 3 has no note 4: its notes are 1 to 1; your text is back in the prompt' })
  await line.unmount()
})

test('✎ puts /prismantis note <row> at the head of the prompt, keeping the draft', async ($, on) => {
  const filled = promptStandIn(on, 'half a thought')
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  const line = await $.ui.mount(band(30))
  await line.press({ key: variableEditKey('placeStyle') })
  await line.press({ key: tabKey('checks') })
  await line.press({ key: checkEditKey('3') })
  expect(filled).toEqual(['/prismantis note placeStyle half a thought', '/prismantis note 3 half a thought'])
  await line.unmount()
})

test('a note with no open band, or on a check the trial lacks, is refused and the typed command goes back in the prompt', async ($, on) => {
  const filled = promptStandIn(on)
  expect(await $.command.run({ command: 'prismantis', args: 'note 2 too early', ...RUN })).toMatchObject({ text: '✗ No trial band is open: `/prismantis try last` brings the last one back; your text is back in the prompt', isTextDisplayOnly: true })
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  expect(await $.command.run({ command: 'prismantis', args: 'note 9 off by one', ...RUN })).toMatchObject({ text: '✗ the Card looks trial has no check 9: its checks are 1, 2, 3, 4, 5, 6, 7, 8; your text is back in the prompt' })
  expect(filled).toEqual(['/prismantis note 2 too early', '/prismantis note 9 off by one'])
})

test('a session start, as a reload or an option change brings, keeps the open band and its marks', async ($, on) => {
  const filled = promptStandIn(on)
  mock.env(on, {})
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })
  const line = await $.ui.mount(band(30))
  await line.press({ key: tabKey('checks') })
  await line.press({ key: checkKey('2') })
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  expect(await line.find({ type: 'Text', text: /^Card looks trial 1$/ })).toBeTruthy()
  await line.press({ key: SEND_KEY })
  expect(filled).toEqual(['Card looks trial 1: baseline, picks: placeStyle1 underline ?, stepsTitle1 strip ?, checks: 1 ○ 2 ✓ 3 ○ 4 ○ 5 ○ 6 ○ 7 ○ 8 ○'])
  await line.unmount()
})

test('the band ends with /prismantis try close or when another trial starts; /prismantis try last brings it back', async $ => {
  expect((await $.command.run({ command: 'prismantis', args: 'try last', ...RUN })).text).toBe('No trial run to bring back yet.\nOpen trials: /prismantis try cards')
  await $.command.run({ command: 'prismantis', args: 'try cards stepsTitle2', ...RUN })
  const line = await $.ui.mount(band(30))
  expect((await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })).text).toBe('Card looks trial 2: baseline')
  expect(await line.find({ type: 'Text', text: /^Card looks trial 2$/ })).toBeTruthy()
  expect((await $.command.run({ command: 'prismantis', args: 'try close', ...RUN })).text).toBe('Trial band of run 2 ended: `/prismantis try last` brings it back.')
  expect(await line.find({ type: 'Text', text: /trial 2/ })).toBeUndefined()
  expect((await $.command.run({ command: 'prismantis', args: 'try last', ...RUN })).text).toBe('Card looks trial 2: baseline')
  expect(await line.find({ type: 'Text', text: /^Card looks trial 2$/ })).toBeTruthy()
  await line.unmount()
})

test('pressing the current option keeps its row chosen; two pick changes made at once both reach the transcript', async ($, on) => {
  promptStandIn(on)
  const head = (await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })).text ?? ''
  const shown = await $.ui.mount(output(`prismantis: ${head}\n`))
  const line = await $.ui.mount(band(30))
  await line.press({ key: selectKey('placeStyle') })
  await line.press({ key: optionKey('placeStyle', 1) })
  expect(await line.find({ type: 'Text', text: /^rows chosen 1\/2$/ })).toBeTruthy()
  await Promise.all([line.press({ key: optionKey('placeStyle', 3) }), line.press({ key: optionKey('stepsTitle', 2) })])
  for (const text of [/^placeStyle3 $/, /^stepsTitle2 $/]) expect(await shown.find({ type: 'Text', text })).toBeTruthy()
  expect(await line.find({ type: 'Text', text: /^rows chosen 0\/2$/ })).toBeTruthy()
  await line.unmount()
  await shown.unmount()
})

test('a pick change redraws the trial in the transcript; a mark, a choice or the legend leaves its drawing unchanged', async ($, on) => {
  promptStandIn(on)
  const head = (await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })).text ?? ''
  const shown = await $.ui.mount(output(`prismantis: ${head}\n`))
  const line = await $.ui.mount(band(30))
  await line.press({ key: optionKey('stepsTitle', 3) })
  expect(await shown.find({ type: 'Text', text: /^stepsTitle3 $/ })).toBeTruthy()
  const before = JSON.stringify(await shown.drawn())
  await line.press({ key: selectKey('stepsTitle') })
  await line.press({ key: LEGEND_KEY })
  await line.press({ key: tabKey('checks') })
  await line.press({ key: checkKey('1') })
  expect(JSON.stringify(await shown.drawn())).toBe(before)
  await line.unmount()
  await shown.unmount()
})
