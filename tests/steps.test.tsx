import type { SessionMessage } from 'claude-code'
import type { TestBody } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import type { Places } from '../hooks/places'
import { headingColor, width } from '../hooks/render'
import { RUN_PURPLE, paintPlaces } from '../hooks/cards'
import { PRESET_NAMES } from '../hooks/presets'
import { STEPS_SAMPLE, STEPS_TOOL, answerText, problemFill, problemLead, stepsResult, toolSteps } from '../hooks/steps'
import type { StepsMarkerWidth, StepsProblem } from '../hooks/theme'
import { PLACE_STYLES, STEPS_MARKER_WIDTHS, STEPS_PROBLEMS, STEPS_TITLES, resolveStyle } from '../hooks/theme'
import { labelled } from './buttons'
import { recordCopies, recordToasts } from './clipboard-env'
import { DEFAULTS } from './manifest-defaults'
import { openTests } from '../hooks/open-items'

const SAMPLE = STEPS_SAMPLE

const NONE: Places = new Map()

const problemsOf = (input: unknown, earlier: Places = NONE): string => {
  const read = toolSteps(input, earlier)
  return read.ok ? '' : read.problems.join('\n')
}

const withStep = (i: number, step: Record<string, unknown>) => ({ ...SAMPLE, steps: SAMPLE.steps.map((s, n) => (n === i ? step : s)) })

test('the sample set is valid tool input, read back as written', () => {
  expect(toolSteps(SAMPLE, NONE)).toEqual({ ok: true, set: STEPS_SAMPLE })
})

test('a step at a place nothing opened is refused, naming the place and how to fix it', () => {
  const problems = problemsOf(withStep(2, { kind: 'claude', text: '/prismantis runtest v1 card', where: 'Test Z session' }))
  expect(problems).toMatch(/steps\[2\]\.where "Test Z session" is a place nothing opened/)
})

test('a place opened before this call can be used, and still has its kind', () => {
  const earlier: Places = new Map([['Session #2', 'claude'], ['Shell #3', 'terminal']])
  const next = { label: 'C', steps: [{ kind: 'claude', text: '/exit', where: 'Session #2' }, { kind: 'terminal', text: 'ls', where: 'Shell #3' }] }
  expect(toolSteps(next, earlier).ok).toBe(true)
  expect(problemsOf({ steps: [{ kind: 'terminal', text: 'ls', where: 'Session #2' }] }, earlier)).toMatch(/is a terminal command in Session #2, a Claude session/)
})

test('a terminal command is refused in this session: it runs in a named terminal', () => {
  expect(problemsOf(withStep(5, { kind: 'terminal', text: 'cage new demo', where: 'here' }))).toMatch(/steps\[5\] is a terminal command in this session: a terminal command runs in a terminal/)
})

test('a Claude Code input is refused in a terminal place, and must be one line starting with /', () => {
  expect(problemsOf(withStep(2, { kind: 'claude', text: '/prismantis runtest v1 card', where: 'Shell #2' }))).toMatch(/Claude Code input in Shell #2, a terminal/)
  expect(problemsOf(withStep(2, { kind: 'claude', text: 'run the test', where: 'Session #2' }))).toBe('steps[2].text run the test is not a Claude Code input: it must start with / (use kind type for a prompt, terminal for a shell)')
  expect(problemsOf(withStep(2, { kind: 'claude', text: '! ls ~/x', where: 'Session #2' }))).toBe('steps[2].text ! ls ~/x is a shell command, not a Claude Code input: drop the ! and give it kind terminal')
  expect(problemsOf(withStep(2, { kind: 'claude', text: '/a\n/b', where: 'Session #2' }))).toBe('steps[2].text /a is more than one line: a Claude Code input is one line starting with /')
})

test('every step says where it happens, a tell step included, and a tell step is answered here', () => {
  expect(problemsOf(withStep(3, { kind: 'do', text: 'Press ▷ pane' }))).toMatch(/steps\[3\]\.where is missing: every card says where it happens/)
  expect(problemsOf({ steps: [{ kind: 'tell', text: 'Did it work?' }] })).toMatch(/steps\[0\]\.where is missing/)
  expect(toolSteps({ steps: [{ kind: 'tell', text: 'Did it work?', where: 'this session' }] }, NONE)).toEqual({ ok: true, set: { steps: [{ kind: 'tell', text: 'Did it work?', where: 'here' }] } })
  expect(problemsOf(withStep(6, { kind: 'tell', text: 'Seen it?', where: 'Shell #3' }))).toMatch(/steps\[6\] is a tell step in Shell #3/)
})

test('any terminal is refused in a set of more than one step; a lone terminal step may use it', () => {
  expect(problemsOf(withStep(5, { kind: 'terminal', text: 'ls -laR /tmp/prismantis-runs/', where: 'any terminal' }))).toBe('steps[5].where "any terminal" is only for a lone terminal command, not a step in a sequence: name the terminal (opens on the card that brings it up) and use that name')
  expect(toolSteps({ steps: [{ kind: 'terminal', text: 'sudo apt install gum', where: 'any terminal' }] }, NONE)).toEqual({ ok: true, set: { steps: [{ kind: 'terminal', text: 'sudo apt install gum', where: 'any terminal' }] } })
  expect(problemsOf({ steps: [{ kind: 'do', text: 'Close it', where: 'any terminal' }] })).toMatch(/is only for a terminal command/)
})

test('tell steps come last', () => {
  const steps = [{ kind: 'tell', text: 'Did it work?', where: 'here' }, { kind: 'check', text: 'It works', where: 'here' }]
  expect(problemsOf({ steps })).toMatch(/steps\[1\] comes after a tell step: tell steps come last/)
  expect(problemsOf({ steps: ['x', ...steps] })).toMatch(/steps\[2\] comes after a tell step/)
})

test('a place name must tell places apart, and opens once per call', () => {
  for (const name of ['another session', 'a new terminal tab', 'here', 'the other tab']) {
    expect(problemsOf(withStep(0, { kind: 'do', text: 'Open a new terminal tab', where: 'Shell #2', opens: { name, is: 'terminal' } }))).toMatch(/does not tell places apart/)
  }
  expect(problemsOf(withStep(4, { kind: 'do', text: 'Open a new terminal tab', where: 'Shell #2', opens: { name: 'Shell #2', is: 'terminal' } }))).toMatch(/"Shell #2" is already open in this call/)
})

test('answers belong to tell steps, and a reply names the step by the set label', () => {
  expect(problemsOf(withStep(3, { kind: 'do', text: 'Press ▷ pane', where: 'Session #2', answers: ['done'] }))).toMatch(/answers is only for a tell step/)
  expect(answerText(STEPS_SAMPLE, 6, 'folder present')).toBe('2.7: folder present')
  expect(answerText({ title: 'Setup', steps: STEPS_SAMPLE.steps }, 6, 'yes')).toBe('Setup, step 7: yes')
  expect(stepsResult(STEPS_SAMPLE)).toBe('Shown to the user as numbered step cards, 2.1 to 2.7, each with its place. Their answers to 2.7 come back in their next message, as "2.7: <answer>". Do not repeat the steps in your reply.')
})

const opened = (id: string, tool: string, input: object): SessionMessage => ({ role: 'assistant', text: '', toolUses: [{ tool_use_id: id, tool, input: input as Record<string, unknown> }] })

test('the steps tool call checks places against the earlier steps and handoff calls of the session', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 4, 16, 0).getTime() })
  const install = { entries: [{ kind: 'terminal', command: 'ls', where: 'Install shell', opens: { name: 'Install shell', is: 'terminal' }, purpose: 'lists' }] }
  on('session.messages', () => ({ value: [{ role: 'user', text: 'test it', toolUses: [] }, opened('s1', STEPS_TOOL, SAMPLE), opened('h1', HANDOFF_TOOL, install)] }))
  const later = await $.tool.call({ tool: STEPS_TOOL, tool_use_id: 's2', label: 'C', steps: [{ kind: 'claude', text: '/exit', where: 'Session #2' }, { kind: 'terminal', text: 'ls', where: 'Install shell' }] } as never)
  expect(later.deny).toBeUndefined()
  expect(String(later.result)).toMatch(/^Shown to the user as numbered step cards, C1 to C2/)
  const refused = await $.tool.call({ tool: STEPS_TOOL, tool_use_id: 's3', steps: [{ kind: 'terminal', text: 'ls', where: 'Test C shell' }] } as never)
  expect(refused.deny).toMatch(/^steps: steps\[0\]\.where "Test C shell" is a place nothing opened/)
  expect(refused.deny).toMatch(/call it again with the problems fixed/)
})

test('a steps tool call is served at tool.run, after the permission check: a refusal there means no step cards are answered', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 4, 16, 0).getTime() })
  on('session.messages', () => ({ value: [] }))
  on('tool.check', { tool: STEPS_TOOL }, () => ({ decision: 'deny', reason: 'not now' }))
  const refused = await $.tool.call({ tool: STEPS_TOOL, tool_use_id: 's9', steps: [{ kind: 'check', text: 'the card draws', where: 'here' }] } as never)
  expect(refused.deny).toBeUndefined()
  expect(refused.result).toMatch(/not now/)
  expect(refused.result).not.toMatch(/Shown to the user/)
})


const stepsRow = (input: unknown, surface: 'terminal' | 'desktop', columns = 110) => ({
  plugin: 'prismantis',
  surface,
  viewport: { columns, rows: 60 },
  component: 'ToolUse',
  props: { tool_use_id: 't-1', tool: STEPS_TOOL, input, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false },
})

const PLACE_NAMES = ['Shell #2', 'Session #2', 'Shell #3', 'this session']

for (const placeStyle of PLACE_STYLES) {
  test(`placeStyle ${placeStyle} draws every place in a color of its own; the + of an opening step takes its card's colour: an Open card the code flag colour, a terminal step the terminal colour`, { options: { placeStyle } }, async $ => {
    const ui = await $.ui.mount(stepsRow(SAMPLE, 'terminal') as never)
    const padded = placeStyle === 'chip' || placeStyle === 'tint'
    const nodes = await Promise.all(PLACE_NAMES.map(name => ui.findAll({ type: 'Text', text: new RegExp(padded ? `^ ${name} $` : `^${name}$`) })))
    for (const found of nodes) expect(found.length).toBeGreaterThan(0)
    const colors = nodes.map(found => new Set(found.map(node => (placeStyle === 'chip' ? node.props.backgroundColor : node.props.color))))
    for (const color of colors) expect(color.size).toBe(1)
    expect(new Set(colors.flatMap(color => [...color])).size).toBe(4)
    for (const node of nodes.flat()) {
      if (placeStyle === 'underline') expect([node.props.underline, node.props.backgroundColor]).toEqual([true, undefined])
      if (placeStyle === 'chip' || placeStyle === 'tint') expect(node.props.backgroundColor).toBeDefined()
      if (placeStyle === 'text') expect([node.props.bold, node.props.backgroundColor]).toEqual([true, undefined])
    }
    const pluses = await ui.findAll({ type: 'Text', text: /^\+$/ })
    const t = resolveStyle(DEFAULTS).theme
    expect(pluses.map(node => node.props.color)).toEqual([t.codeFlag, headingColor(t, 1), t.codeFlag])
    await ui.unmount()
  })
}

test('a drawn steps call with a tell step at a named place is refused, and its row falls back without throwing or drawing a step card', async ($, on) => {
  const input = { steps: [{ kind: 'tell', text: 'Seen it?', where: 'Shell #9' }] }
  expect(toolSteps(input, 'drawn')).toEqual({ ok: false, problems: ['steps[0] is a tell step in Shell #9: what the user tells you is typed here; give where "here"'] })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount(stepsRow(input, 'terminal') as never)
  expect(await ui.find({ type: 'Text', text: /^1$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^ ○ $/ })).toBeUndefined()
  await ui.unmount()
})

const problemPrompt = (on: Parameters<TestBody>[1], start: string) => {
  let draft = start
  const filled: { text: string; mode?: string; bold?: number }[] = []
  on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }) as never)
  on('prompt.fill', (_$, e) => {
    draft = e.text
    filled.push({ text: e.text, ...(e.mode ? { mode: e.mode } : {}), ...(e.decorations?.[0] ? { bold: e.decorations[0].end } : {}) })
    return { isFilled: true } as never
  })
  return filled
}

const LEAD_1 = 'Problem with step 2.1 of Test #2 (Do in Shell #2): '

const LEAD_2 = 'Problem with step 2.2 of Test #2 (Terminal in Shell #2): '

const LEAD_3 = 'Problem with step 2.3 of Test #2 (Claude Command in Session #2): '

const LEAD_5 = 'Problem with step 2.5 of Test #2 (Do in Shell #3): '

test('the problem lead names the step, its set by the title up to its colon, its kind and its place; a lead of the same set at the head of the draft is swapped, any other text kept', () => {
  expect(problemLead(SAMPLE, 2)).toBe(LEAD_3)
  expect(problemLead({ steps: SAMPLE.steps }, 2)).toBe('Problem with step 3 of the steps set (Claude Command in Session #2): ')
  expect(problemLead({ title: 'Setup', steps: SAMPLE.steps }, 6)).toBe('Problem with step 7 of Setup (Tell me in this session): ')
  expect(problemFill(SAMPLE, 4, `${LEAD_3}it hangs`)).toBe(`${LEAD_5}it hangs`)
  expect(problemFill(SAMPLE, 4, '2.3: it hangs')).toBe(`${LEAD_5}2.3: it hangs`)
  expect(problemFill(SAMPLE, 0, '')).toBe(LEAD_1)
  expect(() => problemLead(SAMPLE, 7)).toThrow('The steps set has no step 8')
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: every step is numbered with the set label, its badge line names its place, and a + beside the marker marks a step that opens one`, async $ => {
    const ui = await $.ui.mount(stepsRow(SAMPLE, surface) as never)
    for (const n of [1, 2, 3, 4, 5, 6, 7]) expect(await ui.find({ type: 'Text', text: new RegExp(`^2\\.${n}$`) })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^where$/ })).toBeUndefined()
    for (const name of PLACE_NAMES) expect(await ui.find({ type: 'Text', text: new RegExp(`^${name}$`) })).toBeTruthy()
    expect(await ui.findAll({ type: 'Text', text: /^\+$/ })).toHaveLength(3)
    expect(await ui.find({ type: 'Text', text: /, a terminal|a Claude session|another session/ })).toBeUndefined()
    await ui.unmount()
  })

  test(`${surface}: a command step is the hand-off card: its badge, prompt sign, explain and copy icons`, async $ => {
    const ui = await $.ui.mount(stepsRow(SAMPLE, surface) as never)
    expect(await ui.find({ type: 'Text', text: /^Claude Command$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^Terminal$/ })).toBeTruthy()
    expect(await ui.findAll({ type: 'Text', text: /^\$$/ })).toHaveLength(2)
    expect(await ui.find({ type: 'Text', text: /^❯$/ })).toBeTruthy()
    expect(await labelled(ui, 'explain /prismantis runtest v1 card')).toBeTruthy()
    expect(await labelled(ui, 'explain ls -laR /tmp/prismantis-runs/')).toBeTruthy()
    expect(await labelled(ui, 'run /prismantis runtest v1 card')).toBeUndefined()
    await ui.unmount()
  })

  test(`${surface}: each card sits in the reply text's column, the number before it, the two as wide as that text`, { options: { proseCap: true, proseWidth: '80' } }, async $ => {
    const ui = await $.ui.mount(stepsRow(SAMPLE, surface) as never)
    const boxes = await ui.findAll({ type: 'Box' })
    expect(boxes.some(box => box.props.paddingLeft === 2)).toBe(true)
    expect(boxes.filter(box => box.props.width === 80 - '2.1'.length - 2 && (box.props.borderStyle === 'round' || box.props.borderStyle === 'bold'))).toHaveLength(7)
    await ui.unmount()
  })

  test(`${surface}: the marker under a step number is a two-cell button and cycles not done, done, failed, not done`, async $ => {
    const ui = await $.ui.mount(stepsRow(SAMPLE, surface) as never)
    expect(await ui.findAll({ type: 'Text', text: /^○ $/ })).toHaveLength(7)
    expect(width((await ui.find({ key: 'st-1.status0' }))?.text ?? '')).toBe(2)
    await ui.press({ key: 'st-1.status0' })
    expect(await ui.findAll({ type: 'Text', text: /^✓ $/ })).toHaveLength(1)
    await ui.press({ key: 'st-1.status0' })
    expect(await ui.findAll({ type: 'Text', text: /^✗ $/ })).toHaveLength(1)
    expect(width((await ui.find({ key: 'st-1.status0' }))?.text ?? '')).toBe(2)
    await ui.press({ key: 'st-1.status0' })
    expect(await ui.findAll({ type: 'Text', text: /^○ $/ })).toHaveLength(7)
    await ui.unmount()
  })

  test(`${surface}: ✎ at each card's top-right is a two-cell button that puts the step's lead at the head of the prompt, keeping the draft after it`, async ($, on) => {
    const filled = problemPrompt(on, 'B2 was slow')
    const toasts = recordToasts(on)
    const ui = await $.ui.mount(stepsRow(SAMPLE, surface) as never)
    expect(await ui.findAll({ type: 'Text', text: /^✎ $/ })).toHaveLength(7)
    expect(width((await ui.find({ key: 'st-1.problem2' }))?.text ?? '')).toBe(2)
    await ui.press({ key: 'st-1.problem2' })
    await ui.press({ key: 'st-1.problem4' })
    expect(filled).toEqual([
      { text: `${LEAD_3}B2 was slow`, mode: 'replace', bold: LEAD_3.trimEnd().length },
      { text: `${LEAD_5}B2 was slow`, mode: 'replace', bold: LEAD_5.trimEnd().length },
    ])
    expect(toasts).toEqual(['Describe the problem with step 2.3 after its lead in the prompt, Enter sends it', 'Describe the problem with step 2.5 after its lead in the prompt, Enter sends it'])
    await ui.unmount()
  })

  test(`${surface}: marking a step ✗ fills the prompt as ✎ does; ✓ and ○ leave the prompt alone`, async ($, on) => {
    const filled = problemPrompt(on, '')
    const toasts = recordToasts(on)
    const ui = await $.ui.mount(stepsRow(SAMPLE, surface) as never)
    await ui.press({ key: 'st-1.status1' })
    expect(filled).toEqual([])
    await ui.press({ key: 'st-1.status1' })
    expect(filled).toEqual([{ text: LEAD_2, mode: 'replace', bold: LEAD_2.trimEnd().length }])
    expect(toasts).toEqual(['Describe the problem with step 2.2 after its lead in the prompt, Enter sends it'])
    await ui.press({ key: 'st-1.status1' })
    expect(filled).toHaveLength(1)
    await ui.unmount()
  })

  test(`${surface}: without a set label or title the problem lead names the step number and the steps set`, async ($, on) => {
    const filled = problemPrompt(on, '')
    recordToasts(on)
    const ui = await $.ui.mount(stepsRow({ steps: [{ kind: 'do', text: 'Open the pane', where: 'here' }, { kind: 'check', text: 'It opens', where: 'here' }] }, surface) as never)
    await ui.press({ key: 'st-1.problem1' })
    const lead = 'Problem with step 2 of the steps set (Check in this session): '
    expect(filled).toEqual([{ text: lead, mode: 'replace', bold: lead.trimEnd().length }])
    await ui.unmount()
  })

  test(`${surface}: an answer button puts the step's reply in the prompt, after what is typed`, async ($, on) => {
    const filled: { text: string; mode?: string }[] = []
    on('prompt.read', () => ({ value: { text: 'B2 was slow', cursor: 11 } }) as never)
    on('prompt.fill', (_$, e) => {
      filled.push({ text: e.text, ...(e.mode ? { mode: e.mode } : {}) })
      return { isFilled: true } as never
    })
    recordToasts(on)
    const ui = await $.ui.mount(stepsRow(SAMPLE, surface) as never)
    await ui.press({ key: 'st-1.answer6.0' })
    expect(filled).toEqual([{ text: '\n2.7: folder present', mode: 'append' }])
    await ui.unmount()
  })

  test(`${surface}: a command step copies its exact text; a Claude Code input for this session also runs`, async ($, on) => {
    const copies = recordCopies(on)
    recordToasts(on)
    const here = { label: 'A', steps: [{ kind: 'claude', text: '/reload-plugins', where: 'here' }] }
    const ui = await $.ui.mount(stepsRow(here, surface) as never)
    expect(await labelled(ui, 'run /reload-plugins')).toBeTruthy()
    await ui.press({ key: 'st-1.copy0' })
    expect(copies).toEqual(['/reload-plugins'])
    await ui.unmount()
  })
}

const glyphGaps = (row: string): number[] => {
  const at = [...row].flatMap((c, n) => (c === ' ' ? [] : [n]))
  return at.slice(1).map((n, k) => n - at[k]! - 1)
}

for (const cells of STEPS_MARKER_WIDTHS) {
  test(`stepsMarkerWidth ${cells}: the corner ✎ keeps the head icons' spacing, ? ⧉ ✎ equally apart on a command card, and sits in the same corner column on every card`, { options: { stepsProblem: 'corner', stepsMarkerWidth: cells } }, async $ => {
    const ui = await $.ui.mount(stepsRow(SAMPLE, 'terminal') as never)
    const text = async (key: string) => (await ui.find({ key }))?.text ?? ''
    const head = `${await text('st-1.ask2')}${await text('st-1.copy2')}${await text('st-1.corner2')}`
    expect(head).toBe(' ?  ⧉  ✎ ')
    expect(glyphGaps(head)).toEqual([2, 2])
    expect(await text('st-1.corner0')).toBe(' ✎ ')
    expect(width(await text('st-1.problem2'))).toBe(cells === 'three' ? 3 : cells === 'two' ? 2 : 1)
    await ui.unmount()
  })
}

const COLUMN: Record<StepsProblem, Record<StepsMarkerWidth, [number, number]>> = {
  beside: { three: [7, 7], two: [5, 5], one: [3, 3] },
  under: { three: [4, 4], two: [3, 3], one: [3, 3] },
  corner: { three: [4, 4], two: [3, 3], one: [3, 3] },
  onFail: { three: [4, 7], two: [3, 5], one: [3, 3] },
}

for (const problem of STEPS_PROBLEMS) {
  for (const cells of STEPS_MARKER_WIDTHS) {
    test(`stepsProblem ${problem}, stepsMarkerWidth ${cells}: the number column is as narrow as its marks allow, every card starts at one column, and ✎ fills the prompt`, { options: { proseCap: true, proseWidth: '80', stepsProblem: problem, stepsMarkerWidth: cells } }, async ($, on) => {
      const filled = problemPrompt(on, '')
      recordToasts(on)
      const ui = await $.ui.mount(stepsRow(SAMPLE, 'terminal') as never)
      const [before, after] = COLUMN[problem][cells]
      const problems = async () => (await Promise.all([0, 1, 2, 3, 4, 5, 6].map(i => ui.find({ key: `st-1.problem${i}` })))).filter(Boolean).length
      const cards = async () => (await ui.findAll({ type: 'Box' })).filter(box => box.props.borderStyle === 'round' || box.props.borderStyle === 'bold').map(box => box.props.width)
      expect(await cards()).toEqual(Array(7).fill(80 - before - 2))
      expect(width((await ui.find({ key: 'st-1.status0' }))?.text ?? '')).toBe(cells === 'three' ? 3 : cells === 'two' ? 2 : 1)
      expect(await problems()).toBe(problem === 'onFail' ? 0 : 7)
      await ui.press({ key: 'st-1.status2' })
      await ui.press({ key: 'st-1.status2' })
      expect(await cards()).toEqual(Array(7).fill(80 - after - 2))
      expect(await problems()).toBe(problem === 'onFail' ? 1 : 7)
      await ui.press({ key: 'st-1.problem2' })
      expect(filled.map(f => f.text)).toEqual([LEAD_3, LEAD_3])
      await ui.unmount()
    })
  }
}

for (const title of STEPS_TITLES) {
  test(`stepsTitle ${title} draws the set title above the cards`, { options: { stepsTitle: title } }, async $ => {
    const ui = await $.ui.mount(stepsRow(SAMPLE, 'terminal') as never)
    const color = headingColor(resolveStyle({ ...DEFAULTS, stepsTitle: title }).theme, 2)
    const named = await ui.find({ type: 'Text', text: /^Test #2: runner temp files/ })
    expect(named).toBeTruthy()
    const bands = (await ui.findAll({ type: 'Box' })).filter(box => box.props.backgroundColor !== undefined && box.props.width !== undefined)
    if (title === 'strip') expect(bands.map(box => box.props.backgroundColor)).toEqual([color])
    if (title === 'tint') expect(bands.map(box => box.props.backgroundColor)).toHaveLength(1)
    if (title === 'tint') expect(named?.props.color).toBe(color)
    if (title === 'rule') expect(await ui.find({ type: 'Text', text: /^─+$/ })).toBeTruthy()
    await ui.unmount()
  })
}

test("a place never takes a kind's colour: not the question, terminal, test, check, removed, accent, AskUserQuestion, agent or bg-run colour; a theme that leaves none fails loudly", () => {
  const places = Array.from({ length: 12 }, (_, n) => ({ kind: 'do' as const, text: 'go', where: `Shell #${n + 1}`, lines: [] }))
  for (const theme of PRESET_NAMES) {
    const style = resolveStyle({ ...DEFAULTS, theme })
    const t = style.theme
    const kinds = [t.accent ?? t.link, t.emphasis, headingColor(t, 1), headingColor(t, 2), t.diffAdded, t.diffRemoved, t.ask, t.agent, t.codeFlag, RUN_PURPLE].filter((c): c is string => c !== undefined).map(c => c.toLowerCase())
    const paint = paintPlaces(style, places, [])
    for (const e of places) expect([theme, kinds.includes(String(paint(e.where)).toLowerCase())]).toEqual([theme, false])
  }
  expect(() => resolveStyle({ ...DEFAULTS, theme: 'mono', emphasisColor: '#123456', codeStringColor: '#123456', pathColor: '#123456' })).toThrow('a theme must leave at least one place colour that no kind uses: set one of codeStringColor, pathColor')
})

test('a do step that opens a place takes no note or warning in a new call, but a stored call holding one still draws its Open card and its set still waits in the band', async $ => {
  const set = { title: 'Test #9: stored', label: '9.', steps: [{ kind: 'do', text: 'Open a new terminal tab', where: 'Shell #4', opens: { name: 'Shell #4', is: 'terminal' }, note: 'for the logs' }, { kind: 'tell', text: 'Seen it?', where: 'here' }] }
  const refused = toolSteps(set, NONE)
  expect(refused.ok).toBe(false)
  expect(JSON.stringify(refused)).toContain('opens a place, so it draws as an Open card of one row')
  expect(toolSteps(set, 'drawn').ok).toBe(true)
  const ui = await $.ui.mount(stepsRow(set, 'terminal') as never)
  expect(await ui.find({ type: 'Text', text: /^Open {2}$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /for the logs/ })).toBeUndefined()
  await ui.unmount()
  const messages: SessionMessage[] = [{ role: 'assistant', text: '', toolUses: [{ tool_use_id: 's9', tool: STEPS_TOOL, input: set }] }]
  expect(openTests(messages, STEPS_TOOL, []).map(item => item.id)).toEqual(['s9'])
})
