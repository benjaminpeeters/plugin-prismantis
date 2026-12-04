import type { ElementTable, RenderElement } from 'claude-code'

import type { TrialDelivery, TrialRun, TrialState } from '../types'
import { accentOf } from './cards'
import { inkOn } from './render'
import { STATUS_GLYPH, cycled, statusFace } from './steps'
import type { Style } from './theme'

export type TrialOption = { short: string; say: string }

export type TrialVariable<V extends string = string> = { name: V; what: string; options: readonly TrialOption[] }

export type TrialCheck = { id: string; text: string }

export type TrialSpec<V extends string = string> = { name: string; title: string; variables: readonly TrialVariable<V>[]; checks: readonly TrialCheck[] }

export type Picks = Readonly<Record<string, number>>

export type TrialView = { el: ElementTable; style: Style; picks: Picks; columns: number }

export type TrialFeature = TrialSpec & { draw: (view: TrialView) => Promise<RenderElement[]> }

export const TRIAL_STATE: TrialState = { runs: [], band: null }

const RUNS_KEPT = 20

const TOKEN = /^([a-zA-Z]+)(\d+)$/

const BASELINE = 1

const variableOf = <V extends string>(feature: TrialSpec<V>, variable: string): TrialVariable<V> => {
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
  const rest = Object.fromEntries(Object.entries(picks).filter(([name]) => name !== variable))
  return n === BASELINE ? rest : { ...rest, [variable]: n }
}

export const startRun = (state: TrialState, feature: TrialSpec, picks: Picks, to: string | null): TrialState => {
  const run = Math.max(0, ...state.runs.map(r => r.run)) + 1
  return { runs: [...state.runs, { run, feature: feature.name, picks: { ...picks }, checks: {}, to, delivery: null }].slice(-RUNS_KEPT), band: run }
}

export const pickInRun = (state: TrialState, feature: TrialSpec, run: number, variable: string, n: number): TrialState => ({
  ...state,
  runs: state.runs.map(r => (r.run === run ? { ...r, picks: switchPick(feature, r.picks, variable, n), delivery: null } : r)),
})

export const checkInRun = (state: TrialState, run: number, id: string): TrialState => ({
  ...state,
  runs: state.runs.map(r => (r.run === run ? { ...r, checks: cycled(r.checks, id), delivery: null } : r)),
})

export const deliverInRun = (state: TrialState, run: number, delivery: TrialDelivery): TrialState => ({
  ...state,
  runs: state.runs.map(r => (r.run === run ? { ...r, delivery } : r)),
})

export const sendLabel = (run: TrialRun): string => (run.to === null ? 'send results' : `send to ${run.to.slice(0, 8)}`)

export const checkSummary = (feature: TrialSpec, run: TrialRun): string =>
  `${trialHead(feature, run.run, run.picks)}, checks: ${feature.checks.map(c => `${c.id} ${STATUS_GLYPH[run.checks[c.id] ?? 'none']}`).join(' ')}`

const optionKey = (variable: string, n: number): string => `trial.${variable}.${n}`

const checkKey = (id: string): string => `trial.check.${id}`

export const SEND_KEY = 'trial.send'

export const CLOSE_KEY = 'trial.close'

export const closeBand = (state: TrialState): TrialState => ({ ...state, band: null })

export const bandRun = (state: TrialState): TrialRun | undefined => (state.band === null ? undefined : state.runs.find(r => r.run === state.band))

const HEAD = /^(?:prismantis: )?(.+) trial (\d+): (.*)$/

const VARIABLE_NAME = /^[a-zA-Z]+$/

const doubled = (names: readonly string[]): string | undefined => names.find((name, i) => names.indexOf(name) !== i)

export const checkedSpec = <T extends TrialSpec>(feature: T): T => {
  const bad = feature.variables.find(v => !VARIABLE_NAME.test(v.name))
  if (bad) throw new Error(`The ${feature.name} trial's variable ${bad.name} is not letters only, so \`${bad.name}2\` could not be read back`)
  if (!feature.variables.length) throw new Error(`The ${feature.name} trial has no variables`)
  const twice = doubled(feature.variables.map(v => v.name))
  if (twice !== undefined) throw new Error(`The ${feature.name} trial has two variables named ${twice}`)
  const empty = feature.variables.find(v => !v.options.length)
  if (empty) throw new Error(`The ${feature.name} trial's variable ${empty.name} has no options`)
  const check = doubled(feature.checks.map(c => c.id))
  if (check !== undefined) throw new Error(`The ${feature.name} trial has two checks with id ${check}`)
  return feature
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

export const noTrial = (features: readonly TrialSpec[]): string =>
  features.length ? `Open trials: ${features.map(trialCommand).join(', ')}` : 'No trial is open right now.'

export const trialList = (feature: TrialSpec): string => {
  const command = trialCommand(feature)
  return [
    `${feature.title}, one variable at a time. \`${command}\` draws the baseline, option 1 of every variable, and opens a band above the prompt with a row of buttons per variable: a click switches that variable and redraws the trial in place (fullscreen). The typed form works too, options combined: \`${command} ${feature.variables.map(v => `${v.name}2`).join(' ')}\`.`,
    '',
    ...feature.variables.flatMap(v => [`- ${v.name}: ${v.what}`, ...v.options.map((o, n) => `  - \`${command} ${v.name}${n + 1}\` ${o.say}${n ? '' : ' (baseline)'}`)]),
    ...(feature.checks.length
      ? ['', `The band also lists ${feature.checks.length} checks: a click on a check cycles its mark ○ → ✓ → ✗ → ○, and send results puts them all in the prompt on one line. With \`${TO} <session id>\` among the words, the button sends that line to that session instead.`, ...feature.checks.map(c => `- ${c.id} ${c.text}`)]
      : []),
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

export type BandButton = (key: string, label: string, press: () => unknown, face: RenderElement) => RenderElement

export type BandActions = { button: BandButton; choose: (variable: string, n: number) => void; check: (id: string) => void; send: () => Promise<void>; close: () => void }

const CHECKS_ROW = 'checks'

const deliveryNote = ({ Text }: ElementTable, style: Style, delivery: TrialDelivery): RenderElement =>
  delivery.delivered ? <Text key="sent" color={style.theme.diffAdded}>sent</Text> : <Text key="sent" color={style.theme.diffRemoved} wrap="wrap">{`not sent: ${delivery.reason}`}</Text>

export const drawTrialBand = (el: ElementTable, style: Style, feature: TrialSpec, run: TrialRun, act: BandActions): RenderElement => {
  const { Box, Text } = el
  const accent = accentOf(style)
  const ink = inkOn(accent)
  const name = Math.max(...[...feature.variables.map(v => v.name), ...(feature.checks.length ? [CHECKS_ROW] : [])].map(n => n.length)) + 2
  const face = (text: string, current: boolean) =>
    current ? <Text bold backgroundColor={accent} color={ink} inverse={ink === undefined}>{text}</Text> : <Text dimColor>{text}</Text>
  const named = (key: string, body: RenderElement) => (
    <Box key={key} flexDirection="row">
      <Box width={name} flexShrink={0}><Text bold>{key}</Text></Box>
      {body}
    </Box>
  )
  return (
    <Box key="trial" flexDirection="column">
      <Box key="head" flexDirection="row" columnGap={2}>
        <Text key="title" bold color={accent}>{`${feature.title} trial ${run.run}`}</Text>
        {feature.checks.length ? act.button(SEND_KEY, run.to === null ? 'put the check results in the prompt' : `send the check results to session ${run.to}`, act.send, <Text bold color={accent}>{sendLabel(run)}</Text>) : null}
        {run.delivery ? deliveryNote(el, style, run.delivery) : null}
        {act.button(CLOSE_KEY, `close the ${feature.title} trial band`, act.close, <Text dimColor>✕ close</Text>)}
      </Box>
      {feature.variables.map(v =>
        named(v.name, (
          <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
            {v.options.map((o, i) =>
              act.button(optionKey(v.name, i + 1), `${v.name}${i + 1}: ${o.say}`, () => act.choose(v.name, i + 1), face(` ${i + 1} ${o.short} `, chosenOption(feature, run.picks, v.name) === i + 1)),
            )}
          </Box>
        )),
      )}
      {feature.checks.length
        ? named(CHECKS_ROW, (
            <Box flexDirection="column">
              {feature.checks.map(c =>
                act.button(checkKey(c.id), `${c.id}: mark ${c.text} passed, failed or not checked`, () => act.check(c.id), (
                  <Text wrap="wrap">
                    {statusFace(el, style, run.checks[c.id])}
                    <Text key="t">{` ${c.id} ${c.text}`}</Text>
                  </Text>
                )),
              )}
            </Box>
          ))
        : null}
    </Box>
  )
}
