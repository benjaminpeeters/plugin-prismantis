import type { ElementTable, RenderElement } from 'claude-code'

import type { TrialDelivery, TrialMark, TrialRun, TrialRunView, TrialState, TrialTab } from '../types'
import { questionsIn, trackedParagraph } from './open-items'
import { doubled, withEntry } from './places'
import type { Style } from './theme'

export type TrialOption = { short: string; say: string }

export type TrialVariable<V extends string = string> = { name: V; what: string; options: readonly TrialOption[] }

export type TrialCheck = { id: string; text: string }

export type TrialSpec<V extends string = string> = { name: string; title: string; variables: readonly TrialVariable<V>[]; checks: readonly TrialCheck[] }

export type Picks = Readonly<Record<string, number>>

export type TrialView = { el: ElementTable; style: Style; picks: Picks; columns: number }

export type TrialFeature = TrialSpec & { draw: (view: TrialView) => Promise<RenderElement[]> }

export const TRIAL_STATE: TrialState = { runs: [], band: null }

export const TRIAL_SHAPE = 'trialState-8'

export const LAST = 'last'

export const CLOSE = 'close'

const RUNS_KEPT = 20

const TOKEN = /^([a-zA-Z]+)(\d+)$/

const BASELINE = 1

export type MarkSpec = { mark: TrialMark; glyph: string; word: string; say: string }

export const MARKS: readonly MarkSpec[] = [
  { mark: 'passed', glyph: '✓', word: 'works', say: 'works as the check says' },
  { mark: 'failed', glyph: '✗', word: 'fails', say: 'does not work' },
  { mark: 'likely', glyph: '~', word: 'likely', say: 'likely works, not sure' },
  { mark: 'partly', glyph: '◐', word: 'partly', say: 'works in part' },
  { mark: 'unclear', glyph: '?', word: 'unclear', say: 'the point of the check is unclear' },
  { mark: 'unassessed', glyph: '–', word: 'cannot tell', say: 'could not assess it properly' },
]

export const UNMARKED = '○'

const markOf = (mark: TrialMark): MarkSpec => {
  const found = MARKS.find(m => m.mark === mark)
  if (!found) throw new Error(`${mark} is not a trial mark: marks are ${MARKS.map(m => m.mark).join(', ')}`)
  return found
}

export const markGlyph = (mark: TrialMark | undefined): string => (mark === undefined ? UNMARKED : markOf(mark).glyph)

const markLegend = (): string => MARKS.map(m => `${m.glyph} ${m.say}`).join(', ')

export const variableOf = <V extends string>(feature: TrialSpec<V>, variable: string): TrialVariable<V> => {
  const found = feature.variables.find(v => v.name === variable)
  if (!found) throw new Error(`${variable} is not a variable of the ${feature.name} trial: it has ${feature.variables.map(v => v.name).join(', ')}`)
  return found
}

export const chosenOption = <V extends string>(feature: TrialSpec<V>, picks: Picks, variable: V): number => {
  const n = picks[variable] ?? BASELINE
  const options = variableOf(feature, variable).options.length
  if (!Number.isInteger(n) || n < 1 || n > options) throw new Error(`${variable}${n} is not an option of the ${feature.name} trial: ${variable} has options 1 to ${options}`)
  return n
}

export const chosen =
  <V extends string>(feature: TrialSpec<V>, picks: Picks) =>
  (variable: V): number =>
    chosenOption(feature, picks, variable)

export const pickWords = (feature: TrialSpec, picks: Picks): string[] =>
  feature.variables.flatMap(v => (picks[v.name] === undefined ? [] : [`${v.name}${chosenOption(feature, picks, v.name)}`]))

export type TrialWords = { ok: true; picks: Picks } | { ok: false; problem: string }

export const readPicks = (feature: TrialSpec, words: readonly string[]): TrialWords => {
  const picks: Record<string, number> = {}
  for (const word of words) {
    const match = TOKEN.exec(word)
    const variable = match ? feature.variables.find(v => v.name === match[1]) : undefined
    const n = Number(match?.[2])
    if (!variable || !variable.options[n - 1]) {
      return { ok: false, problem: `${word} is not a trial option: give a variable and an option number, such as ${feature.variables[0]?.name}2` }
    }
    if (Object.hasOwn(picks, variable.name)) return { ok: false, problem: `${variable.name} is picked twice: give one option per variable` }
    picks[variable.name] = n
  }
  return { ok: true, picks: Object.fromEntries(Object.entries(picks).filter(([, n]) => n !== BASELINE)) }
}

const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const TO = 'to'

export type TrialArgs = { ok: true; picks: Picks; to: string | null } | { ok: false; problem: string }

export const readTrialArgs = (feature: TrialSpec, words: readonly string[]): TrialArgs => {
  const at = words.indexOf(TO)
  if (at === -1) {
    const read = readPicks(feature, words)
    return read.ok ? { ...read, to: null } : read
  }
  if (words.indexOf(TO, at + 1) !== -1) return { ok: false, problem: `${TO} is given twice: give one session to send the results to` }
  const id = words[at + 1]
  if (id === undefined) return { ok: false, problem: `${TO} needs a session id after it: the id \`echo $CLAUDE_CODE_SESSION_ID\` prints in the session the results go to` }
  if (!SESSION_ID.test(id)) return { ok: false, problem: `${id} is not a session id: give the id \`echo $CLAUDE_CODE_SESSION_ID\` prints in the session the results go to` }
  const read = readPicks(feature, [...words.slice(0, at), ...words.slice(at + 2)])
  return read.ok ? { ...read, to: id.toLowerCase() } : read
}

export const switchPick = (feature: TrialSpec, picks: Picks, variable: string, n: number): Picks => {
  chosenOption(feature, { [variable]: n }, variable)
  return withEntry(picks, variable, n === BASELINE ? undefined : n)
}

export const startRun = (state: TrialState, feature: TrialSpec, picks: Picks, to: string | null): TrialState => {
  const run = Math.max(0, ...state.runs.map(r => r.run)) + 1
  const fresh: TrialRun = { run, feature: feature.name, picks: { ...picks }, checks: {}, comments: {}, note: [], chosen: [], view: { legend: false, tab: feature.variables.length ? 'looks' : 'checks', inPane: false }, to, delivery: null }
  return { runs: [...state.runs, fresh].slice(-RUNS_KEPT), band: run }
}

const keptRun = (state: TrialState, run: number): TrialRun => {
  const found = state.runs.find(r => r.run === run)
  if (!found) throw new Error(`Trial run ${run} is no longer kept: only the last ${RUNS_KEPT} runs are`)
  return found
}

const inRun = (state: TrialState, run: number, change: (r: TrialRun) => TrialRun): TrialState => {
  const kept = keptRun(state, run)
  return { ...state, runs: state.runs.map(r => (r === kept ? change(r) : r)) }
}

const editRun = (state: TrialState, run: number, change: (r: TrialRun) => TrialRun): TrialState => inRun(state, run, r => ({ ...change(r), delivery: null }))

const viewRun = (state: TrialState, run: number, change: (view: TrialRunView) => TrialRunView): TrialState => inRun(state, run, r => ({ ...r, view: change(r.view) }))

const keepsChoice = (feature: TrialSpec, r: TrialRun, variable: string, n: number): boolean => chosenOption(feature, r.picks, variable) === n

export const pickInRun = (state: TrialState, feature: TrialSpec, run: number, variable: string, n: number): TrialState =>
  editRun(state, run, r => ({ ...r, picks: switchPick(feature, r.picks, variable, n), chosen: keepsChoice(feature, r, variable, n) ? r.chosen : r.chosen.filter(name => name !== variable) }))

export const selectInRun = (state: TrialState, feature: TrialSpec, run: number, variable: string): TrialState => {
  const name = variableOf(feature, variable).name
  return editRun(state, run, r => ({ ...r, chosen: r.chosen.includes(name) ? r.chosen.filter(n => n !== name) : [...r.chosen, name] }))
}

export const isChosen = (run: TrialRun, variable: string): boolean => run.chosen.includes(variable)

export const rowsChosen = (feature: TrialSpec, run: TrialRun): string => `rows chosen ${feature.variables.filter(v => isChosen(run, v.name)).length}/${feature.variables.length}`

const CHOSEN = '✓'

const OPEN = '?'

export const picksLine = (feature: TrialSpec, run: TrialRun): string =>
  feature.variables
    .map(v => {
      const n = chosenOption(feature, run.picks, v.name)
      return `${v.name}${n} ${v.options[n - 1]!.short} ${isChosen(run, v.name) ? CHOSEN : OPEN}`
    })
    .join(', ')

const nextMark = (mark: TrialMark | undefined): TrialMark | undefined => MARKS[mark === undefined ? 0 : MARKS.indexOf(markOf(mark)) + 1]?.mark

export const checkInRun = (state: TrialState, run: number, id: string): TrialState =>
  editRun(state, run, r => ({ ...r, checks: withEntry(r.checks, id, nextMark(r.checks[id])) }))

export const markInRun = (state: TrialState, run: number, id: string, mark: TrialMark): TrialState =>
  editRun(state, run, r => ({ ...r, checks: withEntry(r.checks, id, r.checks[id] === mark ? undefined : markOf(mark).mark) }))

export type NoteChange = { kind: 'add'; target: string | null; text: string } | { kind: 'remove'; target: string | null; n: number }

export const notesOf = (r: TrialRun, target: string | null): readonly string[] => (target === null ? r.note : (r.comments[target] ?? []))

const withNotes = (r: TrialRun, target: string | null, notes: string[]): TrialRun => {
  if (target === null) return { ...r, note: notes }
  return { ...r, comments: withEntry(r.comments, target, notes.length ? notes : undefined) }
}

export const noteInRun = (state: TrialState, run: number, change: NoteChange): TrialState =>
  editRun(state, run, r => {
    const notes = notesOf(r, change.target)
    if (change.kind === 'add') return withNotes(r, change.target, [...notes, change.text])
    const problem = noteProblem(r, change)
    if (problem !== undefined) throw new Error(problem)
    return withNotes(r, change.target, notes.filter((_, i) => i !== change.n - 1))
  })

export const moveInRun = (state: TrialState, run: number): TrialState => viewRun(state, run, view => ({ ...view, inPane: !view.inPane }))

export const legendInRun = (state: TrialState, run: number): TrialState => viewRun(state, run, view => ({ ...view, legend: !view.legend }))

export const tabInRun = (state: TrialState, run: number, tab: TrialTab): TrialState => viewRun(state, run, view => ({ ...view, tab }))

export const deliverInRun = (state: TrialState, run: number, delivery: TrialDelivery): TrialState => inRun(state, run, r => ({ ...r, delivery }))

export const lastRun = (state: TrialState): TrialRun | undefined => state.runs.at(-1)

export const reopenRun = (state: TrialState, run: number): TrialState => {
  keptRun(state, run)
  return { ...state, band: run }
}

export const sendLabel = (run: TrialRun): string => (run.to === null ? 'send results' : `send to ${run.to.slice(0, 8)}`)

const quoted = (notes: readonly string[]): string => notes.map(n => JSON.stringify(n)).join(' ')

export const noteTargets = (feature: TrialSpec): string[] => [...feature.variables.map(v => v.name), ...feature.checks.map(c => c.id)]

const askedIn = (notes: readonly string[]): string[] => [...new Set(notes.flatMap(questionsIn))]

export const checkSummary = (feature: TrialSpec, run: TrialRun): string => {
  const commented = noteTargets(feature).filter(t => run.comments[t] !== undefined)
  const line = [
    `${trialHead(feature, run.run, run.picks)}, picks: ${picksLine(feature, run)}, checks: ${feature.checks.map(c => `${c.id} ${markGlyph(run.checks[c.id])}`).join(' ')}`,
    ...(commented.length ? [`comments: ${commented.map(t => `${t} ${quoted(run.comments[t]!)}`).join(' ')}`] : []),
    ...(run.note.length ? [`note: ${quoted(run.note)}`] : []),
  ].join(', ')
  return [line, ...askedIn([...commented.flatMap(t => run.comments[t]!), ...run.note]).map(trackedParagraph)].join('\n\n')
}

const ROW_KEYS = { opt: 'variable', vedit: 'variable', choose: 'variable', check: 'check', cedit: 'check' } as const

type RowKind = keyof typeof ROW_KEYS

const rowKey = (kind: RowKind, ...parts: readonly (string | number)[]): string => `trial.${kind}.${parts.join('.')}`

export const optionKey = (variable: string, n: number): string => rowKey('opt', variable, n)

export const checkKey = (id: string): string => rowKey('check', id)

export const checkEditKey = (id: string): string => rowKey('cedit', id)

export const variableEditKey = (variable: string): string => rowKey('vedit', variable)

export const selectKey = (variable: string): string => rowKey('choose', variable)

export type BandRow = { variable: string } | { check: string }

const ROW_KEY = new RegExp(`^trial\\.(${Object.keys(ROW_KEYS).join('|')})\\.([^.]+)`)

export const rowOf = (key: string): BandRow | null => {
  const match = ROW_KEY.exec(key)
  if (!match) return null
  return ROW_KEYS[match[1] as RowKind] === 'variable' ? { variable: match[2]! } : { check: match[2]! }
}

export const LEGEND_KEY = 'trial.legend'

export const tabKey = (tab: TrialTab): string => `trial.tab.${tab}`

export const MOVE_KEY = 'trial.move'

export const SEND_KEY = 'trial.send'

export const closeBand = (state: TrialState): TrialState => ({ ...state, band: null })

export const bandRun = (state: TrialState): TrialRun | undefined => (state.band === null ? undefined : state.runs.find(r => r.run === state.band))

const HEAD = /^(?:prismantis: )?(.+) trial (\d+): (.*)$/

const VARIABLE_NAME = /^[a-zA-Z]+$/

const CHECK_ID = /^[a-zA-Z0-9_-]+$/

export type Decision = { feature: string; variable: string; pick: string; decided: `${number}-${number}-${number}` }

const DATE = /^\d{4}-\d{2}-\d{2}$/

export const checkedDecisions = (decisions: readonly Decision[]): readonly Decision[] => {
  const bad = decisions.find(d => !VARIABLE_NAME.test(d.variable))
  if (bad) throw new Error(`The decision on ${bad.feature} ${bad.variable} names a variable that is not letters only`)
  const undated = decisions.find(d => !DATE.test(d.decided))
  if (undated) throw new Error(`The decision on ${undated.feature} ${undated.variable} is dated ${undated.decided}, not YYYY-MM-DD`)
  const twice = doubled(decisions.map(d => `${d.feature} ${d.variable}`))
  if (twice !== undefined) throw new Error(`The decision on ${twice} is listed twice`)
  return decisions
}

export const DECIDED: readonly Decision[] = checkedDecisions([
  { feature: 'cards', variable: 'placeStyle', pick: 'underline', decided: '2026-12-04' },
  { feature: 'cards', variable: 'stepsTitle', pick: 'strip', decided: '2026-12-04' },
  { feature: 'band', variable: 'place', pick: 'compact', decided: '2026-12-04' },
  { feature: 'band', variable: 'display', pick: 'section', decided: '2026-12-04' },
  { feature: 'band', variable: 'background', pick: 'tint', decided: '2026-12-04' },
  { feature: 'band', variable: 'separation', pick: 'none', decided: '2026-12-04' },
  { feature: 'band', variable: 'buttons', pick: 'chips', decided: '2026-12-04' },
  { feature: 'band', variable: 'labels', pick: 'plain', decided: '2026-12-04' },
  { feature: 'band', variable: 'layout', pick: 'columns', decided: '2026-12-04' },
  { feature: 'band', variable: 'marks', pick: 'cell', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesPlatformMark', pick: 'tint', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesTerms', pick: 'bold, each term its own color', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesAdded', pick: 'green', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesTagStyle', pick: 'sub', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesSmallTags', pick: 'own', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesKind', pick: 'glyph-column', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesAsk', pick: 'edge', decided: '2026-12-04' },
  { feature: 'notes', variable: 'notesWidth', pick: 'text', decided: '2026-12-04' },
  { feature: 'steps', variable: 'stepsProblem', pick: 'corner', decided: '2026-12-04' },
  { feature: 'steps', variable: 'stepsMarkerWidth', pick: 'two', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunPaneClose', pick: 'stay', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunNumbers', pick: 'dotted', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunMore', pick: 'tail', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunClick', pick: 'all', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunStatus', pick: 'tint', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunMoves', pick: 'status', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunMoveGlyphs', pick: 'tees', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunMoveWords', pick: 'plain', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunLook', pick: 'fill', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunFrameShape', pick: 'single', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunFrameColor', pick: 'dim', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunFill', pick: 'coal', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunLine', pick: 'brief', decided: '2026-12-04' },
  { feature: 'runs', variable: 'handoffRunPlaceMark', pick: 'purple', decided: '2026-12-04' },
  { feature: 'reminder', variable: 'reminderPrompt', pick: 'mark + topic', decided: '2026-12-23' },
  { feature: 'reminder', variable: 'reminderMark', pick: '◈', decided: '2026-12-23' },
  { feature: 'reminder', variable: 'handoffReminder', pick: 'inline', decided: '2026-12-25' },
  { feature: 'reminder', variable: 'handoffReminderFold', pick: 'disclosure', decided: '2026-12-25' },
  { feature: 'answers', variable: 'row', pick: 'lead', decided: '2026-12-04' },
  { feature: 'answers', variable: 'stack', pick: 'separate', decided: '2026-12-04' },
  { feature: 'answers', variable: 'jump', pick: 'arrow', decided: '2026-12-04' },
  { feature: 'answers', variable: 'kindColumn', pick: 'none', decided: '2026-12-04' },
  { feature: 'answers', variable: 'summary', pick: 'both', decided: '2026-12-04' },
  { feature: 'answers', variable: 'kindColors', pick: 'bright', decided: '2026-12-04' },
  { feature: 'answers', variable: 'timeLook', pick: 'brackets', decided: '2026-12-04' },
  { feature: 'answers', variable: 'rowJump', pick: 'tint', decided: '2026-12-04' },
  { feature: 'answers', variable: 'hoverInk', pick: 'swap', decided: '2026-12-04' },
  { feature: 'answers', variable: 'foldRow', pick: 'chip', decided: '2026-12-04' },
  { feature: 'openband', variable: 'chipPlace', pick: 'bottom', decided: '2026-12-05' },
  { feature: 'openband', variable: 'timeShow', pick: 'right', decided: '2026-12-05' },
  { feature: 'closeall', variable: 'closePlace', pick: 'corner', decided: '2026-12-07' },
  { feature: 'closeall', variable: 'closeLabel', pick: 'chip words', decided: '2026-12-07' },
  { feature: 'answermark', variable: 'answerGutter', pick: 'replace', decided: '2026-12-07' },
  { feature: 'answermark', variable: 'answerPrompt', pick: 'summary', decided: '2026-12-07' },
  { feature: 'answermark', variable: 'answerAbove', pick: 'rule', decided: '2026-12-07' },
  { feature: 'timealign', variable: 'timeAlign', pick: 'drop last', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'kindMap', pick: 'cards', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'question', pick: 'emph', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'testInk', pick: 'h2', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'itemRows', pick: 'stack', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'setRows', pick: 'only', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'claudeInk', pick: 'claude', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'shellInk', pick: 'h1', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'askedMark', pick: '! red', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'askedTap', pick: 'remind+reask', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'runClose', pick: 'cross', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'frameInk', pick: 'full', decided: '2026-12-08' },
  { feature: 'kindink', variable: 'stepFrame', pick: 'step', decided: '2026-12-08' },
  { feature: 'stepcards', variable: 'checkCard', pick: 'today', decided: '2026-12-08' },
  { feature: 'stepcards', variable: 'openCard', pick: 'bold', decided: '2026-12-08' },
  { feature: 'stepcards', variable: 'checkInk', pick: 'added', decided: '2026-12-08' },
  { feature: 'stepcards', variable: 'doInk', pick: 'now', decided: '2026-12-08' },
  { feature: 'stepcards', variable: 'openLine', pick: 'flat', decided: '2026-12-08' },
  { feature: 'stepcards', variable: 'markAlign', pick: 'now', decided: '2026-12-08' },
  { feature: 'stepcards', variable: 'openInk', pick: 'flag', decided: '2026-12-08' },
  { feature: 'pins', variable: 'pinIcon', pick: 'pin', decided: '2026-12-08' },
  { feature: 'pins', variable: 'pinText', pick: 'line', decided: '2026-12-08' },
  { feature: 'pins', variable: 'pinMark', pick: 'pin', decided: '2026-12-08' },
  { feature: 'pins', variable: 'pinInk', pick: 'heading4', decided: '2026-12-08' },
  { feature: 'pins', variable: 'pinPlace', pick: 'time', decided: '2026-12-08' },
  { feature: 'notesask', variable: 'askPlace', pick: 'edge', decided: '2026-12-08' },
  { feature: 'notesask', variable: 'askLines', pick: 'both', decided: '2026-12-08' },
  { feature: 'notesask', variable: 'askLabel', pick: 'glyph', decided: '2026-12-08' },
  { feature: 'notesask', variable: 'askGlyph', pick: 'magnifier', decided: '2026-12-08' },
  { feature: 'notesask', variable: 'askWording', pick: 'both', decided: '2026-12-08' },
  { feature: 'notesask', variable: 'askFrame', pick: 'chip', decided: '2026-12-09' },
  { feature: 'notesask', variable: 'askAction', pick: 'submit', decided: '2026-12-09' },
  { feature: 'notesask', variable: 'askColor', pick: 'link', decided: '2026-12-09' },
  { feature: 'cmdpin', variable: 'cardPin', pick: 'button', decided: '2026-12-09' },
  { feature: 'cmdpin', variable: 'bandPin', pick: 'tail', decided: '2026-12-09' },
  { feature: 'failmark', variable: 'failMark', pick: 'cross', decided: '2026-12-15' },
  { feature: 'ownrun', variable: 'ownRun', pick: 'fill', decided: '2026-12-21' },
  { feature: 'noise', variable: 'refusedBlock', pick: 'count', decided: '2026-12-23' },
  { feature: 'handoffs', variable: 'handoffMerge', pick: 'all', decided: '2026-12-23' },
])

const refuseDecided = (feature: TrialSpec): void => {
  const decided = DECIDED.find(d => d.feature === feature.name && feature.variables.some(v => v.name === d.variable))
  if (decided) throw new Error(`The ${decided.feature} trial offers ${decided.variable}, decided on ${decided.decided} (${decided.pick}): a decided row never comes back in a trial`)
}

export const checkedSpec = <T extends TrialSpec>(feature: T): T => {
  if (feature.name === LAST || feature.name === CLOSE) throw new Error(`A trial cannot be named ${feature.name}: \`/prismantis try ${LAST}\` and \`/prismantis try ${CLOSE}\` are taken`)
  refuseDecided(feature)
  const bad = feature.variables.find(v => !VARIABLE_NAME.test(v.name))
  if (bad) throw new Error(`The ${feature.name} trial's variable ${bad.name} is not letters only, so \`${bad.name}2\` could not be read back`)
  if (!feature.variables.length && !feature.checks.length) throw new Error(`The ${feature.name} trial has no variables and no checks`)
  const twice = doubled(feature.variables.map(v => v.name))
  if (twice !== undefined) throw new Error(`The ${feature.name} trial has two variables named ${twice}`)
  const empty = feature.variables.find(v => !v.options.length)
  if (empty) throw new Error(`The ${feature.name} trial's variable ${empty.name} has no options`)
  const odd = feature.checks.find(c => !CHECK_ID.test(c.id))
  if (odd) throw new Error(`The ${feature.name} trial's check id ${odd.id} is not letters, digits, - or _ only, so the band could not key it`)
  const clash = feature.checks.find(c => feature.variables.some(v => v.name === c.id))
  if (clash) throw new Error(`The ${feature.name} trial's check id ${clash.id} is also a variable name, so \`/prismantis note ${clash.id}\` could mean either`)
  const check = doubled(feature.checks.map(c => c.id))
  if (check !== undefined) throw new Error(`The ${feature.name} trial has two checks with id ${check}`)
  return feature
}

export const checkedTrials = <T extends TrialSpec>(features: readonly T[]): readonly T[] => {
  const twice = doubled(features.map(f => f.name))
  if (twice !== undefined) throw new Error(`Two trials are named ${twice}`)
  return features.map(checkedSpec)
}

export const trialHead = (feature: TrialSpec, run: number, picks: Picks): string => {
  const words = pickWords(feature, picks)
  return `${feature.title} trial ${run}: ${words.length ? words.join(' ') : 'baseline'}`
}

export type TrialShown<T extends TrialSpec> = { feature: T; run: number; words: string[] }

export const readHead = <T extends TrialSpec>(features: readonly T[], text: string): TrialShown<T> | undefined => {
  const match = HEAD.exec(text.trim())
  const feature = match ? features.find(f => f.title === match[1]) : undefined
  if (!match || !feature) return undefined
  return { feature, run: Number(match[2]), words: match[3]!.split(/\s+/).filter(word => word && word !== 'baseline') }
}

export const trialCommand = (feature: TrialSpec): string => `/prismantis try ${feature.name}`

const lastLine = (run: TrialRun): string => `\`/prismantis try ${LAST}\` brings back the band of trial run ${run.run} (${run.feature}).`

export const noTrial = (features: readonly TrialSpec[], last: TrialRun | undefined): string =>
  [features.length ? `Open trials: ${features.map(trialCommand).join(', ')}.` : 'No trial is open right now.', ...(last ? [lastLine(last)] : [])].join('\n\n')

export const closedNote = (run: number): string => `Trial band of run ${run} ended: \`/prismantis try ${LAST}\` brings it back.`

export const NO_BAND = `No trial band is open: \`/prismantis try ${LAST}\` brings the last one back`

export const NOTHING_TO_CLOSE = `${NO_BAND}.`

const checksText = (feature: TrialSpec): string[] =>
  feature.checks.length
    ? [
        '',
        `The band also lists ${feature.checks.length} checks. Each takes one mark: ${markLegend()}; ○ is not marked yet. A ✎ on any row, a variable or a check (or e on the ring), puts \`${noteLead('<variable or check id>')}\` in the prompt: write after it, and Enter keeps it as that row's comment; \`${noteLead(null)}<text>\` keeps a note on the whole run (n). Notes add up: each one is kept with a number, and \`-<n>\` instead of a text removes note n of that row or of the run. Nothing of it goes to Claude. Send results puts the run, its picks, every mark and the comments in the prompt on one line. With \`${TO} <session id>\` among the words, the button sends that line to that session instead.`,
        ...feature.checks.map(c => `- ${c.id} ${c.text}`),
      ]
    : []

export const trialList = (feature: TrialSpec): string => {
  const command = trialCommand(feature)
  return [
    `${feature.title}, one variable at a time. \`${command}\` draws the baseline, option 1 of every variable, and opens a band above the prompt with a row of buttons per variable: a click switches that variable and redraws the trial in place (fullscreen). The typed form works too, options combined: \`${command} ${feature.variables.map(v => `${v.name}2`).join(' ')}\`. Once ctrl+x tab puts the keys on the band, j and k move from row to row, a digit picks in the row the ring is on, x chooses that row's option, s sends, ? shows the legend. The band ends when another trial starts or with \`/prismantis try ${CLOSE}\`; \`/prismantis try ${LAST}\` brings it back.`,
    '',
    ...feature.variables.flatMap(v => [`- ${v.name}: ${v.what}`, ...v.options.map((o, n) => `  - \`${command} ${v.name}${n + 1}\` ${o.say}${n ? '' : ' (baseline)'}`)]),
    ...checksText(feature),
  ].join('\n')
}

export const pickNotes = ({ Box, Text }: ElementTable, feature: TrialSpec, picks: Picks): RenderElement => (
  <Box key="notes" flexDirection="column">
    {feature.variables.map(v => {
      const n = chosenOption(feature, picks, v.name)
      return (
        <Text key={v.name} wrap="wrap">
          <Text key="n" bold>{`${v.name}${n} `}</Text>
          <Text key="s" dimColor>{v.options[n - 1]?.say}</Text>
        </Text>
      )
    })}
  </Box>
)

export const NOTE_WORD = 'note'

export const noteLead = (target: string | null): string => `/prismantis ${NOTE_WORD} ${target === null ? '' : `${target} `}`

export type NoteRead = { ok: true; change: NoteChange } | { ok: false; problem: string }

const FIRST_WORD = /^(\S+)\s*([\s\S]*)$/

const DIGITS = /^\d+$/

const REMOVE = /^-(\d+)$/

const changeOf = (target: string | null, rest: string): NoteRead => {
  const text = rest.trim()
  const remove = REMOVE.exec(text)
  if (remove) return { ok: true, change: { kind: 'remove', target, n: Number(remove[1]) } }
  if (!text) return { ok: false, problem: `nothing written after ${noteLead(target).trim()}: write a text to add a note, or -<n> to remove note n` }
  return { ok: true, change: { kind: 'add', target, text } }
}

export const readNote = (feature: TrialSpec, args: string): NoteRead => {
  const match = FIRST_WORD.exec(args.trim())
  const head = match?.[1]
  if (head !== undefined && noteTargets(feature).includes(head)) return changeOf(head, match![2]!)
  if (head !== undefined && DIGITS.test(head)) return { ok: false, problem: `the ${feature.title} trial has no check ${head}: its checks are ${feature.checks.map(c => c.id).join(', ')}` }
  return changeOf(null, args)
}

const LEAD = new RegExp(`^/prismantis ${NOTE_WORD}(?:\\s+|$)`)

export const afterLead = (feature: TrialSpec, draft: string): string => {
  const lead = LEAD.exec(draft)
  if (!lead) return draft
  const rest = draft.slice(lead[0].length)
  const word = FIRST_WORD.exec(rest)
  return word && noteTargets(feature).includes(word[1]!) ? word[2]! : rest
}

const targetName = (feature: TrialSpec, target: string): string => (feature.variables.some(v => v.name === target) ? `row ${target}` : `check ${target}`)

export const noteReply = (feature: TrialSpec, change: NoteChange, kept: number, run: number): string => {
  const where = change.target === null ? `trial run ${run}` : `${targetName(feature, change.target)} (trial run ${run})`
  const what = change.target === null ? 'Note' : 'Comment'
  return change.kind === 'add' ? `${what} ${kept} kept on ${where}.` : `${what} ${change.n} removed from ${where}; ${kept} left.`
}

export const keptNotes = (run: TrialRun, target: string | null): number => notesOf(run, target).length

export const noteProblem = (run: TrialRun, change: NoteChange): string | undefined => {
  if (change.kind === 'add') return undefined
  const kept = keptNotes(run, change.target)
  if (change.n >= 1 && change.n <= kept) return undefined
  const whose = change.target === null ? 'the run' : change.target
  return `${whose} has no note ${change.n}: ${kept ? `its notes are 1 to ${kept}` : 'it has none'}`
}

export const markedRatio = (feature: TrialSpec, run: TrialRun): string => `${feature.checks.filter(c => run.checks[c.id] !== undefined).length}/${feature.checks.length}`

export const markedCount = (feature: TrialSpec, run: TrialRun): string => `${markedRatio(feature, run)} marked`
