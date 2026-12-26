import { expect, mock, test } from 'claude-code/testing'

import { foldedCommand } from '../hooks/cards'
import { explainPrompt, HANDOFF_FORMAT, HANDOFF_TOOL, handoffLast, handoffToolSpec, parseHandoff, toolHandoff } from '../hooks/handoff'
import { SHORT_LINE } from '../hooks/places'
import type { Places } from '../hooks/places'
import { parse } from '../hooks/markdown'
import { resolveStyle } from '../hooks/theme'
import { DEFAULTS } from './manifest-defaults'
import { labelled } from './buttons'
import { recordCopies, recordToasts } from './clipboard-env'

const hl = { numbers: false, paths: false }

const lines = (text: string) => text.split('\n')

test('a handoff block parses single-line and multi-line entries with their notes and expect line', () => {
  const handoff = parseHandoff(lines([
    'CLAUDE: /add-dir ~/repo/foo',
    '  # makes foo writable for this session',
    '  # Expect:  "Added ~/repo/foo"',
    '  # if it fails, the path is wrong',
    '',
    'CMD: |',
    '    cd ~/x',
    '    # a shell comment stays in the command',
    '    make install',
    '  # builds and installs x',
  ].join('\n')))
  expect(handoff).toEqual({
    ok: true,
    entries: [
      { source: 'block', key: 'CLAUDE', command: '/add-dir ~/repo/foo', notes: ['makes foo writable for this session', 'expect: "Added ~/repo/foo"', 'if it fails, the path is wrong'] },
      { source: 'block', key: 'CMD', command: 'cd ~/x\n# a shell comment stays in the command\nmake install', notes: ['builds and installs x'] },
    ],
  })
})

test('every malformed entry is a problem, never dropped silently', () => {
  const handoff = parseHandoff(lines([
    'CMD: /reload-plugins',
    '  # reloads',
    'SHELL: ls',
    'stray text',
    'CLAUDE: /login',
    'CMD: |',
    '  # nothing to run',
  ].join('\n')))
  expect(handoff).toEqual({
    ok: false,
    problems: [
      'line 3: unknown key SHELL: (use CLAUDE: or CMD:)',
      'line 4 is outside any entry: stray text',
      'CMD: /reload-plugins is a slash command: key it CLAUDE:',
      '/login has no # explanation',
      'CMD: | has no command lines indented 4 spaces',
    ],
    heads: ['CMD: /reload-plugins', 'CLAUDE: /login', 'CMD: |'],
  })
  expect(parseHandoff([])).toEqual({ ok: false, problems: ['no CLAUDE: or CMD: entry'], heads: [] })
})

test('a CLAUDE: entry that is not one line starting with / is a problem of the block, naming the fix', () => {
  expect(parseHandoff(['CLAUDE: ! xdg-open /home/me/papers/a-long-name.pdf', '  # opens the paper'])).toEqual({
    ok: false,
    problems: ['CLAUDE: ! xdg-open /home/me/papers/a-long-name.pdf is a shell command, not a Claude Code input: drop the ! and put it in a CMD: entry (or the handoff tool with kind terminal)'],
    heads: ['CLAUDE: ! xdg-open /home/me/papers/a-long-name.pdf'],
  })
  expect(parseHandoff(['CLAUDE: reload the plugins', '  # loads them'])).toEqual({
    ok: false,
    problems: ['CLAUDE: reload the plugins is not a Claude Code input: it must start with / (a shell command is keyed CMD:)'],
    heads: ['CLAUDE: reload the plugins'],
  })
  expect(parseHandoff(['CLAUDE: |', '    /compact', '    /config', '  # two inputs'])).toEqual({
    ok: false,
    problems: ['CLAUDE: /compact is more than one line: a Claude Code input is one line starting with /'],
    heads: ['CLAUDE: |'],
  })
  expect(parseHandoff(['CLAUDE:', '  # nothing'])).toEqual({ ok: false, problems: ['CLAUDE: has no command'], heads: ['CLAUDE:'] })
})

test('a terminal command that opens with an absolute path is not a slash command', () => {
  expect(parseHandoff(['CMD: /usr/bin/env python3 x.py', '  # runs x']).ok).toBe(true)
  expect(parseHandoff(['CMD: /opt/x/install.sh', '  # installs x']).ok).toBe(true)
  expect(parseHandoff(['CMD: /reload-plugins\tnow', '  # reloads']).ok).toBe(false)
})

test('handoff blocks move after the last other block, merged into one', () => {
  const blocks = parse('```handoff\nCMD: ls\n  # lists\n```\n\nText.\n\n```handoff\nCLAUDE: /login\n  # logs in\n```\n\nMore.', hl)
  const moved = handoffLast(blocks)
  expect(moved.map(b => b.kind)).toEqual(['paragraph', 'paragraph', 'code'])
  const last = moved[moved.length - 1]!
  expect(last.kind === 'code' ? last.lines : []).toEqual(['CMD: ls', '  # lists', '', 'CLAUDE: /login', '  # logs in'])
  const alone = parse('Text.\n\n```handoff\nCMD: ls\n  # lists\n```', hl)
  expect(handoffLast(alone)).toBe(alone)
})

const reply = [
  '```handoff',
  'CMD: sudo apt install gum',
  '  # installs gum',
  '  # expect: gum --version prints a version',
  '```',
  '',
  'Done with the edit.',
  '',
  '```handoff',
  'CLAUDE: /reload-plugins',
  '  # loads the change',
  'CMD: ls -la ~/x',
  '  # lists x',
  '```',
].join('\n')

const mount = () => ({
  plugin: 'prismantis',
  component: 'AssistantMessage' as const,
  props: { text: reply, isFirstOfReply: true },
  viewport: { columns: 100, rows: 40 },
  surface: 'terminal' as const,
})

test('a reply draws one hand-off card at its end, its entries in the order written, each with its own copy icon', { options: { copyIcon: '' } }, async ($, on) => {
  const copies = recordCopies(on)
  recordToasts(on)
  const ui = await $.ui.mount(mount())
  const texts = (await ui.findAll({ type: 'Text' })).map(node => node.text)
  const at = (pattern: RegExp) => texts.findIndex(text => pattern.test(text ?? ''))
  expect(at(/^Terminal$/)).toBeGreaterThan(at(/^Done with the edit\.$/))
  expect(at(/^Terminal$/)).toBeLessThan(at(/^Claude Command$/))
  expect(at(/^For you to run$/)).toBe(-1)
  expect(at(/^expect$/)).toBeGreaterThan(-1)
  expect(at(/^gum --version prints a version$/)).toBeGreaterThan(at(/^expect$/))
  expect(texts.some(text => /✗ handoff/.test(text ?? ''))).toBe(false)
  const icons = (await ui.findAll({ type: 'Button' })).filter(button => button.props.label === 'copy')
  expect(icons).toHaveLength(3)
  expect(icons.every(button => button.props.plain && button.text === '  ')).toBe(true)
  expect((await ui.findAll({ type: 'Button' })).map(button => button.props.label)).not.toContain('⧉ source')
  await ui.press({ key: 'b1.copy0' })
  await ui.press({ key: 'b1.copy1' })
  expect(copies).toEqual(['sudo apt install gum', '/reload-plugins'])
  await ui.press({ key: 'b1.all' })
  expect(copies.at(-1)).toBe('sudo apt install gum\n/reload-plugins\nls -la ~/x')
  await ui.unmount()
})

test('a slash command entry has a run mark that runs it in the session; a terminal command has none while every runner is switched off', { options: { handoffRunPane: false, handoffRunWindow: false, handoffRunBackground: false } }, async ($, on) => {
  const ran: { command: string; args: string }[] = []
  on('command.run', (_$, e) => {
    ran.push({ command: e.command, args: e.args })
    return { text: '' }
  })
  const text = '```handoff\nCLAUDE: /plugin marketplace remove claude-plugin-meta\n  # drops the old record\nCMD: sudo apt install gum\n  # installs gum\n```'
  const ui = await $.ui.mount({ ...mount(), props: { text, isFirstOfReply: true } })
  const marks = (await ui.findAll({ type: 'Button' })).filter(button => String(button.props.label).startsWith('run '))
  expect(marks.map(button => button.props.label)).toEqual(['run /plugin marketplace remove claude-plugin-meta'])
  expect(marks[0]!.text).toBe(' ▷ ')
  await ui.press({ key: 'b0.run0' })
  expect(ran).toEqual([{ command: 'plugin', args: 'marketplace remove claude-plugin-meta' }])
  await ui.unmount()
})

test('runIcon replaces the run mark\'s glyph, padded to three cells like the copy icon', { options: { runIcon: '»' } }, async $ => {
  const text = '```handoff\nCLAUDE: /reload-plugins\n  # reloads the plugins\n```'
  const ui = await $.ui.mount({ ...mount(), props: { text, isFirstOfReply: true } })
  expect((await labelled(ui, 'run /reload-plugins'))?.text).toBe(' » ')
  await ui.unmount()
})

test('with handoffRefused full, a block with any problem is not drawn as a card: it stays code, under a red note pointing to the format', { options: { handoffRefused: 'full' } }, async ($, on) => {
  recordCopies(on)
  const broken = '```handoff\n/plugin marketplace remove claude-plugin-meta\n/reload-plugins\n```'
  const ui = await $.ui.mount({ ...mount(), props: { text: broken, isFirstOfReply: true } })
  expect(await ui.find({ type: 'Text', text: /^Claude Command$/ })).toBeUndefined()
  const note = await ui.find({ type: 'Text', text: /✗ handoff: line 1 is outside any entry: \/plugin marketplace remove claude-plugin-meta/ })
  expect(note?.text).toContain(`✗ handoff: not drawn as a card; ${HANDOFF_FORMAT}`)
  expect(await ui.find({ type: 'Text', text: /\/reload-plugins/ })).toBeTruthy()
  expect((await ui.findAll({ type: 'Button' })).map(button => button.props.label)).toContain('⧉ copy')
  await ui.unmount()
})

type DrawnNode = { hover?: { scope?: string }; children?: unknown[] }

const hoverScopes = (node: DrawnNode): string[] => [
  ...(node.hover?.scope ? [node.hover.scope] : []),
  ...(node.children ?? []).flatMap(child => (child && typeof child === 'object' ? hoverScopes(child as DrawnNode) : [])),
]

const REFUSED = '```handoff\nCLAUDE: ! xdg-open /tmp/x.pdf\n  # opens the PDF\n```'

const REFUSED_PROBLEM = 'CLAUDE: ! xdg-open /tmp/x.pdf is a shell command, not a Claude Code input: drop the ! and put it in a CMD: entry (or the handoff tool with kind terminal)'

const REFUSED_FULL = `✗ handoff: ${REFUSED_PROBLEM}\n✗ handoff: not drawn as a card; ${HANDOFF_FORMAT}`

test('handoffRefused takes count, full, problem or entries, and fails loudly on anything else, naming the option', () => {
  expect(resolveStyle(DEFAULTS).handoffRefused).toBe('count')
  for (const value of ['count', 'full', 'problem', 'entries']) expect(resolveStyle({ ...DEFAULTS, handoffRefused: value }).handoffRefused).toBe(value)
  for (const value of ['', 'disclosure', 'Count', true]) expect(() => resolveStyle({ ...DEFAULTS, handoffRefused: value })).toThrow(/handoffRefused must be one of count, full, problem, entries/)
})

for (const [value, line] of [['count', /^✗ handoff block not drawn as a card · 1 problem$/], ['problem', new RegExp(`^✗ ${REFUSED_PROBLEM.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)], ['entries', /^✗ not drawn as a card: CLAUDE: ! xdg-open \/tmp\/x\.pdf$/]] as const) {
  test(`handoffRefused ${value} folds a refused block to one red line whose show button opens the full drawing and hide closes it, per reply`, { options: { handoffRefused: value } }, async $ => {
    const ui = await $.ui.mount({ ...mount(), requestId: 'r1', props: { text: REFUSED, isFirstOfReply: true } })
    const other = await $.ui.mount({ ...mount(), requestId: 'r2', props: { text: REFUSED, isFirstOfReply: true } })
    expect((await ui.find({ type: 'Text', text: line }))?.props.wrap).toBe('truncate-end')
    expect(await ui.find({ type: 'Text', text: REFUSED_FULL })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /# opens the PDF/ })).toBeUndefined()
    await ui.press({ key: 'refusedfold' })
    expect(await ui.find({ type: 'Text', text: REFUSED_FULL })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /# opens the PDF/ })).toBeTruthy()
    expect(await labelled(ui, 'hide')).toBeTruthy()
    expect(await other.find({ type: 'Text', text: /# opens the PDF/ })).toBeUndefined()
    await ui.press({ key: 'refusedfold' })
    expect(await ui.find({ type: 'Text', text: /# opens the PDF/ })).toBeUndefined()
    await other.unmount()
    await ui.unmount()
  })
}

test('handoffRefused entries names only the CLAUDE: and CMD: lines of a block, not its stray lines, and the count when it has none', { options: { handoffRefused: 'entries' } }, async $ => {
  const stray = '```handoff\nstray words\nCLAUDE: ! xdg-open /tmp/x.pdf\n  # opens the PDF\n```'
  const ui = await $.ui.mount({ ...mount(), props: { text: stray, isFirstOfReply: true } })
  expect(await ui.find({ type: 'Text', text: /^✗ not drawn as a card: CLAUDE: ! xdg-open \/tmp\/x\.pdf$/ })).toBeTruthy()
  await ui.unmount()
  const none = await $.ui.mount({ ...mount(), props: { text: '```handoff\nonly words\n```', isFirstOfReply: true } })
  expect(await none.find({ type: 'Text', text: /^✗ handoff block not drawn as a card · 1 problem$/ })).toBeTruthy()
  await none.unmount()
})

test('with hover copy buttons, an opened refused block in each of two replies gets a copy scope of its own', { options: { copyButtonStyle: 'hover' } }, async $ => {
  const scopes = async (requestId: string): Promise<string[]> => {
    const ui = await $.ui.mount({ ...mount(), requestId, props: { text: REFUSED, isFirstOfReply: true } })
    await ui.press({ key: 'refusedfold' })
    const found = hoverScopes((await ui.drawn()) as DrawnNode).filter(scope => scope.startsWith('copy:'))
    await ui.unmount()
    return found
  }
  const first = await scopes('r1')
  const second = await scopes('r2')
  expect(first.length).toBeGreaterThan(0)
  expect(first.every(scope => scope.includes('.refused:'))).toBe(true)
  expect(first.filter(scope => second.includes(scope))).toEqual([])
})

test('a refused block opened under a folded reply stays open when the reply fold opens, and the reverse', { options: { replyFold: '5', replyFoldTail: '2' } }, async $ => {
  const long = [...Array.from({ length: 20 }, (_, i) => `Paragraph ${i + 1}.`), REFUSED].join('\n\n')
  const ui = await $.ui.mount({ ...mount(), requestId: 'long', props: { text: long, isFirstOfReply: true } })
  expect(await labelled(ui, 'show')).toBeTruthy()
  await ui.press({ key: 'refusedfold' })
  expect(await ui.find({ type: 'Text', text: /# opens the PDF/ })).toBeTruthy()
  await ui.press({ key: 'replyfold' })
  expect(await ui.find({ type: 'Text', text: /^Paragraph 10\.$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /# opens the PDF/ })).toBeTruthy()
  await ui.press({ key: 'refusedfold' })
  await ui.press({ key: 'replyfold' })
  expect(await ui.find({ type: 'Text', text: /# opens the PDF/ })).toBeUndefined()
  await ui.unmount()
})

test('handoffRefused full draws a refused block whole, a red line per problem, one naming the format, then the block as code, with no button', { options: { handoffRefused: 'full' } }, async $ => {
  const ui = await $.ui.mount({ ...mount(), props: { text: REFUSED, isFirstOfReply: true } })
  expect(await ui.find({ type: 'Text', text: REFUSED_FULL })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /# opens the PDF/ })).toBeTruthy()
  expect(await labelled(ui, 'show')).toBeUndefined()
  await ui.unmount()
})

test('one bad entry rejects the whole card, valid entries included', { options: { handoffRefused: 'full' } }, async $ => {
  const mixed = '```handoff\nCLAUDE: /reload-plugins\n  # loads the change\nCMD: /add-dir ~/x\n  # miskeyed\n```'
  const ui = await $.ui.mount({ ...mount(), props: { text: mixed, isFirstOfReply: true } })
  expect(await ui.find({ type: 'Text', text: /^Claude Command$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /✗ handoff: CMD: \/add-dir ~\/x is a slash command: key it CLAUDE:/ })).toBeTruthy()
  await ui.unmount()
})

test('in a narrow window the card fits it and its notes wrap in the text column, under themselves', async $ => {
  const long = 'loads the new prismantis code (hand-off cards, heading colors) and display-hint, then redraws every reply'
  const text = ['```handoff', 'CLAUDE: /reload-plugins', `  # ${long}`, '```'].join('\n')
  const ui = await $.ui.mount({ ...mount(), props: { text, isFirstOfReply: true }, viewport: { columns: 60, rows: 40 } })
  const card = (await ui.findAll({ type: 'Box' })).find(box => box.props.borderStyle === 'round')
  expect(card?.props.width).toBeLessThanOrEqual(58)
  const note = await ui.find({ type: 'Text', text: long })
  expect(note?.props.wrap).toBe('wrap')
  await ui.unmount()
})

test('a short card stays as narrow as its content', async $ => {
  const text = ['```handoff', 'CLAUDE: /login', '  # logs in', '```'].join('\n')
  const ui = await $.ui.mount({ ...mount(), props: { text, isFirstOfReply: true }, viewport: { columns: 200, rows: 40 } })
  const card = (await ui.findAll({ type: 'Box' })).find(box => box.props.borderStyle === 'round')
  expect(card?.props.width).toBeLessThan(50)
  await ui.unmount()
})

test('hover copy buttons still leave each hand-off entry its own visible copy button', { options: { copyButtonStyle: 'hover' } }, async $ => {
  const ui = await $.ui.mount(mount())
  expect((await ui.findAll({ type: 'Button' })).filter(button => button.props.label === 'copy')).toHaveLength(3)
  await ui.unmount()
})

test('handoff off leaves hand-off blocks as code where they were written', { options: { handoff: false } }, async $ => {
  const ui = await $.ui.mount(mount())
  expect(await ui.find({ type: 'Text', text: /^Claude Command$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /handoff/ })).toBeTruthy()
  await ui.unmount()
})

const RELOAD = { command: '/reload-plugins', kind: 'claude', where: 'here', purpose: 'loads the edited note', expect: 'display-hint reloads', failure: 'the plugin has an error; check /plugin' }

const INSTALL = { command: 'sudo apt install gum', kind: 'terminal', where: 'Install shell', opens: { name: 'Install shell', is: 'terminal' }, purpose: 'installs gum' }

const NONE: Places = new Map()

const EARLIER: Places = new Map([['Test B session', 'claude'], ['Test B shell', 'terminal']])

const read = (input: unknown, earlier: Places = NONE) => toolHandoff(input, earlier)

const problemsOf = (input: unknown, earlier: Places = NONE): string => {
  const found = read(input, earlier)
  return found.ok ? '' : found.problems.join('\n')
}

const OPENS = { name: 'Install shell', is: 'terminal' }

const STEPS_SENTENCE = 'call the steps tool instead'

for (const steps of [true, false]) {
  test(`with steps ${steps ? 'on' : 'off'}, the handoff tool ${steps ? 'points' : 'does not point'} at the steps tool, which is ${steps ? '' : 'not '}registered`, { options: { steps } }, async ($, on) => {
    const registered: { name: string; description: string }[] = []
    on('tool.register', (_$, e) => {
      registered.push({ name: e.name, description: e.description })
      return { value: { tool: `mcp__prismantis__${e.name}` } }
    })
    mock.env(on, {})
    on('session.messages', () => ({ value: [] }))
    on('session.start', () => ({ cwd: '/tmp' }))
    await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
    expect(registered.map(r => r.name)).toEqual(steps ? ['handoff', 'steps', 'answer', 'resolve', 'remind'] : ['handoff', 'answer', 'resolve', 'remind'])
    expect(registered[0]!.description.includes(STEPS_SENTENCE)).toBe(steps)
    expect(handoffToolSpec({ steps }).description.includes(STEPS_SENTENCE)).toBe(steps)
  })
}

test('the handoff tool takes Claude Code inputs with their purpose, where, and expect, failure, warning and details when given', () => {
  expect(read({ entries: [RELOAD, { command: '/login', kind: 'claude', where: 'Test B session', purpose: 'signs you in', warning: 'it opens a browser', details: 'A browser opens.\nSign in there.' }] }, EARLIER)).toEqual({
    ok: true,
    entries: [
      { source: 'tool', key: 'CLAUDE', command: '/reload-plugins', fields: { why: 'loads the edited note', expect: 'display-hint reloads', failure: 'the plugin has an error; check /plugin' }, where: 'here' },
      { source: 'tool', key: 'CLAUDE', command: '/login', fields: { why: 'signs you in', warning: 'it opens a browser', details: 'A browser opens.\nSign in there.' }, where: 'Test B session' },
    ],
  })
})

test('every entry says where it happens: a vague place, or one nothing opened, is refused', () => {
  for (const where of ['other', 'another session', 'a new session', 'the other tab']) expect(problemsOf({ entries: [{ ...RELOAD, where }] })).toMatch(/does not say which place: give its name/)
  expect(problemsOf({ entries: [{ ...RELOAD, where: 'Test A session' }] })).toMatch(/entries\[0\]\.where "Test A session" is a place nothing opened/)
  expect(read({ entries: [{ ...RELOAD, where: 'Test B session' }] }, EARLIER).ok).toBe(true)
  const { where: _, ...nowhere } = RELOAD
  expect(problemsOf({ entries: [nowhere] })).toMatch(/entries\[0\]\.where is missing: every card says where it happens/)
})

test('a terminal command runs in a terminal: one it opens itself, or one opened before; never here', () => {
  expect(read({ entries: [INSTALL] }).ok).toBe(true)
  expect(read({ entries: [{ ...INSTALL, opens: undefined, where: 'Test B shell' }] }, EARLIER).ok).toBe(true)
  expect(problemsOf({ entries: [{ ...INSTALL, opens: undefined, where: 'here' }] })).toMatch(/entries\[0\] is a terminal command in this session: a terminal command runs in a terminal/)
  expect(problemsOf({ entries: [{ ...INSTALL, opens: undefined, where: 'Test B session' }] }, EARLIER)).toMatch(/is a terminal command in Test B session, a Claude session/)
  expect(problemsOf({ entries: [{ ...RELOAD, where: 'Test B shell' }] }, EARLIER)).toMatch(/is a Claude Code input in Test B shell, a terminal/)
})

test('a lone terminal command may run in any terminal, with no name; a second one in the same call, or one that opens a place, is refused', () => {
  const any = { command: 'sudo apt install gum', kind: 'terminal', where: 'any terminal', purpose: 'installs gum' }
  expect(read({ entries: [any, RELOAD] })).toEqual({
    ok: true,
    entries: [
      { source: 'tool', key: 'CMD', command: 'sudo apt install gum', fields: { why: 'installs gum' }, where: 'any terminal' },
      { source: 'tool', key: 'CLAUDE', command: '/reload-plugins', fields: { why: 'loads the edited note', expect: 'display-hint reloads', failure: 'the plugin has an error; check /plugin' }, where: 'here' },
    ],
  })
  expect(problemsOf({ entries: [any, { ...any, command: 'gum --version' }] })).toBe('entries[1].where "any terminal" is only for a lone terminal command, not a second command in the same unnamed tab: name the terminal (opens on the card that brings it up) and use that name')
  expect(problemsOf({ entries: [{ ...any, opens: { name: 'Gum session', is: 'claude' } }] })).toMatch(/entries\[0\] runs in "any terminal" but opens a place/)
  expect(problemsOf({ entries: [{ ...RELOAD, where: 'any terminal' }] })).toMatch(/entries\[0\]\.where "any terminal" is only for a terminal command/)
  expect(problemsOf({ entries: [{ ...INSTALL, opens: { name: 'any terminal', is: 'terminal' }, where: 'any terminal' }] })).toMatch(/opens\.name "any terminal" does not tell places apart/)
})

test('a place an entry opens can be used by the entries after it in the same call', () => {
  const later = { command: 'gum --version', kind: 'terminal', where: 'Install shell', purpose: 'checks it' }
  expect(read({ entries: [INSTALL, later] }).ok).toBe(true)
  expect(problemsOf({ entries: [later, INSTALL] })).toMatch(/entries\[0\]\.where "Install shell" is a place nothing opened/)
})

test('the handoff tool takes terminal commands, several lines included, in the written order', () => {
  const heredoc = "cat > ~/.config/gum.toml <<'END'\ntheme = dark\nEND"
  expect(read({ entries: [INSTALL, RELOAD, { command: heredoc, kind: 'terminal', where: 'Install shell', purpose: 'writes the gum config', expect: 'no output' }] })).toEqual({
    ok: true,
    entries: [
      { source: 'tool', key: 'CMD', command: 'sudo apt install gum', fields: { why: 'installs gum' }, where: 'Install shell', opens: OPENS },
      { source: 'tool', key: 'CLAUDE', command: '/reload-plugins', fields: { why: 'loads the edited note', expect: 'display-hint reloads', failure: 'the plugin has an error; check /plugin' }, where: 'here' },
      { source: 'tool', key: 'CMD', command: heredoc, fields: { why: 'writes the gum config', expect: 'no output' }, where: 'Install shell' },
    ],
  })
})

test('the handoff tool names every problem of its input, never drops an entry silently', () => {
  expect(read({})).toEqual({ ok: false, problems: ['entries must be a non-empty array'] })
  expect(read({ entries: [] })).toEqual({ ok: false, problems: ['entries must be a non-empty array'] })
  expect(read({ entries: [{ ...RELOAD, command: 'sudo apt install gum' }, { command: '/login', why: 'x', expect: 3, where: 'here' }, 'x', { ...RELOAD, where: 'other' }] })).toEqual({
    ok: false,
    problems: [
      'entries[0].command sudo apt install gum is not a Claude Code input: it must start with / (a shell command takes kind terminal)',
      'entries[1].why is not a field (use command, kind, where, opens, purpose, expect, failure, warning, details)',
      'entries[1].kind is missing or empty',
      'entries[1].purpose is missing or empty',
      'entries[1].expect is not text',
      'entries[2] is not an object',
      'entries[3].where "other" does not say which place: give its name, such as "Session #2", or "here" for this session',
    ],
  })
  expect(read({ entries: [{ ...RELOAD, command: '/a\n/b' }] })).toEqual({ ok: false, problems: ['entries[0].command /a is more than one line: a Claude Code input is one line starting with /'] })
})

test('the handoff tool refuses a ! shell command of kind claude, naming kind terminal', () => {
  expect(read({ entries: [{ ...RELOAD, command: '! xdg-open /tmp/x.pdf' }] })).toEqual({
    ok: false,
    problems: ['entries[0].command ! xdg-open /tmp/x.pdf is a shell command, not a Claude Code input: drop the ! and give it kind terminal'],
  })
})

test('kind decides which command an entry takes', () => {
  expect(read({ entries: [{ ...INSTALL, command: '/reload-plugins' }, { ...INSTALL, opens: undefined, kind: 'shell' }] }, EARLIER)).toEqual({
    ok: false,
    problems: [
      'entries[0].command /reload-plugins is a Claude Code input: give it kind claude',
      'entries[1].kind shell is not one of claude, terminal',
    ],
  })
})

test('a terminal command keeps its indentation and inner lines, only blank lines around it go; a Claude Code input is trimmed', () => {
  const found = read({ entries: [{ ...INSTALL, command: '\n  cd ~/repo\n\n  make install  \n\n' }, { ...RELOAD, command: ' /reload-plugins ' }] })
  expect(found.ok && found.entries.map(e => e.command)).toEqual(['  cd ~/repo\n\n  make install  ', '/reload-plugins'])
  expect(read({ entries: [{ ...INSTALL, command: ' /reload-plugins\n' }] })).toEqual({
    ok: false,
    problems: ['entries[0].command /reload-plugins is a Claude Code input: give it kind claude'],
  })
})

test(`purpose, expect, failure and warning are refused past ${SHORT_LINE} characters or one line, pointing at details`, () => {
  const long = 'x'.repeat(SHORT_LINE + 1)
  expect(read({ entries: [{ ...RELOAD, purpose: 'x'.repeat(SHORT_LINE) }] }).ok).toBe(true)
  expect(read({ entries: [{ ...RELOAD, purpose: long, failure: 'two\nlines', warning: long }] })).toEqual({
    ok: false,
    problems: [
      `entries[0].purpose has ${SHORT_LINE + 1} characters, over ${SHORT_LINE}: shorten it, put the rest in details`,
      'entries[0].failure is more than one line: keep it to one, put the rest in details',
      `entries[0].warning has ${SHORT_LINE + 1} characters, over ${SHORT_LINE}: shorten it, put the rest in details`,
    ],
  })
  expect(read({ entries: [{ ...RELOAD, details: 'y'.repeat(500) }] }).ok).toBe(true)
})

test('a handoff tool call is answered by prismantis, checking places against earlier calls; a bad one is refused with what to fix', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 4, 16, 0).getTime() })
  on('session.messages', () => ({ value: [{ role: 'assistant', text: '', toolUses: [{ tool_use_id: 'h-0', tool: HANDOFF_TOOL, input: { entries: [INSTALL] } }] }] }) as never)
  const done = await $.tool.call({ tool: HANDOFF_TOOL, tool_use_id: 'h-1', entries: [RELOAD, { ...INSTALL, opens: undefined }] } as never)
  expect(done.deny).toBeUndefined()
  expect(String(done.result)).toMatch(/Do not repeat the command/)
  const refused = await $.tool.call({ tool: HANDOFF_TOOL, tool_use_id: 'h-2', entries: [{ ...RELOAD, command: 'ls' }] } as never)
  expect(refused.deny).toMatch(/^handoff: entries\[0\]\.command ls is not a Claude Code input/)
  expect(refused.deny).toMatch(/call it again with the problems fixed/)
})

test('a handoff tool call is served at tool.run, after the permission check: a refusal there means no card is answered', async ($, on) => {
  mock.clock(on, { now: new Date(2026, 11, 4, 16, 0).getTime() })
  on('session.messages', () => ({ value: [] }) as never)
  on('tool.check', { tool: HANDOFF_TOOL }, () => ({ decision: 'deny', reason: 'not now' }))
  const refused = await $.tool.call({ tool: HANDOFF_TOOL, tool_use_id: 'h-9', entries: [RELOAD] } as never)
  expect(refused.deny).toBeUndefined()
  expect(refused.result).toMatch(/not now/)
  expect(refused.result).not.toMatch(/Shown to the user/)
})

type RowAsk = { surface?: 'terminal' | 'desktop'; id?: string; component?: 'ToolUse' | 'ToolResult'; isErrored?: boolean }

const handoffRow = (input: unknown, { surface = 'terminal', id = 'h-1', component = 'ToolUse', isErrored = false }: RowAsk = {}) => ({
  plugin: 'prismantis',
  surface,
  viewport: { columns: 100, rows: 40 },
  component,
  props: { tool_use_id: id, tool: HANDOFF_TOOL, input, output: 'ok', isRunning: false, isErrored, isInterrupted: false },
})

for (const surface of ['terminal', 'desktop'] as const) {
  const row = (input: unknown, component: 'ToolUse' | 'ToolResult' = 'ToolUse', isErrored = false) => handoffRow(input, { surface, component, isErrored })

  test(`${surface}: a handoff tool call draws the card where it was called, with its run and copy marks`, async ($, on) => {
    const ran: { command: string; args: string }[] = []
    on('command.run', (_$, e) => {
      ran.push({ command: e.command, args: e.args })
      return { text: '' }
    })
    const copies = recordCopies(on)
    recordToasts(on)
    const ui = await $.ui.mount(row({ entries: [RELOAD] }) as never)
    expect(await ui.find({ type: 'Text', text: /^Claude Command$/ })).toBeTruthy()
    for (const label of ['why', 'expect', 'error']) expect(await ui.find({ type: 'Text', text: new RegExp(`^${label}$`) })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^display-hint reloads$/ })).toBeTruthy()
    await ui.press({ key: 'hh-1.run0' })
    expect(ran).toEqual([{ command: 'reload-plugins', args: '' }])
    await ui.press({ key: 'hh-1.copy0' })
    expect(copies).toEqual(['/reload-plugins'])
    await ui.unmount()
  })

  test(`${surface}: details stay folded under show details until pressed, then wrap in full with hide details`, async $ => {
    const details = 'A note a SessionStart hook adds is read only at startup, after /clear and after compaction.'
    const ui = await $.ui.mount(row({ entries: [{ ...RELOAD, details }] }) as never)
    expect(await ui.find({ type: 'Text', text: details })).toBeUndefined()
    expect(await labelled(ui, 'show details')).toBeTruthy()
    await ui.press({ key: 'hh-1.0.fold' })
    const opened = await ui.find({ type: 'Text', text: details })
    expect(opened?.props.wrap).toBe('wrap')
    expect(await labelled(ui, 'hide details')).toBeTruthy()
    await ui.unmount()
  })

  test(`${surface}: the handoff tool's result row draws nothing; a refused call keeps Claude Code's row`, async ($, on) => {
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)
      return <Text>engine</Text>
    })
    const result = await $.ui.mount(row({ entries: [RELOAD] }, 'ToolResult') as never)
    expect(await result.find({ type: 'Text', text: /^engine$/ })).toBeUndefined()
    await result.unmount()
    const refused = await $.ui.mount(row({ entries: [{ ...RELOAD, command: 'ls' }] }, 'ToolUse', true) as never)
    expect(await refused.find({ type: 'Text', text: /^Claude Command$/ })).toBeUndefined()
    await refused.unmount()
  })

  test(`${surface}: ▷ puts a ✓ beside itself once the command ran, a ✗ and a toast when it could not run`, async ($, on) => {
    let refuse = false
    on('command.run', () => (refuse ? Promise.reject(new Error('session busy')) : { text: '' }))
    const toasts = recordToasts(on)
    const ui = await $.ui.mount(row({ entries: [RELOAD, { ...RELOAD, command: '/login' }] }) as never)
    expect(await ui.find({ type: 'Text', text: /^✓$/ })).toBeUndefined()
    await ui.press({ key: 'hh-1.run0' })
    expect(await ui.find({ type: 'Text', text: /^✓$/ })).toBeTruthy()
    expect(await labelled(ui, 'run /reload-plugins')).toBeTruthy()
    refuse = true
    await ui.press({ key: 'hh-1.run1' })
    expect(await ui.find({ type: 'Text', text: /^✗$/ })).toBeTruthy()
    expect(toasts.at(-1)).toMatch(/^Could not run \/login: \S/)
    await ui.unmount()
  })

  test(`${surface}: ? sends a prompt asking Claude to explain the command`, async ($, on) => {
    const sent: string[] = []
    on('prompt.submit', (_, e) => {
      sent.push(e.text)
      return { text: e.text }
    })
    recordToasts(on)
    const ui = await $.ui.mount(row({ entries: [RELOAD] }) as never)
    expect(await labelled(ui, 'explain /reload-plugins')).toBeTruthy()
    await ui.press({ key: 'hh-1.ask0' })
    expect(sent).toEqual([explainPrompt('/reload-plugins')])
    expect(sent[0]).toMatch(/what can go wrong:\n\n```\n\/reload-plugins\n```$/)
    await ui.unmount()
  })

  test(`${surface}: every entry names its place in the badge line; one for another session has no ▷; copy and ? stay`, async $ => {
    const ui = await $.ui.mount(row({ entries: [{ ...RELOAD, where: 'Test B session' }] }) as never)
    expect(await labelled(ui, 'run /reload-plugins')).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /^ {2}in $/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^Test B session$/ })).toBeTruthy()
    expect(await labelled(ui, 'explain /reload-plugins')).toBeTruthy()
    expect(await labelled(ui, 'copy')).toBeTruthy()
    await ui.unmount()
  })

  test(`${surface}: a terminal entry draws under Terminal with every line, has no ▷, and copies the command whole`, async ($, on) => {
    const copies = recordCopies(on)
    const script = 'cd ~/repo &&\n  make install'
    const ui = await $.ui.mount(row({ entries: [{ ...INSTALL, command: script }, RELOAD] }) as never)
    expect(await ui.find({ type: 'Text', text: /^Terminal$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^ {2}make install$/ })).toBeTruthy()
    expect(await labelled(ui, 'run cd ~/repo &&')).toBeUndefined()
    expect(await labelled(ui, 'explain cd ~/repo &&')).toBeTruthy()
    await ui.press({ key: 'hh-1.copy0' })
    expect(copies).toEqual([script])
    await ui.unmount()
  })
}

const toolRow = (input: unknown) => handoffRow(input, { id: 'c-1' })

const TWO = { entries: [RELOAD, { command: '/login', kind: 'claude', where: 'Test B session', purpose: 'signs you in again' }] }

test('the default card stacks each command under its badge, indented 6, after a dim ❯, highlighted, on one band color', async $ => {
  const ui = await $.ui.mount(toolRow(TWO) as never)
  const boxes = await ui.findAll({ type: 'Box' })
  const { theme } = resolveStyle(DEFAULTS)
  expect(boxes.filter(box => box.props.paddingLeft === 6)).toHaveLength(2)
  expect(await ui.findAll({ type: 'Text', text: /^❯$/ })).toHaveLength(2)
  const bands = boxes.filter(box => box.props.backgroundColor !== undefined)
  expect(bands).toHaveLength(2)
  expect(new Set(bands.map(box => box.props.backgroundColor)).size).toBe(1)
  expect((await ui.findAll({ type: 'Text', text: /^\/reload-plugins$/ })).map(node => node.props.color)).toContain(theme.codeCommand)
  const colors = async (text: RegExp) => [...new Set((await ui.findAll({ type: 'Text', text })).map(node => node.props.color))]
  expect(await colors(/^display-hint reloads$/)).toEqual([theme.diffAdded])
  expect(await colors(/^the plugin has an error; check \/plugin$/)).toEqual([theme.diffRemoved])
  expect(await colors(/^loads the edited note$/)).toEqual([theme.codeComment])
  await ui.unmount()
})

test('a card with two or more commands has ⧉ all, copying them in the written order; the prompt sign is never copied', async ($, on) => {
  const copies = recordCopies(on)
  recordToasts(on)
  const ui = await $.ui.mount(toolRow(TWO) as never)
  expect((await ui.findAll({ type: 'Button' })).filter(button => button.props.label === '⧉ all')).toHaveLength(1)
  await ui.press({ key: 'hc-1.copy0' })
  await ui.press({ key: 'hc-1.all' })
  expect(copies).toEqual(['/reload-plugins', '/reload-plugins\n/login'])
  await ui.unmount()
  const one = await $.ui.mount(toolRow({ entries: [RELOAD] }) as never)
  expect((await one.findAll({ type: 'Button' })).filter(button => button.props.label === '⧉ all')).toHaveLength(0)
  await one.unmount()
})

test('a terminal command in a hand-off block is highlighted like code after a dim $', async $ => {
  const text = '```handoff\nCMD: git log --oneline --since="2 weeks ago"\n  # lists recent commits\n```'
  const ui = await $.ui.mount({ ...mount(), props: { text, isFirstOfReply: true } })
  const { theme } = resolveStyle(DEFAULTS)
  expect(await ui.findAll({ type: 'Text', text: /^\$$/ })).toHaveLength(1)
  expect((await ui.findAll({ type: 'Text', text: /^--oneline$/ })).map(node => node.props.color)).toEqual([theme.codeFlag])
  expect((await ui.findAll({ type: 'Text', text: /^"2 weeks ago"$/ })).map(node => node.props.color)).toEqual([theme.codeString])
  await ui.unmount()
})

test('handoffPrompt, handoffHighlight and handoffBand each turn their part of the command off', { options: { handoffPrompt: false, handoffHighlight: false, handoffBand: false } }, async $ => {
  const text = '```handoff\nCMD: git log --oneline\n  # lists commits\n```'
  const ui = await $.ui.mount({ ...mount(), props: { text, isFirstOfReply: true } })
  expect(await ui.find({ type: 'Text', text: /^\$$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^--oneline$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^git log --oneline$/ })).toBeTruthy()
  expect((await ui.findAll({ type: 'Box' })).filter(box => box.props.backgroundColor !== undefined)).toHaveLength(0)
  await ui.unmount()
})

test('handoffLayout column puts the badge in its own column beside each command, with no indent', { options: { handoffLayout: 'column' } }, async $ => {
  const ui = await $.ui.mount(toolRow(TWO) as never)
  const boxes = await ui.findAll({ type: 'Box' })
  expect(boxes.filter(box => box.props.paddingLeft === 6)).toHaveLength(0)
  expect(boxes.filter(box => box.props.width === 'Claude Command  in Test B session'.length)).toHaveLength(2)
  await ui.unmount()
})

test('foldedCommand keeps the first screen lines of a long command, ending in …, and leaves a short one alone', () => {
  expect(foldedCommand('/compact keep it short', 40, 4)).toBeNull()
  expect(foldedCommand('x'.repeat(500), 40, null)).toBeNull()
  const cut = foldedCommand('x'.repeat(500), 40, 4)!
  expect(cut).toBe(`${'x'.repeat(40)}\n${'x'.repeat(40)}\n${'x'.repeat(40)}\n${'x'.repeat(39)}…`)
  expect(foldedCommand('git log --oneline --since "two weeks ago" --author someone', 20, 2)).toBe('git log --oneline\n--since "two weeks…')
  expect(foldedCommand('a\nb\nc\nd\ne', 40, 4)).toBe('a\nb\nc\nd…')
  expect(foldedCommand('a\nb\nc\nd', 40, 4)).toBeNull()
  expect(foldedCommand(`one\n${'y'.repeat(100)}`, 40, 2)).toBe(`one\n${'y'.repeat(39)}…`)
})

test('a long command folds to its first lines under show full command; copy and ▷ take it whole', async ($, on) => {
  const copies = recordCopies(on)
  recordToasts(on)
  const long = `/compact Keep: ${'the engine session notes, '.repeat(40)}`.trim()
  const ui = await $.ui.mount(toolRow({ entries: [{ ...RELOAD, command: long }] }) as never)
  const shown = () => ui.findAll({ type: 'Text', text: /^\/compact$/ })
  expect(await shown()).toHaveLength(1)
  expect(await ui.find({ type: 'Text', text: /…$/ })).toBeTruthy()
  expect(await labelled(ui, 'show full command')).toBeTruthy()
  await ui.press({ key: 'hc-1.copy0' })
  expect(copies).toEqual([long])
  await ui.press({ key: 'hc-1.0.cmdfold' })
  expect(await ui.find({ type: 'Text', text: /…$/ })).toBeUndefined()
  expect(await labelled(ui, 'hide full command')).toBeTruthy()
  await ui.unmount()
})

test('handoffFold empty never folds a command; an invalid value fails loudly, naming the option', { options: { handoffFold: '' } }, async $ => {
  const long = `/compact ${'keep this '.repeat(80)}`.trim()
  const ui = await $.ui.mount(toolRow({ entries: [{ ...RELOAD, command: long }] }) as never)
  expect(await labelled(ui, 'show full command')).toBeUndefined()
  await ui.unmount()
  expect(() => resolveStyle({ ...DEFAULTS, handoffFold: '0' })).toThrow(/handoffFold must be empty or a whole number of lines from 1 to 1000/)
})

test('handoffLayout stacked with a missing or invalid handoffIndent fails loudly, naming the option; column needs none', () => {
  const { handoffIndent: _, ...unset } = DEFAULTS
  const rule = /handoffIndent must be a whole number of columns from 0 to 8/
  expect(() => resolveStyle({ ...unset, handoffLayout: 'stacked' })).toThrow(rule)
  for (const handoffIndent of ['', 'two', '9', '-1', '1.5']) expect(() => resolveStyle({ ...DEFAULTS, handoffLayout: 'stacked', handoffIndent })).toThrow(rule)
  expect(resolveStyle({ ...DEFAULTS, handoffLayout: 'stacked', handoffIndent: '4' }).handoffCard).toEqual({ layout: 'stacked', indent: 4 })
  expect(resolveStyle({ ...unset, handoffLayout: 'column' }).handoffCard).toEqual({ layout: 'column' })
  expect(() => resolveStyle({ ...DEFAULTS, handoffLayout: 'tree' })).toThrow(/handoffLayout must be one of column, stacked/)
})
