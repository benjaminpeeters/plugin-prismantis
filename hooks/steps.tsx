import type { ElementTable, RenderElement } from 'claude-code'

import type { Verdict } from '../types'
import type { CardEntry, CardTools, InputFix, Line, Painted } from './cards'
import { BADGE, FRAME, GAPS, accentOf, badgeWidthOf, cardGlyph, claudeInputProblems, drawEntry, drawFramed, drawPlace, entryFrame, isOpenEntry, kindInk, paintPlaces, placeLabel, textRoom } from './cards'
import type { CardKind, Opened, Opening, Places, TerminalWhere, Where } from './places'
import { CARD_KINDS, HERE, OPENS_SCHEMA, SHORT_LINE, WHERE_SCHEMA, anyTerminalProblems, isObject, noteOpening, oneLine, oneOf, openedFrom, openingOf, placeName, placeProblems, terminalWhere, trimmed, verbatim, whereOf, withEntry } from './places'
import { inkOn, softBand, tap, width } from './render'
import { entryRuns } from './runs'
import type { StepsMarkerWidth, Style } from './theme'

type StepLines = { text: string; note?: string; warning?: string }

export type Step = StepLines &
  ({ kind: Exclude<CardKind, 'tell' | 'terminal'>; where: Where; opens?: Opening } | { kind: 'terminal'; where: TerminalWhere; opens?: Opening } | { kind: 'tell'; where: typeof HERE; answers?: string[] })

export type StepSet = { title?: string; label?: string; steps: Step[] }

export type Steps = { ok: true; set: StepSet } | { ok: false; problems: string[] }

const STEPS_TOOL_NAME = 'steps'

export const STEPS_TOOL = `mcp__prismantis__${STEPS_TOOL_NAME}`

const ANSWER = 40

const LABEL = /^[A-Za-z0-9]{1,3}\.?$/

const STEP_SCHEMA = {
  kind: {
    type: 'string',
    enum: [...CARD_KINDS],
    description: 'claude: a Claude Code input (one line starting with /); terminal: a command for a terminal shell; type: exact text to type, copied as is; do: a manual action (click X, open a new terminal tab); check: what the user should see now; tell: what the user reports back to you. tell steps come last. A claude or terminal step draws as the same card the handoff tool draws.',
  },
  text: { type: 'string', description: 'For claude, terminal and type: the exact command or text, copied as given (a terminal command may span lines). For do, check and tell: the action, what to see, or the question.' },
  where: WHERE_SCHEMA,
  opens: OPENS_SCHEMA,
  note: { type: 'string', maxLength: SHORT_LINE, description: `Optional: one line of at most ${SHORT_LINE} characters on what the step does or why` },
  warning: { type: 'string', maxLength: SHORT_LINE, description: `Optional: one line of at most ${SHORT_LINE} characters the user must not miss (timing, a risk)` },
  answers: {
    type: 'array',
    items: { type: 'string', maxLength: ANSWER },
    maxItems: 6,
    description: `tell only, optional: ready replies, each at most ${ANSWER} characters; a click puts "<step>: <answer>" in this session's prompt`,
  },
} as const

type StepField = keyof typeof STEP_SCHEMA

const STEP_FIELDS = Object.keys(STEP_SCHEMA) as StepField[]

export const STEPS_TOOL_SPEC = {
  name: STEPS_TOOL_NAME,
  description: [
    'Hand the user one set of things to do themselves, in order: numbered step cards under the set title, every card saying where it happens.',
    'Call it whenever the user has to do more than one thing, or anything in another place than this session, such as a test to run by hand. One call per set (one test, one setup); do not split a set over prose and calls.',
    'Every action is its own step, in the order the user does it: opening a terminal tab or a session, each command, each click, each thing to look at. Text the user types is a step with the exact text.',
    'Places: every step gives where. "here" is this session; "any terminal" is refused in a set of more than one step. Any other place is opened by a step whose opens names it; that step gives the same name in where when it happens in the place it opens (Open a new terminal tab), else where it is done (a terminal command running claude --name opens a Claude session). Later steps give that name in where. A where nothing opened, or a vague one, is refused. Names: name places by kind and number, counted per kind across the conversation: "Shell #1", "Session #1", then "Shell #2"; sets are Test #1, Test #2, with labels 1. and 2.',
    'What the user must tell you comes last, as tell steps with where "here", each one question; give answers for the likely replies.',
    'Write at most one line of context before the call and nothing after it that repeats the steps.',
  ].join(' '),
  inputSchema: {
    type: 'object',
    properties: {
      title: { type: 'string', maxLength: SHORT_LINE, description: 'Optional: the set\'s name, Test and its number in the conversation, such as "Test #2: runner temp files"' },
      label: { type: 'string', description: 'Optional: the test\'s number and a dot, such as 2., put before each step number (2.1, 2.2), so a reply can name a step; 1 to 3 letters or digits, optionally ending in a dot' },
      steps: { type: 'array', minItems: 1, description: 'The steps, in the order the user does them.', items: { type: 'object', properties: STEP_SCHEMA, required: ['kind', 'text', 'where'], additionalProperties: false } },
    },
    required: ['steps'],
    additionalProperties: false,
  },
  isDeferred: false,
}

const isKind = oneOf(CARD_KINDS)

type Read = { where: Where | undefined } & ({ ok: true; step: Step } | { ok: false; problems: string[] })

const answersOf = (at: string, kind: CardKind | undefined, raw: unknown): { answers?: string[]; problems: string[] } => {
  if (raw === undefined) return { problems: [] }
  if (kind !== 'tell') return { problems: [`${at}.answers is only for a tell step`] }
  if (!Array.isArray(raw) || !raw.length) return { problems: [`${at}.answers must be a non-empty list of short replies`] }
  const problems = raw.flatMap((answer, n) => oneLine(at, `answers[${n}]`, answer, ANSWER))
  return problems.length ? { problems } : { answers: raw.map(answer => String(answer).trim()), problems: [] }
}

const STEP_FIX: InputFix = { bangFix: 'give it kind terminal', notSlashHint: 'use kind type for a prompt, terminal for a shell' }

const textProblems = (at: string, kind: CardKind | undefined, text: string | undefined): string[] => {
  if (text === undefined) return [`${at}.text is missing or empty`]
  return kind === 'claude' ? claudeInputProblems(text, STEP_FIX).map(problem => `${at}.text ${problem}`) : []
}

const fieldProblems = (at: string, raw: Record<string, unknown>, kind: CardKind | undefined): string[] => [
  ...Object.keys(raw).filter(name => !(STEP_FIELDS as readonly string[]).includes(name)).map(name => `${at}.${name} is not a field (use ${STEP_FIELDS.join(', ')})`),
  ...(kind === undefined ? [`${at}.kind must be one of ${CARD_KINDS.join(', ')}`] : []),
  ...(kind === 'tell' && raw.opens !== undefined ? [`${at} is a tell step: it opens nothing`] : []),
  ...oneLine(at, 'note', raw.note, SHORT_LINE),
  ...oneLine(at, 'warning', raw.warning, SHORT_LINE),
]

type StepParts = { at: string; kind: CardKind; text: string; where: Where; opening: Opening | undefined; answers: string[] | undefined }

const stepFrom = (raw: Record<string, unknown>, p: StepParts): Step => {
  const note = trimmed(raw.note)
  const warning = trimmed(raw.warning)
  const lines = { text: p.text, ...(note ? { note } : {}), ...(warning ? { warning } : {}) }
  const opens = p.opening ? { opens: p.opening } : {}
  switch (p.kind) {
    case 'tell':
      if (p.where !== HERE) throw new Error(`${p.at} is a tell step in ${p.where}, which the place check refuses before this point`)
      return { kind: p.kind, where: HERE, ...lines, ...(p.answers ? { answers: p.answers } : {}) }
    case 'terminal':
      return { kind: p.kind, where: terminalWhere(p.at, p.where), ...lines, ...opens }
    default:
      return { kind: p.kind, where: p.where, ...lines, ...opens }
  }
}

const stepOf = (raw: unknown, i: number, opened: Opened, drawn: boolean): Read => {
  const at = `steps[${i}]`
  if (!isObject(raw)) return { ok: false, where: undefined, problems: [`${at} is not an object`] }
  const kind = isKind(raw.kind) ? raw.kind : undefined
  const text = kind === 'terminal' || kind === 'type' ? verbatim(raw.text) : trimmed(raw.text)
  const place = whereOf(at, raw.where)
  const opening = openingOf(at, raw.opens, opened.thisCall)
  const answers = answersOf(at, kind, raw.answers)
  const problems = [
    ...fieldProblems(at, raw, kind),
    ...textProblems(at, kind, text),
    ...place.problems,
    ...(kind !== undefined && place.where !== undefined ? placeProblems(at, kind, place.where, opening.opening, opened) : []),
    ...opening.problems,
    ...answers.problems,
    ...(drawn ? [] : openCardProblems(at, kind, raw, opening.opening)),
  ]
  noteOpening(opened, opening.opening)
  if (problems.length || kind === undefined || text === undefined || place.where === undefined) return { ok: false, where: place.where, problems }
  return { ok: true, where: place.where, step: stepFrom(raw, { at, kind, text, where: place.where, opening: opening.opening, answers: answers.answers }) }
}

const openCardProblems = (at: string, kind: CardKind | undefined, raw: Record<string, unknown>, opening: Opening | undefined): string[] =>
  kind === 'do' && opening !== undefined && (raw.note !== undefined || raw.warning !== undefined)
    ? [`${at} opens a place, so it draws as an Open card of one row with no room for a note or a warning: drop them, or say it in the step's text`]
    : []

const orderProblems = (raw: readonly unknown[]): string[] => {
  const kinds = raw.map(step => (isObject(step) && isKind(step.kind) ? step.kind : undefined))
  const firstTell = kinds.indexOf('tell')
  if (firstTell < 0) return []
  return kinds.flatMap((kind, i) => (i > firstTell && kind !== undefined && kind !== 'tell' ? [`steps[${i}] comes after a tell step: tell steps come last, once everything is done`] : []))
}

export const toolSteps = (input: unknown, earlier: Places | 'drawn'): Steps => {
  if (!isObject(input)) return { ok: false, problems: ['the input is not an object'] }
  const raw = input.steps
  if (!Array.isArray(raw) || !raw.length) return { ok: false, problems: ['steps must be a non-empty array'] }
  const title = trimmed(input.title)
  const label = trimmed(input.label)
  const opened = openedFrom(earlier)
  const read = raw.map((step, i) => stepOf(step, i, opened, earlier === 'drawn'))
  const steps = read.flatMap(r => (r.ok ? [r.step] : []))
  const problems = [
    ...oneLine('set', 'title', input.title, SHORT_LINE),
    ...(input.label !== undefined && (label === undefined || !LABEL.test(label)) ? ['label must be 1 to 3 letters or digits, optionally ending in a dot, such as 2.'] : []),
    ...read.flatMap(r => (r.ok ? [] : r.problems)),
    ...orderProblems(raw),
    ...(raw.length > 1 ? anyTerminalProblems(i => `steps[${i}]`, read.map(r => r.where), 'not a step in a sequence') : []),
  ]
  return problems.length ? { ok: false, problems } : { ok: true, set: { ...(title ? { title } : {}), ...(label ? { label } : {}), steps } }
}

export const stepsOpenings = (set: StepSet): Opening[] => set.steps.flatMap(step => (step.kind !== 'tell' && step.opens ? [step.opens] : []))

export const stepNumber = (set: StepSet, i: number): string => `${set.label ?? ''}${i + 1}`

const TITLE_HEAD = /^([^:]+):/

const setName = (set: StepSet): string => (set.title ? (TITLE_HEAD.exec(set.title)?.[1] ?? set.title).trim() : 'the steps set')

export const problemLead = (set: StepSet, i: number): string => {
  const step = set.steps[i]
  if (!step) throw new Error(`The steps set has no step ${i + 1}`)
  return `Problem with step ${stepNumber(set, i)} of ${setName(set)} (${BADGE[step.kind]} in ${placeLabel(step.where)}): `
}

export type ProblemFill = { text: string; bold: number }

const filledLead = (set: StepSet, i: number, draft: string): ProblemFill => {
  const lead = problemLead(set, i)
  const earlier = set.steps.map((_, k) => problemLead(set, k)).find(other => draft.startsWith(other))
  return { text: lead + (earlier === undefined ? draft : draft.slice(earlier.length)), bold: lead.trimEnd().length }
}

export const problemFill = (set: StepSet, i: number, draft: string): string => filledLead(set, i, draft).text

export const answerText = (set: StepSet, i: number, answer: string): string =>
  set.label ? `${stepNumber(set, i)}: ${answer}` : `${set.title ? `${set.title}, step` : 'Step'} ${i + 1}: ${answer}`

export const stepsResult = (set: StepSet): string => {
  const last = set.steps.length - 1
  const tells = set.steps.flatMap((step, i) => (step.kind === 'tell' ? [stepNumber(set, i)] : []))
  return [
    `Shown to the user as numbered step cards, ${stepNumber(set, 0)} to ${stepNumber(set, last)}, each with its place.`,
    tells.length ? ` Their answers to ${tells.join(', ')} come back in their next message, as "${answerText(set, set.steps.findIndex(step => step.kind === 'tell'), '<answer>')}".` : '',
    ' Do not repeat the steps in your reply.',
  ].join('')
}

const stepCard = (step: Step): CardEntry => {
  const lines: Line[] = [...(step.note ? [{ kind: 'why' as const, text: step.note }] : []), ...(step.warning ? [{ kind: 'warning' as const, text: step.warning }] : [])]
  const base = { kind: step.kind, text: step.text, where: step.where, lines }
  if (step.kind === 'tell') return { ...base, ...(step.answers ? { answers: step.answers } : {}) }
  return { ...base, ...(step.opens ? { opens: step.opens } : {}) }
}

const drawTitle = ({ Box, Text }: ElementTable, style: Style, title: string, span: number): RenderElement => {
  const color = kindInk(style, 'test')
  switch (style.stepsTitle) {
    case 'strip': {
      const ink = inkOn(color)
      return (
        <Box key="title" width={span} backgroundColor={color} paddingX={1}>
          <Text bold color={ink} inverse={ink === undefined} wrap="wrap">{title}</Text>
        </Box>
      )
    }
    case 'tint':
      return (
        <Box key="title" width={span} backgroundColor={softBand(color, style.background)} paddingX={1}>
          <Text bold color={color} wrap="wrap">{title}</Text>
        </Box>
      )
    case 'rule':
      return (
        <Text key="title" wrap="truncate">
          <Text key="name" bold>{`${title} `}</Text>
          <Text key="rule" color={style.theme.codeComment}>{'─'.repeat(Math.max(0, span - width(title) - 1))}</Text>
        </Text>
      )
  }
}

export type StepProblem = { step: string; fill: (draft: string) => ProblemFill }

export type StatusButton = (mark: string, key: string, face: RenderElement, problem: StepProblem) => RenderElement

export type ProblemButton = (key: string, face: RenderElement, problem: StepProblem) => RenderElement

export type StepTools = CardTools & { status: StatusButton; problem: ProblemButton; statuses: Readonly<Record<string, Verdict>> }

export const nextStatus = (status: Verdict | undefined): Verdict | undefined => (status === undefined ? 'passed' : status === 'passed' ? 'failed' : undefined)

export const cycled = (record: Readonly<Record<string, Verdict>>, key: string): Record<string, Verdict> => withEntry(record, key, nextStatus(record[key]))

export const STATUS_GLYPH = { none: '○', passed: '✓', failed: '✗' } as const

const MARK_CELLS: Record<StepsMarkerWidth, (glyph: string) => string> = { three: tap, two: glyph => `${glyph} `, one: glyph => glyph }

const markText = (style: Style, glyph: string): string => MARK_CELLS[style.stepsMarkerWidth](glyph)

export const statusFace = ({ Text }: ElementTable, style: Style, status: Verdict | undefined): RenderElement => {
  if (status === undefined) return <Text dimColor>{markText(style, STATUS_GLYPH.none)}</Text>
  return <Text bold color={status === 'passed' ? style.theme.diffAdded : style.theme.diffRemoved}>{markText(style, STATUS_GLYPH[status])}</Text>
}

const PROBLEM_GLYPH = '✎'

const problemFace = ({ Text }: ElementTable, style: Style): RenderElement => <Text dimColor>{markText(style, PROBLEM_GLYPH)}</Text>

const OPENED = '+'

const marksWidth = (style: Style, opens: boolean, failing: boolean): number => {
  const status = width(markText(style, STATUS_GLYPH.none))
  const problem = width(markText(style, PROBLEM_GLYPH))
  const opened = opens ? width(OPENED) : 0
  const row = { beside: status + problem + opened, under: Math.max(status + opened, problem), corner: status + opened, onFail: status + (failing ? problem : 0) + opened }
  return row[style.stepsProblem]
}

const gutterOf = (style: Style, numbers: readonly string[], opens: boolean, failing: boolean): number => Math.max(...numbers.map(width), marksWidth(style, opens, failing))

type StepDrawing = { el: ElementTable; style: Style; set: StepSet; tools: StepTools; key: string; paint: Painted; cell: number }

export const statusKey = (scope: string, key: string, i: number): string => `${scope}${key}.status${i}`

const problemOf = (set: StepSet, i: number): StepProblem => ({ step: stepNumber(set, i), fill: (draft: string) => filledLead(set, i, draft) })

const problemButton = (d: StepDrawing, i: number): RenderElement => d.tools.problem(`${d.key}.problem${i}`, problemFace(d.el, d.style), problemOf(d.set, i))

const problemBeside = (style: Style, status: Verdict | undefined): boolean => style.stepsProblem === 'beside' || (style.stepsProblem === 'onFail' && status === 'failed')

const marksRow = (d: StepDrawing, e: CardEntry, i: number): RenderElement => {
  const { Box, Text } = d.el
  const mark = statusKey(d.tools.scope, d.key, i)
  const status = d.tools.statuses[mark]
  const opened = e.opens === undefined ? null : <Text key="opened" bold color={entryFrame(d.style, e).ink}>{OPENED}</Text>
  return (
    <Box key="s" flexDirection="row" flexShrink={0}>
      {d.tools.status(mark, `${d.key}.status${i}`, statusFace(d.el, d.style, status), problemOf(d.set, i))}
      {problemBeside(d.style, status) ? problemButton(d, i) : null}
      {opened}
    </Box>
  )
}

const numberText = (d: StepDrawing, i: number): RenderElement => <d.el.Text key="n" bold wrap="truncate" color={accentOf(d.style)}>{stepNumber(d.set, i)}</d.el.Text>

const numberColumn = (d: StepDrawing, e: CardEntry, i: number): RenderElement => (
  <d.el.Box key="number" width={d.cell} flexShrink={0} flexDirection="column" paddingTop={1}>
    {numberText(d, i)}
    {marksRow(d, e, i)}
    {d.style.stepsProblem === 'under' ? <d.el.Box key="p" flexDirection="row">{problemButton(d, i)}</d.el.Box> : null}
  </d.el.Box>
)

const CORNER_SLOT = width(cardGlyph(PROBLEM_GLYPH))

type Pads = { lead: number; trail: number }

const checkedPads = (pads: Record<StepsMarkerWidth, Pads>): Record<StepsMarkerWidth, Pads> => {
  for (const [cells, pad] of Object.entries(pads) as [StepsMarkerWidth, Pads][]) {
    const drawn = pad.lead + width(MARK_CELLS[cells](PROBLEM_GLYPH)) + pad.trail
    if (drawn !== CORNER_SLOT) throw new Error(`The corner ✎ pads for stepsMarkerWidth ${cells} draw ${drawn} cells, not the ${CORNER_SLOT} of a card icon`)
  }
  return pads
}

const CORNER_PADS = checkedPads({ three: { lead: 0, trail: 0 }, two: { lead: 1, trail: 0 }, one: { lead: 1, trail: 1 } })

const cornerSlot = (d: StepDrawing, i: number): RenderElement => {
  const { Box, Text } = d.el
  const { lead, trail } = CORNER_PADS[d.style.stepsMarkerWidth]
  return (
    <Box key={`${d.key}.corner${i}`} flexDirection="row" flexShrink={0} width={CORNER_SLOT}>
      {lead ? <Text key="lead">{' '.repeat(lead)}</Text> : null}
      {problemButton(d, i)}
      {trail ? <Text key="trail">{' '.repeat(trail)}</Text> : null}
    </Box>
  )
}

const OPEN_BADGE = 'Open'

const openLine = (d: StepDrawing, e: CardEntry & { opens: Opening }, i: number, bodyWidth: number): RenderElement => {
  const { Box, Text } = d.el
  const frame = entryFrame(d.style, e)
  const row = (
    <Box key="row" flexDirection="row">
      <Box key="badge" flexShrink={0}><Text bold color={frame.ink}>{`${OPEN_BADGE}  `}</Text></Box>
      <Box key="text" flexGrow={1} flexShrink={1}>
        <Text wrap="wrap">
          <Text key="t">{`${e.text}: `}</Text>
          {drawPlace(d.el, d.style, d.paint(e.opens.name), placeLabel(e.opens.name), 'place')}
        </Text>
      </Box>
      {d.style.stepsProblem === 'corner' ? <Box key="corner" flexShrink={0}>{cornerSlot(d, i)}</Box> : null}
    </Box>
  )
  return drawFramed(d.el, frame, bodyWidth, row, `${d.key}.open${i}`)
}

const cardBody = (d: StepDrawing, e: CardEntry, entry: RenderElement, i: number, bodyWidth: number): RenderElement => {
  const { Box } = d.el
  if (isOpenEntry(e)) return openLine(d, e, i, bodyWidth)
  const frame = entryFrame(d.style, e)
  const body =
    d.style.stepsProblem !== 'corner' ? (
      <Box key="body" flexDirection="column">{entry}</Box>
    ) : (
      <Box key="body" flexDirection="row">
        <Box key="entry" flexGrow={1} flexShrink={1} flexDirection="column">{entry}</Box>
        {cornerSlot(d, i)}
      </Box>
    )
  return drawFramed(d.el, frame, bodyWidth, body, `${d.key}.frame${i}`)
}

export const drawSteps = (el: ElementTable, style: Style, set: StepSet, tools: StepTools, key: string, span: number): RenderElement => {
  const { Box } = el
  const cards = set.steps.map(stepCard)
  const paint = paintPlaces(style, cards, tools.places)
  const failing = set.steps.some((_, i) => tools.statuses[statusKey(tools.scope, key, i)] === 'failed')
  const cell = gutterOf(style, set.steps.map((_, i) => stepNumber(set, i)), cards.some(e => e.opens), failing)
  const d: StepDrawing = { el, style, set, tools, key, paint, cell }
  const beside = cell + GAPS
  const corner = style.stepsProblem === 'corner' ? CORNER_SLOT : 0
  const card = (e: CardEntry, i: number) => {
    const badgeWidth = badgeWidthOf(style, e)
    const { runs, buttonWidth, tools: entryTools } = entryRuns(el, style, tools, [e])
    const room = textRoom(style, span - FRAME - beside - corner, badgeWidth, buttonWidth)
    const entry = drawEntry(el, style, e, entryTools, { key, i, foldId: `${tools.scope}${key}.${i}`, room, badgeWidth, runs, paint, reply: answer => answerText(set, i, answer) })
    return (
      <Box key={`c${i}`} flexDirection="row" columnGap={GAPS}>
        {numberColumn(d, e, i)}
        {cardBody(d, e, entry, i, span - beside)}
      </Box>
    )
  }
  return (
    <Box key={key} flexDirection="column" alignSelf="flex-start">
      {set.title ? drawTitle(el, style, set.title, span) : null}
      {cards.map(card)}
    </Box>
  )
}

const SHELL_2 = placeName('Shell #2')

const SESSION_2 = placeName('Session #2')

const SHELL_3 = placeName('Shell #3')

export const STEPS_SAMPLE: StepSet = {
  title: 'Test #2: runner temp files',
  label: '2.',
  steps: [
    { kind: 'do', text: 'Open a new terminal tab', where: SHELL_2, opens: { name: SHELL_2, is: 'terminal' } },
    { kind: 'terminal', text: 'claude --name "Session #2"', where: SHELL_2, opens: { name: SESSION_2, is: 'claude' } },
    { kind: 'claude', text: '/prismantis runtest v1 card', where: SESSION_2 },
    { kind: 'do', text: 'Press ▷ pane', where: SESSION_2, warning: 'Do 2.5 and 2.6 while it counts' },
    { kind: 'do', text: 'Open a new terminal tab', where: SHELL_3, opens: { name: SHELL_3, is: 'terminal' } },
    { kind: 'terminal', text: 'ls -laR /tmp/prismantis-runs/', where: SHELL_3 },
    { kind: 'tell', text: 'Was there a run folder while it counted?', where: 'here', answers: ['folder present', 'no folder'] },
  ],
}
