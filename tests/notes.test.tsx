import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { NOTES_CAP, NOTES_SUBJECTS, NOTES_TITLE, OTHER_SUBJECT, PLATFORM_SUBJECT, checkedSubjects, everywhere, groupsOf, headParts, headingOf, isAdded, isGrey, isMine, marksOf, notesText, notesViewOf, patternsOf, pickReleases, releasesOf, spansOf, summaryPrompt, tagKey, tagOf, termPattern, versionsText } from '../hooks/notes'
import type { Entry, NotesLook } from '../hooks/notes'
import { SUMMARY_CHIP, SUMMARY_GLYPH, SUMMARY_NAME, cutSegs, wrapSegs } from '../hooks/notes-draw'
import { columnsOf, softBand, width } from '../hooks/render'
import { resolveStyle } from '../hooks/theme'
import { DEFAULTS } from './manifest-defaults'
import { nodesOf } from './tree'

const labelOf = (e: Entry): string | undefined => e.place.tag?.label

const subOf = (e: Entry): string | undefined => (e.place.in === 'hidden' ? e.place.sub : undefined)

const LOOK: NotesLook = resolveStyle({ ...DEFAULTS, notesPlatforms: 'linux' }).notes

const THEME = resolveStyle(DEFAULTS).theme

const seg = (text: string) => ({ text, draw: (t: string) => t })

const CHANGELOG = `# Changelog

## 2.1.12

- Added \`/model\` picker support for mods and MCP servers
- [VSCode] Fixed the diff view on reload
- [VSCode] Added a sandbox status badge
- Windows: Fixed paths with spaces
- Fixed a freeze on macOS and Linux when the sandbox covers a large folder
- Fixed the Claude mobile apps keeping the old model
- Improved Code Mode: faster edits
- Self-hosted runner: Fixed archived sessions reporting failed
- Fixed Vim mode losing the register after \`/clear\`
- Fixed a typo in the welcome screen

## 2.1.11

- Added hooks for the stop event

## 2.1.10

- Fixed startup
`

const ENGINE = (on: On) => on('ui.render', ($, e) => {
  const { Text } = $.ui.resolve(e)
  return <Text>engine</Text>
})

test('tags are a bracket prefix or a colon prefix not opened by a change verb', () => {
  expect(tagOf('[VSCode] Fixed x')).toEqual({ tag: { key: 'vscode', name: 'VSCode' }, body: 'Fixed x' })
  expect(tagOf('Self-hosted runner: Fixed y')?.tag).toEqual({ key: 'selfhostedrunner', name: 'Self-hosted runner' })
  expect(tagOf('VS Code: z')?.tag.key).toBe('vscode')
  expect(tagOf('Introducing Claude Sonnet 5: a model')).toBeNull()
  expect(tagOf('Improved Code Mode: faster edits')).toBeNull()
  expect(tagOf('Fixed: a crash')).toBeNull()
  expect(tagOf('Fixed a crash')).toBeNull()
})

test('both spellings of a tag, and its known aliases, are one tag', () => {
  const key = (text: string) => tagOf(text)?.tag.key
  expect([key('[Remote Control] x'), key('Remote Control: x')]).toEqual(['remotecontrol', 'remotecontrol'])
  expect([key('[Self-hosted runner] x'), key('Self-hosted runners: x')]).toEqual(['selfhostedrunner', 'selfhostedrunner'])
  expect([key('[VSCode] x'), key('VS Code: x'), key('VSCode Extension: x')]).toEqual(['vscode', 'vscode', 'vscode'])
  expect([key('Vertex AI: x'), key('Vertex: x'), key('OTEL: x'), key('OpenTelemetry: x'), key('WSL2: x'), key('WSL: x')]).toEqual(['vertex', 'vertex', 'opentelemetry', 'opentelemetry', 'wsl', 'wsl'])
})

test('a lowercase term matches any case and its plurals; a capitalised one only as written', () => {
  expect('Added mods and a Mod event, not modes or a model'.match(everywhere(termPattern('mod')))).toEqual(['mods', 'Mod'])
  expect('the mcp__server tool and MCP'.match(everywhere(termPattern('mcp')))).toEqual(['MCP'])
  expect('split windows and Windows'.match(everywhere(termPattern('Windows')))).toEqual(['Windows'])
  expect('sandboxes, sandboxed and sandboxing'.match(everywhere(termPattern('sandbox')))).toEqual(['sandboxes', 'sandboxed', 'sandboxing'])
})

test('the subjects run in one order: breaking changes, your platforms, then your tools, Other, then the folded ones', () => {
  expect(NOTES_SUBJECTS.map(s => [s.title, s.fold])).toEqual([
    ['Breaking changes', 'open'], [PLATFORM_SUBJECT, 'open'], ['Mods and plugins', 'open'], ['Hooks', 'open'], ['Sandbox and permissions', 'open'], ['MCP', 'open'],
    ['Agents and sessions', 'open'], ['Terminal and UI', 'open'], ['Settings and CLI', 'open'], ['Model and API', 'open'], ['Remote Control', 'open'], ['Code Review', 'open'], [OTHER_SUBJECT, 'open'],
    ['IDE', 'important'], ['VSCode', 'folded'], ['Web and cloud', 'important'], ['Gateway', 'important'], ['Claude Tag', 'important'],
  ])
})

test('entries group in that order, your platforms named, unused platforms folded at the bottom', () => {
  const groups = groupsOf(releasesOf(CHANGELOG)[0]!.entries, patternsOf(LOOK))
  expect(groups.map(g => [g.title, g.fold, g.entries.length])).toEqual([
    ['Linux', 'open', 1],
    ['Mods and plugins', 'open', 1],
    ['Terminal and UI', 'open', 1],
    ['Other', 'open', 2],
    ['VSCode', 'folded', 2],
    ['Web and cloud', 'important', 1],
    ['Platforms you do not use', 'folded', 2],
  ])
  expect(groups.find(g => g.title === 'Web and cloud')!.entries.map(labelOf)).toEqual(['Self-hosted runner'])
  expect(groups.at(-1)!.entries.map(e => [subOf(e), e.body])).toEqual([['Windows', 'Fixed paths with spaces'], ['Mobile', 'Fixed the Claude mobile apps keeping the old model']])
})

test('in a group, Added entries come first, then those naming your terms, then the rest, grey last', () => {
  const [group] = groupsOf(['[Code Review] Fixed a on Windows', '[Code Review] Fixed b', '[Code Review] Fixed c for mods', '[Code Review] Added d'], patternsOf(LOOK))
  expect(group!.entries.map(e => [e.body, isAdded(e), isMine(e), isGrey(e)])).toEqual([
    ['Added d', true, false, false],
    ['Fixed c for mods', false, true, false],
    ['Fixed b', false, false, false],
    ['Fixed a on Windows', false, false, true],
  ])
})

test('a tag goes to its subject, Code Review, Gateway and Claude Tag included; a tag naming your platform to your platforms', () => {
  const groups = groupsOf(['[VSCode] Fixed a', '[VSCode] Fixed b', 'Linux: Added /desktop', 'Mods: Fixed c', 'Claude Tag: Fixed d', 'Gateway: Added e', 'Bedrock: Fixed f', '[Windows] Fixed g', '[Remote Control] Fixed h', '[Code Review] Fixed i'], patternsOf(LOOK))
  expect(groups.map(g => [g.title, g.fold])).toEqual([['Linux', 'open'], ['Mods and plugins', 'open'], ['Remote Control', 'open'], ['Code Review', 'open'], ['VSCode', 'folded'], ['Gateway', 'important'], ['Claude Tag', 'important'], ['Platforms you do not use', 'folded']])
  expect(tagOf('Remote Control: clearer message')?.body).toBe('Clearer message')
  expect(tagOf('Claude Code on the web: requests go through the proxy')?.tag.key).toBe('claudecodeontheweb')
  expect(groups.at(-1)!.entries.map(e => [subOf(e), labelOf(e)])).toEqual([['Windows', undefined], ['Cloud providers', 'Bedrock']])
})

test('spans mark code, /commands and terms, and never take a path for a command', () => {
  const terms = patternsOf(LOOK).terms
  const spans = spansOf('Added `/model` for mods, see ~/.claude/x and /tmp/a, run /clear.', terms)
  expect(spans.filter(s => s.kind === 'command').map(s => s.text)).toEqual(['/model', '/clear'])
  expect(spans.filter(s => typeof s.kind === 'object').map(s => s.text)).toEqual(['mods'])
  expect(spans.find(s => s.text === '/model')?.code).toBe(true)
  expect(spans.map(s => s.text).join('')).toBe('Added /model for mods, see ~/.claude/x and /tmp/a, run /clear.')
})

test('with no version it shows the newest first, then the versions since the newest it has shown, capped', () => {
  const all = releasesOf(CHANGELOG)
  expect(pickReleases(all, '', undefined)).toMatchObject({ ok: true, heading: `${NOTES_TITLE} · 2.1.12, the newest` })
  const since = pickReleases(all, '', '2.1.10')
  expect(since.ok && since.releases.map(r => r.version)).toEqual(['2.1.12', '2.1.11'])
  expect(since.ok && since.heading).toBe(`${NOTES_TITLE} · 2.1.11 to 2.1.12, 2 versions since 2.1.10, the newest /changelog has shown you`)
  expect(pickReleases(all, '', '2.1.12')).toMatchObject({ heading: `${NOTES_TITLE} · 2.1.12, the newest; nothing newer since /changelog showed it` })
  expect(pickReleases(all, 'v2.1.11', '2.1.12')).toMatchObject({ ok: true, heading: `${NOTES_TITLE} · 2.1.11` })
  expect(pickReleases(all, '9.9.9', undefined)).toEqual({ ok: false, error: 'No version 9.9.9 in the changelog. The newest is 2.1.12; versions run from 2.1.10.' })
  const many = Array.from({ length: NOTES_CAP + 3 }, (_, i) => ({ version: `3.0.${NOTES_CAP + 3 - i}`, entries: ['x'] }))
  const capped = pickReleases(many, '', '3.0.0')
  expect(capped.ok && capped.releases.length).toBe(NOTES_CAP)
  expect(capped.ok && capped.heading).toContain(`the ${NOTES_CAP} newest of ${NOTES_CAP + 3} versions since 3.0.0`)
})

test('the header splits into the releases shown and the note after them', () => {
  expect(headParts(`${NOTES_TITLE} · 2.1.12, the newest; nothing newer since /changelog showed it`)).toEqual({ shown: '2.1.12', note: 'the newest; nothing newer since /changelog showed it' })
  expect(headParts(`${NOTES_TITLE} · 2.1.11 to 2.1.12, 2 versions since 2.1.10, the newest /changelog has shown you`)).toEqual({ shown: '2.1.11 to 2.1.12', note: '2 versions since 2.1.10, the newest /changelog has shown you' })
  expect(headParts(`${NOTES_TITLE} · 2.1.11`)).toEqual({ shown: '2.1.11', note: '' })
})

const changelogAt = (on: On, text: string | null) => {
  mock.env(on, { HOME: '/home/me' })
  const store = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: store.get(e.key) }))
  on('store.set', (_, e) => {
    store.set(e.key, e.value)
    return { value: undefined }
  })
  const reads: string[] = []
  on('fs.read', (_, e) => {
    reads.push(e.path)
    return text === null ? { deny: 'ENOENT: no such file' } : { value: text }
  })
  return reads
}

const run = (args: string, command = 'release-notes') => ({ command, args, origin: { kind: 'composer' as const }, presentation: { isFullscreen: false, columns: 120 } })

test('/changelog answers in place of the built-in, from the cached changelog, and remembers the newest shown', async ($, on) => {
  const reads = changelogAt(on, CHANGELOG)
  const first = await $.command.run(run(''))
  expect(reads).toEqual(['/home/me/.claude/cache/changelog.md'])
  expect(first.isTextDisplayOnly).toBe(true)
  expect(first.text).toBe(notesText(`${NOTES_TITLE} · 2.1.12, the newest`, releasesOf(CHANGELOG).slice(0, 1)))
  const again = await $.command.run(run(''))
  expect(again.text?.split('\n')[0]).toBe(`${NOTES_TITLE} · 2.1.12, the newest; nothing newer since /changelog showed it`)
  expect((await $.command.run(run('2.1.10'))).text).toBe(`${NOTES_TITLE} · 2.1.10\n\n## 2.1.10\n- Fixed startup`)
  expect((await $.command.run(run('9.9.9'))).text).toBe('No version 9.9.9 in the changelog. The newest is 2.1.12; versions run from 2.1.10.')
})

test('/changelog says so when the changelog cannot be read', async ($, on) => {
  changelogAt(on, null)
  expect((await $.command.run(run(''))).text).toMatch(/^Cannot read Claude Code's changelog at \/home\/me\/\.claude\/cache\/changelog\.md: .*ENOENT/)
})

test('/changelog is left to Claude Code when releaseNotes is off', { options: { releaseNotes: false } }, async ($, on) => {
  changelogAt(on, CHANGELOG)
  on('command.run', { command: 'release-notes' }, () => ({ text: 'built-in' }))
  expect((await $.command.run(run(''))).text).toBe('built-in')
})

test('/changelog pick asks which release, and says so when the question is dismissed', async ($, on) => {
  changelogAt(on, CHANGELOG)
  const asked: unknown[] = []
  on('tool.call', { tool: 'AskUserQuestion' }, (_$, e) => {
    asked.push(e.questions)
    return { deny: 'dismissed' }
  })
  expect((await $.command.run(run('pick'))).text).toMatch(/^No release picked: .*dismissed/)
  expect(JSON.stringify(asked)).toContain('"2.1.12"')
})

const output = (text: string, columns = 120, surface: 'terminal' | 'desktop' = 'terminal') => ({
  plugin: 'prismantis',
  surface,
  component: 'CommandOutput' as const,
  props: { command: 'changelog', args: '', text: `prismantis: ${text}\n`, isErrored: false },
  viewport: { columns, rows: 200 },
})

test('/changelog and /release-notes both run as release-notes, as Claude Code 2.1.345 names them, and that run is answered', async ($, on) => {
  changelogAt(on, CHANGELOG)
  expect((await $.command.run(run('', 'release-notes'))).text?.split('\n')[0]).toBe(`${NOTES_TITLE} · 2.1.12, the newest`)
})

test('a run named changelog is not answered: Claude Code names the run release-notes, so a hook on changelog never hears it', async ($, on) => {
  changelogAt(on, CHANGELOG)
  await expect($.command.run(run('', 'changelog'))).rejects.toThrow(/no implementation for command\.run/)
})

const mountNotes = async ($: Engine, on: On, surface: 'terminal' | 'desktop' = 'terminal') => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  return $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12, the newest`, releasesOf(CHANGELOG).slice(0, 1)), 120, surface))
}

for (const surface of ['terminal', 'desktop'] as const) {
  test(`the navigation line heads and closes the view: the title, the older release, the release shown in the accent color, on ${surface}`, async ($, on) => {
    const ui = await mountNotes($, on, surface)
    expect(await ui.find({ type: 'Text', text: /^Claude Code release notes:$/ })).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /^2\.1\.12$/ }))?.props.color).toBe(THEME.accent)
    expect(await ui.find({ type: 'Text', text: /^or \/changelog pick$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^· the newest$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^Claude Code release notes · / })).toBeUndefined()
    expect(await ui.findAll({ type: 'Text', text: /^Claude Code release notes:$/ })).toHaveLength(2)
    await ui.press({ key: 'head.older' })
    expect(await ui.find({ type: 'Text', text: /^2\.1\.11$/ })).toBeTruthy()
    await ui.press({ key: 'foot.older' })
    expect(await ui.find({ type: 'Text', text: /^startup$/ })).toBeTruthy()
    await ui.press({ key: 'foot.newest' })
    expect(await ui.find({ type: 'Text', text: /^2\.1\.12$/ })).toBeTruthy()
    await ui.unmount()
  })
}

const LINUX = { notesPlatforms: 'linux' } as const

for (const surface of ['terminal', 'desktop'] as const) {
  test(`a click on a group line cycles folded, key entries, all; the line names the state and marks the terms it mentions, on ${surface}`, { options: LINUX }, async ($, on) => {
    const ui = await mountNotes($, on, surface)
    expect(await ui.find({ type: 'Text', text: /^▸ VSCode {2}2 · folded · mentions sandbox$/ })).toBeTruthy()
    expect([(await ui.find({ type: 'Text', text: /^sandbox$/ }))?.props.bold, (await ui.find({ type: 'Text', text: /^sandbox$/ }))?.props.color]).toEqual([true, THEME.codeFlag])
    expect(await ui.find({ type: 'Text', text: /^a sandbox status badge$/ })).toBeUndefined()
    await ui.press({ key: 'fold.subject:VSCode' })
    expect(await ui.find({ type: 'Text', text: /^▿ VSCode {2}2 · 1 shown: Added and yours · mentions sandbox$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^a sandbox status badge$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^the diff view on reload$/ })).toBeUndefined()
    await ui.press({ key: 'fold.subject:VSCode' })
    expect(await ui.find({ type: 'Text', text: /^▾ VSCode {2}2 · all$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^the diff view on reload$/ })).toBeTruthy()
    await ui.press({ key: 'fold.subject:VSCode' })
    expect(await ui.find({ type: 'Text', text: /^the diff view on reload$/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /archived sessions/ })).toBeUndefined()
    await ui.press({ key: 'fold.subject:Web and cloud' })
    expect(await ui.find({ type: 'Text', text: /^archived sessions reporting failed$/ })).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /^Self-hosted runner$/ }))?.props.underline).toBe(true)
    expect(await ui.find({ type: 'Text', text: /^▸ Platforms you do not use {2}2 · folded · Windows 1, Mobile 1$/ })).toBeTruthy()
    await ui.press({ key: 'fold.hidden' })
    expect((await ui.find({ type: 'Text', text: /^paths with spaces$/ }))?.props.color).toBe(THEME.codeComment)
    await ui.unmount()
  })
}

test('your platform is tinted in the accent, each term bold in its own color, /commands in the command color', { options: LINUX }, async ($, on) => {
  const style = resolveStyle(DEFAULTS)
  const theme = style.theme
  const ui = await mountNotes($, on)
  const linux = (await ui.findAll({ type: 'Text', text: /^Linux$/ })).find(t => t.props.backgroundColor !== undefined)
  expect([linux?.props.color, linux?.props.backgroundColor]).toEqual([theme.accent, softBand(theme.accent, style.background)])
  const mods = await ui.find({ type: 'Text', text: /^mods$/ })
  expect([mods?.props.bold, mods?.props.color]).toEqual([true, theme.bullet])
  expect((await ui.find({ type: 'Text', text: /^MCP$/ }))?.props.color).toBe(theme.emphasis)
  expect((await ui.find({ type: 'Text', text: /^Vim$/ }))?.props.color).toBe(theme.heading)
  expect((await ui.find({ type: 'Text', text: /^\/model$/ }))?.props.color).toBe(theme.link)
  expect((await ui.find({ type: 'Text', text: /^Fixed$/ }))?.props.color).toBe(theme.codeComment)
  expect((await ui.find({ type: 'Text', text: /^✓ $/ }))?.props.color).toBe(theme.codeComment)
  await ui.unmount()
})

test('with the user\'s orange accent, the platform, every term, /commands and Added all take different colors', () => {
  const style = resolveStyle({ ...DEFAULTS, ...LINUX, accentColor: '#ff7a00' })
  const marks = marksOf(patternsOf(style.notes)).map(m => m.look)
  const colors = [...marks.map(t => ('token' in t.color ? style.theme[t.color.token] : t.color.value)), style.theme.link, style.theme.diffAdded]
  expect(marks.map(t => t.term)).toEqual(['mod', 'mcp', 'hook', 'sandbox', 'vim', 'Linux'])
  expect(new Set(colors).size).toBe(colors.length)
})

test('no platform is assumed: with notesPlatforms empty there is no platform group and Linux is not marked', async ($, on) => {
  const groups = groupsOf(releasesOf(CHANGELOG)[0]!.entries, patternsOf(resolveStyle(DEFAULTS).notes))
  expect(groups.map(g => g.title)).not.toContain('Linux')
  expect(groups.at(-1)!.entries.map(subOf)).toEqual(['Windows', 'Mobile'])
  expect(groups.find(g => g.title === 'Sandbox and permissions')!.entries.map(e => isGrey(e))).toEqual([false])
  const ui = await mountNotes($, on)
  expect((await ui.findAll({ type: 'Text', text: /^Linux$/ })).length).toBe(0)
  await ui.unmount()
})

test('tint and underline marks, and a color of its own', { options: { notesTerms: 'mods:tint:#ff0000, vim:underline:heading' } }, async ($, on) => {
  const ui = await mountNotes($, on)
  const mods = await ui.find({ type: 'Text', text: /^mods$/ })
  expect([mods?.props.color, mods?.props.backgroundColor]).toEqual(['#ff0000', softBand('#ff0000', resolveStyle(DEFAULTS).background)])
  const vim = await ui.find({ type: 'Text', text: /^Vim$/ })
  expect([vim?.props.underline, vim?.props.color]).toEqual([true, THEME.heading])
  await ui.unmount()
})

for (const [kind, text, color] of [
  ['glyph', /^✓ $/, THEME.codeComment],
  ['glyph-added', /^\+ $/, THEME.diffAdded],
  ['column-added', /^Added$/, THEME.diffAdded],
  ['glyph-column', /^\+ $/, THEME.diffAdded],
  ['column', /^Added$/, THEME.codeComment],
] as const) {
  test(`notesKind ${kind} marks the kind of change`, { options: { notesKind: kind } }, async ($, on) => {
    const ui = await mountNotes($, on)
    expect((await ui.find({ type: 'Text', text }))?.props.color).toBe(color)
    await ui.unmount()
  })
}

for (const [tagStyle, text] of [['label', /^archived sessions reporting failed · Self-hosted runner$/], ['sub', /^Self-hosted runner$/], ['lead', /^Self-hosted runner: archived sessions reporting failed$/], ['none', /^archived sessions reporting failed$/]] as const) {
  test(`notesTagStyle ${tagStyle} shows the tag inside its subject that way`, { options: { notesTagStyle: tagStyle } }, async ($, on) => {
    const ui = await mountNotes($, on)
    await ui.press({ key: 'fold.subject:Web and cloud' })
    expect(await ui.find({ type: 'Text', text })).toBeTruthy()
    await ui.unmount()
  })
}

for (const [added, face] of [['green', { color: THEME.diffAdded, bold: undefined }], ['bright', { color: THEME.codeString, bold: undefined }], ['strong', { color: THEME.diffAdded, bold: true }]] as const) {
  test(`notesAdded ${added} colors the Added mark without the accent`, { options: { notesAdded: added } }, async ($, on) => {
    const ui = await mountNotes($, on)
    const plus = await ui.find({ type: 'Text', text: /^\+ $/ })
    expect([plus?.props.color, plus?.props.bold]).toEqual([face.color, face.bold])
    await ui.unmount()
  })
}

test('a tag without a subject gets its own group, or with notesSmallTags other sits in Other under its name', async () => {
  const texts = ['Claude in Chrome: Added e', 'Foo Bar: Fixed d', 'Fixed a typo']
  expect(groupsOf(texts, patternsOf(resolveStyle(DEFAULTS).notes)).map(g => g.title)).toEqual(['Other', 'Claude in Chrome', 'Foo Bar'])
  expect(groupsOf(texts, patternsOf(resolveStyle({ ...DEFAULTS, notesSmallTags: 'other' }).notes)).map(g => g.title)).toEqual(['Other'])
})

test('in Other, a small tag\'s entries sit under the tag name', { options: { notesSmallTags: 'other', notesTagStyle: 'label' } }, async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12`, [{ version: '2.1.12', entries: ['Claude in Chrome: Added e', 'Fixed a typo'] }])))
  expect((await ui.find({ type: 'Text', text: /^Claude in Chrome$/ }))?.props.underline).toBe(true)
  expect(await ui.find({ type: 'Text', text: /E · Claude in Chrome/ })).toBeUndefined()
  await ui.unmount()
})

test('a [?] after an entry asks Claude to explain it', async ($, on) => {
  const asked: string[] = []
  on('prompt.submit', (_, e) => {
    asked.push(e.text)
    return { text: e.text, context: e.context }
  })
  const ui = await mountNotes($, on)
  await ui.press({ key: 'ask.subject:Mods and plugins.0' })
  expect(asked).toEqual(['Explain this entry of the Claude Code 2.1.12 release notes: what it changes, why it matters, and how I would use it in my setup.\n\n> Added `/model` picker support for mods and MCP servers'])
  await ui.unmount()
})

test('the view parses back from the text, the plugin prefix included', () => {
  const view = notesViewOf(`prismantis: ${notesText(`${NOTES_TITLE} · x`, releasesOf(CHANGELOG))}`)
  expect([view?.shown, view?.note]).toEqual(['x', ''])
  expect(view?.entries).toHaveLength(12)
  expect(notesViewOf('something else')).toBeNull()
})

test('an invalid notes option fails loudly, naming it', () => {
  for (const bad of ['mcp', 'mcp:glow:accent', 'mcp:bold:nocolor', 'a;b:bold:accent', 'mcp:bold:accent:x']) {
    expect(() => resolveStyle({ ...DEFAULTS, notesTerms: bad })).toThrow(new RegExp(`^prismantis: notesTerms must be comma-separated term:look:color items.*"${bad}" is not one`))
  }
  expect(() => resolveStyle({ ...DEFAULTS, notesHidden: 'Windows' })).toThrow(/^prismantis: notesHidden must be groups like/)
  expect(() => resolveStyle({ ...DEFAULTS, notesKind: 'bold' })).toThrow(/^prismantis: notesKind must be one of column, column-added, glyph, glyph-added, glyph-column/)
  expect(() => resolveStyle({ ...DEFAULTS, notesTagStyle: 'loud' })).toThrow(/^prismantis: notesTagStyle must be one of label, sub, lead, none/)
  expect(() => resolveStyle({ ...DEFAULTS, notesAdded: 'loud' })).toThrow(/^prismantis: notesAdded must be one of green, bright, strong/)
  expect(() => resolveStyle({ ...DEFAULTS, notesPlatforms: 'linux, beos' })).toThrow(/^prismantis: notesPlatforms must be empty or a comma-separated list of linux, macos, windows, wsl, ios, android, and "beos" is not one/)
  expect(() => resolveStyle({ ...DEFAULTS, notesPlatformMark: 'glow:accent' })).toThrow(/^prismantis: notesPlatformMark must be look:color, like tint:accent, look bold or badge or tint or underline/)
  expect(() => resolveStyle({ ...DEFAULTS, notesSmallTags: 'none' })).toThrow(/^prismantis: notesSmallTags must be one of own, other/)
  expect(() => resolveStyle({ ...DEFAULTS, notesPlatforms: 'a;b' })).toThrow(/^prismantis: notesPlatforms must be empty or a comma-separated list of linux/)
  expect(resolveStyle({ ...DEFAULTS, notesTerms: '' }).notes.terms).toEqual([])
  expect(resolveStyle({ ...DEFAULTS, notesTerms: 'Code Review:tint:red' }).notes.terms).toEqual([{ term: 'Code Review', look: 'tint', color: { value: 'red' } }])
})

test('five large versions merged, a thousand entries, stay under the 20000-node ceiling', async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const entry = (i: number) => (i % 3 === 0 ? `[VSCode] Fixed item ${i}` : i % 3 === 1 ? `Fixed \`/model\` and mcp item ${i} for mods in the sandbox on Linux` : `Fixed item ${i} in the transcript`)
  const releases = Array.from({ length: NOTES_CAP }, (_, v) => ({ version: `3.0.${v}`, entries: Array.from({ length: 200 }, (_, i) => entry(i)) }))
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · big`, releases)))
  expect(await ui.find({ type: 'Text', text: /^big$/ })).toBeTruthy()
  await ui.unmount()
})

test('a long entry wraps on whole words, its lines after the first indented by two columns', () => {
  const lines = wrapSegs([seg('alpha beta gamma '), seg('delta epsilon zeta')], 12)
  expect(lines.map(l => l.map(p => p.text).join(''))).toEqual(['alpha beta', 'gamma', 'delta', 'epsilon', 'zeta'])
  expect(wrapSegs([seg('one two three')], 40).map(l => l.map(p => p.text).join(''))).toEqual(['one two three'])
})

test('a word wider than the line, such as a URL, is cut to the line instead of running past the entry column', () => {
  const url = `https://example.com/${'a'.repeat(40)}`
  const lines = wrapSegs([seg('Fixed '), seg(url), seg(' links')], 20).map(l => l.map(p => p.text).join(''))
  expect(lines.map((l, n) => l.length <= (n === 0 ? 20 : 18))).toEqual(lines.map(() => true))
  expect(lines.join('').replace(/ /g, '')).toBe(`Fixed${url}links`)
  expect(lines[0]).toBe('Fixed')
})

test('an entry with no kind of change draws no mark; a wrapped entry hangs its later lines', async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const long = `Fixed ${'very long words that keep going '.repeat(4).trim()}`
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12`, [{ version: '2.1.12', entries: ['Remote sessions keep sending keep-alives', long] }]), 80))
  expect(await ui.find({ type: 'Text', text: /^• $/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^ {2}$/ })).toBeTruthy()
  expect((await ui.findAll({ type: 'Text', text: /^(very long|that keep|going|words)/ })).length).toBeGreaterThan(1)
  await ui.unmount()
})

const MOBILE_HOOK = 'Remote Control: Fixed `SessionStart` hook titles not showing on claude.ai and mobile for new `claude remote-control` sessions'

test('an entry naming one of your terms is never grey, even when it also names a platform you do not use', () => {
  const [group] = groupsOf([MOBILE_HOOK, '[Remote Control] Fixed a crash'], patternsOf(LOOK))
  expect(group!.title).toBe('Remote Control')
  expect(group!.entries.map(e => [e.body, isGrey(e), isMine(e)])).toEqual([
    ['Fixed `SessionStart` hook titles not showing on claude.ai and mobile for new `claude remote-control` sessions', false, true],
    ['Fixed a crash', false, false],
  ])
  expect(groupsOf(['Fixed the hook runner on mobile'], patternsOf(LOOK)).map(g => g.title)).toEqual(['Hooks'])
  expect(groupsOf(['Fixed a crash on mobile'], patternsOf(LOOK)).map(g => g.title)).toEqual(['Platforms you do not use'])
})

test('that entry draws in normal colors with hook marked', async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12`, [{ version: '2.1.12', entries: [MOBILE_HOOK] }])))
  const hook = await ui.find({ type: 'Text', text: /^hook$/ })
  expect([hook?.props.bold, hook?.props.color]).toEqual([true, THEME.inlineCode])
  expect((await ui.find({ type: 'Text', text: /titles not showing/ }))?.props.color).toBeUndefined()
  await ui.unmount()
})

test('a group line longer than the width is cut with an ellipsis, never wrapped', () => {
  expect(cutSegs([seg('▸ '), seg('Platforms you do not use'), seg('  13 · folded · Windows 6, Apple 3')], 30).map(p => p.text).join('')).toBe('▸ Platforms you do not use  1…')
  expect(cutSegs([seg('▾ MCP'), seg('  2 · all')], 30).map(p => p.text).join('')).toBe('▾ MCP  2 · all')
  expect(cutSegs([seg('▾ MCP'), seg('  2 · all')], 5).map(p => p.text)).toEqual(['▾ MCP'])
})

test('a group line one column too wide keeps its last piece cut to an ellipsis, within the width', () => {
  expect(cutSegs([seg('▾ MCP'), seg('  2 · all')], 6).map(p => p.text).join('')).toBe('▾ MCP…')
})

test('a tag naming one of your platforms stays with your platforms, even when notesHidden names it', () => {
  const look = resolveStyle({ ...DEFAULTS, notesPlatforms: 'windows' }).notes
  const groups = groupsOf(['Windows: Fixed long Bash commands', 'Fixed a crash on macOS'], patternsOf(look))
  expect(groups.map(g => [g.title, g.entries.map(e => e.body)])).toEqual([['Windows', ['Fixed long Bash commands']], ['Platforms you do not use', ['Fixed a crash on macOS']]])
})

test('every spelling of a subject\'s own tag joins it without a label', () => {
  const groups = groupsOf(['VS Code: Fixed a', 'VSCode Extension: Fixed b', '[VSCode] Fixed c', 'Hooks: Fixed d', 'SDK: Fixed e'], patternsOf(LOOK))
  expect(groups.flatMap(g => g.entries.map(e => [g.title, labelOf(e)]))).toEqual([['Hooks', undefined], ['Model and API', 'SDK'], ['VSCode', undefined], ['VSCode', undefined], ['VSCode', undefined]])
})

test('a notesTerms item or notesPlatformMark with an extra colon fails with its own rule', () => {
  expect(() => resolveStyle({ ...DEFAULTS, notesTerms: 'mcp:bold:accent:x' })).toThrow(/notesTerms must be comma-separated term:look:color items/)
  expect(() => resolveStyle({ ...DEFAULTS, notesPlatformMark: 'tint:accent:x' })).toThrow(/notesPlatformMark must be look:color/)
  expect(() => resolveStyle({ ...DEFAULTS, notesPlatformMark: 'tint:nocolor' })).toThrow(/notesPlatformMark must be look:color/)
})

test('every subject tag is a form tagKey can produce, so a [JetBrains] tag joins IDE', () => {
  expect(NOTES_SUBJECTS.flatMap(sub => sub.tags.filter(t => tagKey(t) !== t))).toEqual([])
  expect(() => checkedSubjects([...NOTES_SUBJECTS, { title: 'Broken', tags: ['jetbrains'], match: /x/, fold: 'open' }])).toThrow(/Broken: jetbrains \(a tag reads as jetbrain\)/)
  expect(() => checkedSubjects([...NOTES_SUBJECTS, { title: 'MCP', tags: [], match: /x/, fold: 'open' }])).toThrow(/^prismantis: the release-note subject MCP is listed twice$/)
  expect(groupsOf(['[JetBrains] Fixed the plugin panel'], patternsOf(LOOK)).map(g => g.title)).toEqual(['IDE'])
})

test('a view of several versions steps to the version older than its oldest and newer than its newest', async ($, on) => {
  ENGINE(on)
  changelogAt(on, `${CHANGELOG}\n## 2.1.9\n\n- Fixed older\n`)
  const shown = notesText(`${NOTES_TITLE} · 2.1.10 to 2.1.11, 2 versions since 2.1.9, the newest /changelog has shown you`, releasesOf(CHANGELOG).slice(1, 3))
  const ui = await $.ui.mount(output(shown))
  expect(await ui.find({ type: 'Button', label: '‹ 2.1.9' } as never)).toBeTruthy()
  await ui.press({ key: 'head.older' })
  expect(await ui.find({ type: 'Text', text: /^older$/ })).toBeTruthy()
  await ui.unmount()
})

test('a view of several versions offers the version newer than its newest', async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.10 to 2.1.11, 2 versions`, releasesOf(CHANGELOG).slice(1, 3))))
  await ui.press({ key: 'head.newer' })
  expect(await ui.find({ type: 'Text', text: /^2\.1\.12$/ })).toBeTruthy()
  await ui.unmount()
})

test('a view naming a version the cached changelog lacks says so and offers no step, instead of stepping from the newest', async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 3.0.0`, releasesOf(CHANGELOG.replace('## 2.1.12', '## 3.0.0')).slice(0, 1))))
  expect(await ui.find({ type: 'Text', text: /^· 3\.0\.0 not in the cached changelog, so no older or newer release to step to$/ })).toBeTruthy()
  const labels = (await ui.findAll({ type: 'Button' })).map(b => String(b.props.label))
  expect(labels.filter(l => /^‹ |›$|^newest /.test(l))).toEqual([])
  await ui.unmount()
})

const CLOUD = ['Bedrock: Fixed region names', 'Vertex AI: Fixed quota errors']

for (const [tagStyle, label] of [['sub', /^Cloud providers · Bedrock$/], ['label', /^ · Bedrock$/], ['lead', /^Bedrock: $/]] as const) {
  test(`an entry in the group of platforms you do not use shows its tag with notesTagStyle ${tagStyle}, so Bedrock and Vertex tell apart`, { options: { notesTagStyle: tagStyle } }, async ($, on) => {
    ENGINE(on)
    changelogAt(on, CHANGELOG)
    const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12`, [{ version: '2.1.12', entries: CLOUD }])))
    await ui.press({ key: 'fold.hidden' })
    expect(await ui.find({ type: 'Text', text: label })).toBeTruthy()
    await ui.unmount()
  })
}

test('with two or more platforms each tagged entry in your platforms names its platform; with one, the group title already does', () => {
  const entries = ['Windows: Fixed long Bash commands', 'Linux: Fixed the clipboard']
  const two = groupsOf(entries, patternsOf(resolveStyle({ ...DEFAULTS, notesPlatforms: 'linux, windows' }).notes))
  expect(two[0]!.entries.map(e => [e.body, labelOf(e)])).toEqual([['Fixed long Bash commands', 'Windows'], ['Fixed the clipboard', 'Linux']])
  const one = groupsOf(entries.slice(1), patternsOf(LOOK))
  expect(one[0]!.entries.map(labelOf)).toEqual([undefined])
})

test('a platform matches as its name is written, so notesPlatforms windows leaves split windows where it was', () => {
  const look = resolveStyle({ ...DEFAULTS, notesPlatforms: 'windows' }).notes
  const groups = groupsOf(['Fixed split windows losing focus', 'Fixed paths on Windows'], patternsOf(look))
  expect(groups.find(g => g.title === 'Windows')!.entries.map(e => e.body)).toEqual(['Fixed paths on Windows'])
  expect(groups.find(g => g.entries.some(e => e.body === 'Fixed split windows losing focus'))!.title).toBe(OTHER_SUBJECT)
  expect(patternsOf(look).platforms.map(p => p.look.term)).toEqual(['Windows'])
})

test('notesHidden naming one group twice stops the mod with a message naming the option and the group', () => {
  expect(() => resolveStyle({ ...DEFAULTS, notesHidden: 'Apple: macOS; Windows: WSL; Apple: iOS' })).toThrow(/^prismantis: notesHidden names the group "Apple" twice/)
})

test('a WSL2 tag reads as WSL: it joins your platforms when you use WSL, else the group of platforms you do not use', () => {
  const hidden = groupsOf(['WSL2: Fixed x'], patternsOf(resolveStyle(DEFAULTS).notes))
  expect(hidden.map(g => [g.title, g.entries.map(subOf)])).toEqual([['Platforms you do not use', ['Windows']]])
  const mine = groupsOf(['WSL2: Fixed x'], patternsOf(resolveStyle({ ...DEFAULTS, notesPlatforms: 'wsl' }).notes))
  expect(mine.map(g => [g.title, g.entries.map(e => e.body)])).toEqual([['WSL', ['Fixed x']]])
})

test('a platform or a term listed twice stops the mod with a message naming the option and the name', () => {
  expect(() => resolveStyle({ ...DEFAULTS, notesPlatforms: 'linux, windows, Linux' })).toThrow(/^prismantis: notesPlatforms names the platform "linux" twice/)
  expect(() => resolveStyle({ ...DEFAULTS, notesTerms: 'mcp:bold:accent, hook:bold:heading, mcp:tint:accent' })).toThrow(/^prismantis: notesTerms names "mcp" and "mcp", which match the same words/)
})

test('a notesTerms term that matches the words of an earlier one stops the mod, naming both', () => {
  expect(() => resolveStyle({ ...DEFAULTS, notesTerms: 'mod:bold:bullet, mods:bold:accent' })).toThrow(/^prismantis: notesTerms names "mod" and "mods", which match the same words/)
  expect(() => resolveStyle({ ...DEFAULTS, notesTerms: 'mcp:bold:bullet, MCP:bold:accent' })).toThrow(/^prismantis: notesTerms names "mcp" and "MCP", which match the same words/)
  expect(() => resolveStyle({ ...DEFAULTS, notesTerms: 'Windows:bold:bullet, windows:bold:accent' })).toThrow(/^prismantis: notesTerms names "Windows" and "windows", which match the same words/)
  expect(resolveStyle({ ...DEFAULTS, notesTerms: 'mod:bold:bullet, model:bold:accent' }).notes.terms.map(t => t.term)).toEqual(['mod', 'model'])
})

test('only a known change verb followed by a space is the kind of change, so an entry that opens on another -ed word keeps its subject', () => {
  const kinds = ['Managed-settings files now load first', 'Managed settings can now pin the model', 'Shared project permission rules now merge', 'Nested .claude/ directories now load', 'Introduced a new flag']
  expect(kinds.map(text => groupsOf([text], patternsOf(LOOK))[0]!.entries[0]!.split?.verb ?? null)).toEqual([null, null, null, null, 'Introduced'])
  expect(groupsOf(['Managed settings can now pin the model'], patternsOf(LOOK))[0]!.entries[0]!.body).toBe('Managed settings can now pin the model')
})

test('the verb column fits a ten-letter change verb with a gap before the text', { options: { notesKind: 'column' } }, async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const ui = await $.ui.mount(output(notesText(headingOf('2.1.12', ''), [{ version: '2.1.12', entries: ['Introduced a flag for mods'] }])))
  const column = (await ui.findAll({ type: 'Box' })).find(b => b.text === 'Introduced')
  expect(column?.props.width).toBeGreaterThan('Introduced'.length)
  await ui.unmount()
})

test('every heading is built by headingOf and read back by headParts', () => {
  expect(headParts(headingOf('2.1.11 to 2.1.12', '2 versions since 2.1.10'))).toEqual({ shown: '2.1.11 to 2.1.12', note: '2 versions since 2.1.10' })
  expect(headParts(headingOf('2.1.12', ''))).toEqual({ shown: '2.1.12', note: '' })
})

const CHANGELOG_FILE = '/home/me/.claude/cache/changelog.md'

test('the summary prompt names the versions shown oldest first', () => {
  expect(versionsText(['2.1.12'])).toBe('Claude Code 2.1.12')
  expect(versionsText(['2.1.12', '2.1.10', '2.1.11'])).toBe('Claude Code 2.1.10, 2.1.11 and 2.1.12')
})

test('the summary prompt has Claude read the setup first, then the changelog it names, and answer in the three groups, each item with its version and none under an empty group', () => {
  const text = summaryPrompt(['2.1.336', '2.1.335'], CHANGELOG_FILE)
  expect(text).toContain('Summarise what in Claude Code 2.1.335 and 2.1.336 matters for my own workflow.')
  expect(text).toContain(`Then go through every entry of Claude Code 2.1.335 and 2.1.336 in ${CHANGELOG_FILE} and keep only those`)
  for (const part of ['1. My CLAUDE.md files', '2. My settings.json files', '3. My installed plugins (`claude plugin list`) and my hooks', '4. The prismantis options notesTerms and notesPlatforms', 'Answer in exactly this shape:', '## Breaking for you', '## New features worth using', '## Fixes to things you use', '- <version>:', 'Write "none" under an empty heading']) expect(text).toContain(part)
})

const chipsIn = async (ui: Awaited<ReturnType<typeof mountNotes>>) => (await ui.findAll({ type: 'Text' })).filter(t => (t.children ?? []).join('') === SUMMARY_CHIP)

const summaryKeys = async (ui: Awaited<ReturnType<typeof mountNotes>>) => (await ui.findAll({ type: 'Button' })).filter(b => b.props.label === SUMMARY_NAME).map(b => String(b.props.key))

for (const surface of ['terminal', 'desktop'] as const) {
  test(`both navigation lines end in the magnifier: three cells, the glyph one cell, the link color on the softened link color, on ${surface}`, async ($, on) => {
    const ui = await mountNotes($, on, surface)
    expect(await summaryKeys(ui)).toEqual(['head.summary', 'foot.summary'])
    expect([width(SUMMARY_GLYPH), width(SUMMARY_CHIP)]).toEqual([1, 3])
    const chip = [THEME.link, softBand(THEME.link, resolveStyle(DEFAULTS).background)]
    expect((await chipsIn(ui)).map(c => [c.props.color, c.props.backgroundColor])).toEqual([chip, chip])
    await ui.unmount()
  })
}

const asked = (on: On) => {
  const sent: { text: string; asUser: boolean }[] = []
  on('prompt.submit', (_, e) => {
    sent.push({ text: e.text, asUser: e.origin.kind === 'plugin' && e.origin.asUser === true })
    return { text: e.text, context: e.context }
  })
  return sent
}

test("a press on the magnifier sends the summary prompt for the version on the line, framed as the plugin's; after ‹ it names the older one", async ($, on) => {
  const sent = asked(on)
  const ui = await mountNotes($, on)
  await ui.press({ key: 'head.summary' })
  await ui.press({ key: 'head.older' })
  await ui.press({ key: 'foot.summary' })
  expect(sent).toEqual([{ text: summaryPrompt(['2.1.12'], CHANGELOG_FILE), asUser: false }, { text: summaryPrompt(['2.1.11'], CHANGELOG_FILE), asUser: false }])
  await ui.unmount()
})

test('a view of several versions asks about all of them', async ($, on) => {
  const sent = asked(on)
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.10 to 2.1.11, 2 versions`, releasesOf(CHANGELOG).slice(1, 3))))
  await ui.press({ key: 'head.summary' })
  expect(sent.map(s => s.text)).toEqual([summaryPrompt(['2.1.11', '2.1.10'], CHANGELOG_FILE)])
  expect(sent[0]!.text).toContain('Claude Code 2.1.10 and 2.1.11')
  await ui.unmount()
})

test('with CLAUDE_CONFIG_DIR set, the summary prompt names the changelog the view read there', async ($, on) => {
  const sent = asked(on)
  ENGINE(on)
  mock.env(on, { HOME: '/home/me', CLAUDE_CONFIG_DIR: '/cfg' })
  const reads: string[] = []
  on('store.get', () => ({ value: undefined }))
  on('fs.read', (_, e) => {
    reads.push(e.path)
    return { value: CHANGELOG }
  })
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12, the newest`, releasesOf(CHANGELOG).slice(0, 1))))
  await ui.press({ key: 'head.summary' })
  expect(reads).toContain('/cfg/cache/changelog.md')
  expect(sent.map(s => s.text)).toEqual([summaryPrompt(['2.1.12'], '/cfg/cache/changelog.md')])
  await ui.unmount()
})

test('in a narrow terminal both navigation lines still end in the whole magnifier chip', async ($, on) => {
  ENGINE(on)
  changelogAt(on, CHANGELOG)
  const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12, the newest`, releasesOf(CHANGELOG).slice(0, 1)), 40))
  expect(await summaryKeys(ui)).toEqual(['head.summary', 'foot.summary'])
  expect(await chipsIn(ui)).toHaveLength(2)
  await ui.unmount()
})

const PROSE_80 = { proseCap: true, proseWidth: '80' } as const

const WIDE = columnsOf({ columns: 200 })

for (const [notesWidth, fits] of [['text', (w: number) => w > 80 && w < WIDE], ['row', (w: number) => w === 80], ['full', (w: number) => w === WIDE]] as const) {
  test(`with notesWidth ${notesWidth} in a 200-column terminal, both navigation lines and their magnifier sit inside the view's own width`, { options: { ...PROSE_80, notesWidth } }, async ($, on) => {
    ENGINE(on)
    changelogAt(on, CHANGELOG)
    const ui = await $.ui.mount(output(notesText(`${NOTES_TITLE} · 2.1.12, the newest`, releasesOf(CHANGELOG).slice(0, 1)), 200))
    const view = (await ui.findAll({ type: 'Box' })).find(b => typeof b.props.width === 'number' && nodesOf(b).some(n => n.props?.key === 'head.summary'))
    expect(view).toBeTruthy()
    const viewWidth = Number(view?.props.width)
    expect(fits(viewWidth)).toBe(true)
    const keys = nodesOf(view).map(n => n.props?.key)
    expect(['head.summary', 'foot.summary'].every(k => keys.includes(k))).toBe(true)
    expect(nodesOf(view).filter(n => typeof n.props?.width === 'number' && Number(n.props.width) > viewWidth)).toEqual([])
    await ui.unmount()
  })
}
