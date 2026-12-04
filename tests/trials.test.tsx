import { expect, test } from 'claude-code/testing'

import type { TrialSpec } from '../hooks/trials'
import { CARDS_TRIAL, cardsLook } from '../hooks/cards-trial'
import { CLOSE_KEY, SEND_KEY, TRIAL_STATE, bandRun, checkInRun, checkSummary, checkedSpec, chosenOption, closeBand, deliverInRun, noTrial, pickInRun, readHead, readPicks, readTrialArgs, sendLabel, startRun, switchPick, trialHead, trialList } from '../hooks/trials'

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

const ID = 'c26c3173-b904-46fa-80d5-697c4ad2ebe1'

const RUN = { origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } } as const

test('typed words become picks, one per variable; a wrong word or a doubled variable is refused', () => {
  expect(readPicks(SPEC, [])).toEqual({ ok: true, picks: {} })
  expect(readPicks(SPEC, ['mark3', 'edge2'])).toEqual({ ok: true, picks: { mark: 3, edge: 2 } })
  expect(readPicks(SPEC, ['edge1', 'mark2'])).toEqual({ ok: true, picks: { mark: 2 } })
  expect(readPicks(SPEC, ['mark4'])).toEqual({ ok: false, problem: 'mark4 is not a trial option: give a variable and an option number, such as edge2' })
  expect(readPicks(SPEC, ['size2'])).toEqual({ ok: false, problem: 'size2 is not a trial option: give a variable and an option number, such as edge2' })
  expect(readPicks(SPEC, ['edge1', 'edge2'])).toEqual({ ok: false, problem: 'edge is picked twice: give one option per variable' })
  expect(chosenOption(SPEC, { mark: 3 }, 'mark')).toBe(3)
  expect(chosenOption(SPEC, { mark: 3 }, 'edge')).toBe(1)
  expect(() => chosenOption(SPEC, {}, 'size')).toThrow('size is not a variable of the cards trial: it has edge, mark')
  expect(() => chosenOption(SPEC, { mark: 4 }, 'mark')).toThrow('mark4 is not an option of the cards trial: mark has options 1 to 3')
})

test('to and a session id, anywhere among the words, name where the results go; a missing, malformed or doubled one is refused', () => {
  expect(readTrialArgs(SPEC, ['mark2'])).toEqual({ ok: true, picks: { mark: 2 }, to: null })
  expect(readTrialArgs(SPEC, ['to', ID, 'mark2'])).toEqual({ ok: true, picks: { mark: 2 }, to: ID })
  expect(readTrialArgs(SPEC, ['edge2', 'to', ID.toUpperCase()])).toEqual({ ok: true, picks: { edge: 2 }, to: ID })
  expect(readTrialArgs(SPEC, ['mark2', 'to'])).toEqual({ ok: false, problem: 'to needs a session id after it: the id `echo $CLAUDE_CODE_SESSION_ID` prints in the session the results go to' })
  expect(readTrialArgs(SPEC, ['to', 'c26c3173'])).toEqual({ ok: false, problem: 'c26c3173 is not a session id: give the id `echo $CLAUDE_CODE_SESSION_ID` prints in the session the results go to' })
  expect(readTrialArgs(SPEC, ['to', ID, 'to', ID])).toEqual({ ok: false, problem: 'to is given twice: give one session to send the results to' })
  expect(readTrialArgs(SPEC, ['to', ID, 'mark9'])).toEqual({ ok: false, problem: 'mark9 is not a trial option: give a variable and an option number, such as edge2' })
})

test('the send button names the session it sends to; a send outcome stays on its run until a pick or a check changes the results', () => {
  const local = startRun(TRIAL_STATE, SPEC, {}, null)
  expect(sendLabel(bandRun(local)!)).toBe('send results')
  const away = startRun(local, SPEC, {}, ID)
  expect(sendLabel(bandRun(away)!)).toBe('send to c26c3173')
  const sent = deliverInRun(away, 2, { delivered: true })
  expect(bandRun(sent)!.delivery).toEqual({ delivered: true })
  expect(bandRun(checkInRun(sent, 2, '1'))!.delivery).toBeNull()
  expect(bandRun(pickInRun(sent, SPEC, 2, 'mark', 2))!.delivery).toBeNull()
})

test('a click switches one variable, keeps the others, and option 1 drops out as the baseline', () => {
  expect(switchPick(SPEC, { mark: 3 }, 'edge', 2)).toEqual({ mark: 3, edge: 2 })
  expect(switchPick(SPEC, { edge: 2, mark: 3 }, 'mark', 1)).toEqual({ edge: 2 })
  expect(() => switchPick(SPEC, {}, 'mark', 4)).toThrow('mark4 is not an option of the cards trial')
})

test('each run gets the next number and the band; clicks change only the band run; close takes the band away', () => {
  const one = startRun(TRIAL_STATE, SPEC, { edge: 2 }, null)
  expect(bandRun(one)).toEqual({ run: 1, feature: 'cards', picks: { edge: 2 }, checks: {}, to: null, delivery: null })
  const two = startRun(one, SPEC, {}, ID)
  expect(two.band).toBe(2)
  const clicked = pickInRun(two, SPEC, 2, 'mark', 2)
  expect(clicked.runs).toEqual([
    { run: 1, feature: 'cards', picks: { edge: 2 }, checks: {}, to: null, delivery: null },
    { run: 2, feature: 'cards', picks: { mark: 2 }, checks: {}, to: ID, delivery: null },
  ])
  const closed = closeBand(clicked)
  expect(bandRun(closed)).toBeUndefined()
  expect(startRun(closed, SPEC, {}, null).band).toBe(3)
})

test('the head line names the run and its picks, and is read back from the output text', () => {
  expect(trialHead(SPEC, 4, {})).toBe('Sample cards trial 4: baseline')
  expect(trialHead(SPEC, 4, { mark: 2 })).toBe('Sample cards trial 4: mark2')
  expect(trialHead(SPEC, 4, { mark: 2, edge: 2 })).toBe('Sample cards trial 4: edge2 mark2')
  expect(readHead([SPEC], 'Sample cards trial 4: mark2 edge2')).toEqual({ feature: SPEC, run: 4, words: ['mark2', 'edge2'] })
  expect(readHead([SPEC], 'Sample cards trial 4: baseline')).toEqual({ feature: SPEC, run: 4, words: [] })
  expect(readHead([SPEC], 'Other trial 4: baseline')).toBeUndefined()
  expect(readHead([SPEC], 'prismantis: Sample cards trial 4: mark2')).toEqual({ feature: SPEC, run: 4, words: ['mark2'] })
  expect(readHead([SPEC], 'prismantis: Other trial 4: baseline')).toBeUndefined()
})

test('a spec is refused for a variable name that is not letters only, a doubled variable or check, or a variable with no options', () => {
  expect(checkedSpec(SPEC)).toBe(SPEC)
  const [edge, mark] = SPEC.variables
  expect(() => checkedSpec({ ...SPEC, variables: [{ ...edge!, name: 'edge2' }] })).toThrow('variable edge2 is not letters only')
  expect(() => checkedSpec({ ...SPEC, variables: [edge!, { ...mark!, name: 'edge' }] })).toThrow('The cards trial has two variables named edge')
  expect(() => checkedSpec({ ...SPEC, variables: [{ ...edge!, options: [] }] })).toThrow('The cards trial\'s variable edge has no options')
  expect(() => checkedSpec({ ...SPEC, checks: [...SPEC.checks, { id: '1', text: 'again' }] })).toThrow('The cards trial has two checks with id 1')
})

test('the list names every variable and option, option 1 marked as the baseline', () => {
  const list = trialList(SPEC)
  for (const word of ['edge1', 'edge2', 'mark1', 'mark2', 'mark3']) expect(list).toContain(`\`/prismantis try cards ${word}\``)
  expect(list).toContain('`/prismantis try cards edge1` round corners (baseline)')
  expect(list).toContain('The band also lists 2 checks')
  expect(list).toContain('- 2 the marker shows')
  expect(noTrial([SPEC])).toBe('Open trials: /prismantis try cards')
  expect(noTrial([])).toBe('No trial is open right now.')
})

test('a check cycles ○ → ✓ → ✗ → ○ in its own run, and the summary names the run, its picks and every mark on one line', () => {
  const two = startRun(startRun(TRIAL_STATE, SPEC, {}, null), SPEC, { mark: 3 }, null)
  const once = checkInRun(two, 2, '1')
  expect(once.runs.map(r => r.checks)).toEqual([{}, { '1': 'passed' }])
  expect(checkSummary(SPEC, once.runs[1]!)).toBe('Sample cards trial 2: mark3, checks: 1 ✓ 2 ○')
  const twice = checkInRun(once, 2, '1')
  expect(checkSummary(SPEC, twice.runs[1]!)).toBe('Sample cards trial 2: mark3, checks: 1 ✗ 2 ○')
  expect(checkInRun(twice, 2, '1').runs[1]!.checks).toEqual({})
})

test('the cards trial offers placeStyle and stepsTitle, the manifest default first, and reads a pick back as the look', () => {
  expect(CARDS_TRIAL.variables.map(v => [v.name, v.options.map(o => o.short)])).toEqual([
    ['placeStyle', ['underline', 'chip', 'tint', 'text']],
    ['stepsTitle', ['strip', 'tint', 'rule']],
  ])
  expect(cardsLook({})).toEqual({ placeStyle: 'underline', stepsTitle: 'strip' })
  expect(cardsLook({ placeStyle: 2, stepsTitle: 3 })).toEqual({ placeStyle: 'chip', stepsTitle: 'rule' })
  expect(readPicks(CARDS_TRIAL, ['placeStyle4'])).toEqual({ ok: true, picks: { placeStyle: 4 } })
})

const BAND = {
  plugin: 'prismantis',
  surface: 'terminal',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 30, bodyColumns: 110, scroll: { offset: 0, bodyRows: 29 }, view: {} },
  viewport: { columns: 120, rows: 60 },
} as never

const output = (text: string) => ({ plugin: 'prismantis', surface: 'terminal', component: 'CommandOutput', props: { command: 'prismantis', args: 'try cards', text, isErrored: false }, viewport: { columns: 120, rows: 200 } }) as never

test('/prismantis try lists the cards trial; with it open, the band switches the look in place, marks checks and sends them to the prompt', async ($, on) => {
  const filled: string[] = []
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
  on('prompt.fill', (_$, e) => {
    filled.push(e.text)
    return { isFilled: true } as never
  })
  expect((await $.command.run({ command: 'prismantis', args: 'try', ...RUN })).text).toBe('Open trials: /prismantis try cards')
  const head = (await $.command.run({ command: 'prismantis', args: 'try cards', ...RUN })).text ?? ''
  expect(head).toBe('Card looks trial 1: baseline')
  const shown = await $.ui.mount(output(`prismantis: ${head}\n`))
  expect(await shown.find({ type: 'Text', text: /^Shell #2$/ })).toMatchObject({ props: { underline: true } })
  expect(await shown.find({ type: 'Text', text: /^Claude Command$/ })).toBeTruthy()
  const band = await $.ui.mount(BAND)
  for (const text of [/^Card looks trial 1$/, /^placeStyle$/, /^stepsTitle$/, /^checks$/, /^send results$/, /^ 6 \/prismantis try alone lists the open trials$/]) expect(await band.find({ type: 'Text', text })).toBeTruthy()
  await band.press({ key: 'trial.placeStyle.2' })
  expect(await shown.find({ type: 'Text', text: /^ Shell #2 $/ })).toBeTruthy()
  await band.press({ key: 'trial.check.1' })
  await band.press({ key: 'trial.check.3' })
  await band.press({ key: 'trial.check.3' })
  await band.press({ key: SEND_KEY })
  expect(filled).toEqual(['Card looks trial 1: placeStyle2, checks: 1 ✓ 2 ○ 3 ✗ 4 ○ 5 ○ 6 ○'])
  await band.press({ key: CLOSE_KEY })
  expect(await band.find({ type: 'Text', text: /Card looks/ })).toBeUndefined()
  await band.unmount()
  await shown.unmount()
})

test('with to, send results goes to that session as the same one line and the band says sent, or why not; nothing goes to the prompt', async ($, on) => {
  const sends: { to: string; text: string }[] = []
  const filled: string[] = []
  let answer: { isDelivered: true } | { isDelivered: false; reason: string } = { isDelivered: true }
  on('session.send', (_$, e) => {
    sends.push({ to: e.to, text: e.text })
    return answer
  })
  on('prompt.fill', (_$, e) => {
    filled.push(e.text)
    return { isFilled: true } as never
  })
  expect((await $.command.run({ command: 'prismantis', args: `try cards to ${ID} stepsTitle3`, ...RUN })).text).toBe('Card looks trial 1: stepsTitle3')
  const band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Text', text: /^send to c26c3173$/ })).toBeTruthy()
  await band.press({ key: 'trial.check.2' })
  await band.press({ key: SEND_KEY })
  expect(sends).toEqual([{ to: ID, text: 'Card looks trial 1: stepsTitle3, checks: 1 ○ 2 ✓ 3 ○ 4 ○ 5 ○ 6 ○' }])
  expect(await band.find({ type: 'Text', text: /^sent$/ })).toBeTruthy()
  await band.press({ key: 'trial.placeStyle.3' })
  expect(await band.find({ type: 'Text', text: /^sent$/ })).toBeUndefined()
  expect(await band.find({ type: 'Text', text: /^send to c26c3173$/ })).toBeTruthy()
  answer = { isDelivered: false, reason: 'the recipient is gone' }
  await band.press({ key: SEND_KEY })
  expect(await band.find({ type: 'Text', text: /^not sent: the recipient is gone$/ })).toBeTruthy()
  expect(filled).toEqual([])
  await band.unmount()
})

test('a malformed session id after to is refused with the trial list, and opens no band', async $ => {
  const text = (await $.command.run({ command: 'prismantis', args: 'try cards to me', ...RUN })).text ?? ''
  expect(text.startsWith('me is not a session id')).toBe(true)
  expect(text).toContain('With `to <session id>` among the words')
  const band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Text', text: /Card looks/ })).toBeUndefined()
  await band.unmount()
})
