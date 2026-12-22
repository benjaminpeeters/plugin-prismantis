import type { On, SessionMessage } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { RAN_ROW } from '../hooks/open-items'
import { DRAFT_IN_BOX, filledMark, isOwnCommand, ownCommands, pendingFill } from '../hooks/own-run'
import { DECIDED } from '../hooks/trials'
import { keepRows, recordToasts } from './clipboard-env'
import { startSession } from './session'

const SURFACES = ['terminal', 'desktop'] as const

type Surface = (typeof SURFACES)[number]

const entry = (command: string) => ({ kind: 'claude', where: 'here', command, purpose: command })

const COMMANDS = ['/prismantis demo', '/release-notes', '/changelog', '/cost', '/prismantis setup'] as const

const [DEMO, NOTES, CHANGELOG, COST, SETUP] = COMMANDS.map((_, i) => `hh1.run${i}`) as [string, string, string, string, string]

const handed: SessionMessage[] = [
  { role: 'user', text: 'hand me the commands', toolUses: [] },
  { role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: COMMANDS.map(entry) } }] },
  { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 'h1', text: 'ok', isError: false }] },
]

const COMPOSER = { origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 120 } } as const

const start = async ($: Engine, on: On, draft = '', fills = { isFilled: true }) => {
  const { rows } = keepRows(on, handed, [], new Date(2026, 11, 21, 12, 0).getTime())
  mock.env(on, { SHELL: '/usr/bin/zsh', TMPDIR: '/tmp/t/', PATH: '/t/bin', HOME: '/home/u' })
  const ran: string[] = []
  on('command.run', (_$, e) => {
    ran.push(`/${e.command} ${e.args}`.trim())
    return { text: '' }
  })
  const filled: string[] = []
  on('prompt.read', () => ({ value: { text: draft, cursor: draft.length } }) as never)
  on('prompt.fill', (_$, e) => {
    filled.push(e.text)
    return fills as never
  })
  const toasts = recordToasts(on)
  await startSession($, on)
  return { rows, ran, filled, toasts }
}

const card = ($: Engine, surface: Surface) =>
  $.ui.mount({ plugin: 'prismantis', surface, component: 'ToolUse', props: { tool_use_id: 'h1', tool: HANDOFF_TOOL, input: { entries: COMMANDS.map(entry) }, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false }, viewport: { columns: 120, rows: 60 } })

const marks = async (ui: Awaited<ReturnType<typeof card>>) => (await ui.findAll({ type: 'Text', text: /^[✓✗]$/ })).map(t => t.text)

const ranItems = (rows: SessionMessage[]) => rows.filter(r => r.name === RAN_ROW).map(r => (r.data as { item: string }).item)

test('the ownrun trial is decided for fill, and own commands are /prismantis and, with release notes on, /release-notes and /changelog, read as the run Claude Code names', () => {
  expect(DECIDED.filter(d => d.feature === 'ownrun').map(d => [d.variable, d.pick, d.decided])).toEqual([['ownRun', 'fill', '2026-12-21']])
  expect([isOwnCommand('prismantis', false), isOwnCommand('release-notes', true), isOwnCommand('changelog', true), isOwnCommand('changelog', false), isOwnCommand('cost', true)]).toEqual([true, true, true, false, false])
  expect(pendingFill({ command: 'changelog', args: ' ' })).toEqual({ command: 'release-notes', args: '' })
  const demo = pendingFill({ command: 'prismantis', args: ' demo ' })
  const fills = { a: demo, b: demo }
  expect(filledMark(fills, 'prismantis', ' demo ')).toBe('b')
  expect(filledMark(fills, 'prismantis', 'theme')).toBeUndefined()
  const notes = { n: pendingFill({ command: 'release-notes', args: '' }), c: pendingFill({ command: 'changelog', args: '' }) }
  expect(filledMark(notes, 'changelog', ' ')).toBe('c')
  expect(filledMark({ n: notes.n }, 'changelog', '')).toBe('n')
  expect(filledMark({ c: notes.c }, 'release-notes', '')).toBe('c')
  expect(ownCommands(true)).toEqual(['prismantis', 'release-notes'])
  expect(ownCommands(false)).toEqual(['prismantis'])
})

for (const surface of SURFACES) {
  test(`${surface}: run on /prismantis demo with an empty box fills it, runs nothing and leaves the card unmarked; the typed run then marks it ✓ and closes its band row`, async ($, on) => {
    const { rows, ran, filled } = await start($, on)
    const ui = await card($, surface)
    await ui.press({ key: DEMO })
    expect(filled).toEqual(['/prismantis demo'])
    expect(ran).toEqual([])
    expect(await marks(ui)).toEqual([])
    expect(ranItems(rows)).toEqual([])
    expect((await $.command.run({ command: 'prismantis', args: 'demo', ...COMPOSER })).text).toContain('# prismantis')
    expect(await marks(ui)).toEqual(['✓'])
    expect(ranItems(rows)).toEqual(['h1.0'])
    await ui.unmount()
  })

  test(`${surface}: with a draft in the box, run fills nothing, says so and leaves the card unmarked`, async ($, on) => {
    const { filled, toasts, ran } = await start($, on, 'half a thought')
    const ui = await card($, surface)
    await ui.press({ key: DEMO })
    expect(filled).toEqual([])
    expect(ran).toEqual([])
    expect(toasts).toEqual([DRAFT_IN_BOX])
    expect(await marks(ui)).toEqual([])
    await ui.unmount()
  })

  test(`${surface}: a fill the prompt box refuses gives a toast and leaves the card unmarked`, async ($, on) => {
    const { toasts } = await start($, on, '', { isFilled: false })
    const ui = await card($, surface)
    await ui.press({ key: DEMO })
    expect(toasts).toEqual(['Could not put /prismantis demo in the prompt'])
    expect(await marks(ui)).toEqual([])
    await ui.unmount()
  })

  test(`${surface}: /cost still runs through Claude Code and marks ✓ at once`, async ($, on) => {
    const { ran, filled } = await start($, on)
    const ui = await card($, surface)
    await ui.press({ key: COST })
    expect(ran).toEqual(['/cost'])
    expect(filled).toEqual([])
    expect(await marks(ui)).toEqual(['✓'])
    await ui.unmount()
  })
}

test('with release notes on, /release-notes and /changelog fill the box, and a typed release-notes run marks the latest of them', async ($, on) => {
  on('fs.read', () => Promise.reject(new Error('no changelog')))
  const { ran, filled } = await start($, on)
  const ui = await card($, 'terminal')
  await ui.press({ key: NOTES })
  await ui.press({ key: CHANGELOG })
  expect(filled).toEqual(['/release-notes', '/changelog'])
  expect(ran).toEqual([])
  await $.command.run({ command: 'release-notes', args: '', ...COMPOSER })
  expect(await marks(ui)).toEqual(['✓'])
  await ui.unmount()
})

test('with release notes off, /release-notes and /changelog run through Claude Code', { options: { releaseNotes: false } }, async ($, on) => {
  const { ran, filled } = await start($, on)
  const ui = await card($, 'terminal')
  await ui.press({ key: NOTES })
  await ui.press({ key: CHANGELOG })
  expect(ran).toEqual(['/release-notes', '/changelog'])
  expect(filled).toEqual([])
  await ui.unmount()
})

test('a typed run that is not from the composer, or that differs from the fill, leaves the card unmarked', async ($, on) => {
  await start($, on)
  const ui = await card($, 'terminal')
  await ui.press({ key: DEMO })
  await $.command.run({ command: 'prismantis', args: 'demo', origin: { kind: 'plugin', name: 'other' } } as never)
  await $.command.run({ command: 'prismantis', args: 'demo-rtl', ...COMPOSER }).catch(() => undefined)
  expect(await marks(ui)).toEqual([])
  await ui.unmount()
})

test('a filled command whose typed answer throws marks the card ✗', async ($, on) => {
  await start($, on)
  const ui = await card($, 'terminal')
  await ui.press({ key: SETUP })
  await $.command.run({ command: 'prismantis', args: 'setup', ...COMPOSER }).catch(() => undefined)
  expect(await marks(ui)).toEqual(['✗'])
  await ui.unmount()
})
