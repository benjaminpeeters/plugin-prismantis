import type { CommandInfo, On, TurnStepToolUse } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { COMMAND_NEEDS, REMINDER_HEAD, handedCommands, reminderOf, handoffReminder, scanReply, unhanded } from '../hooks/handoff-check'
import { STEPS_TOOL } from '../hooks/steps'

const command = (name: string): CommandInfo => ({ name, description: name, source: 'builtin' })
const COMMANDS = ['compact', 'config', 'reload-plugins', 'release-notes', 'prismantis'].map(command)
const block = (...lines: string[]) => ['```handoff', ...lines, '```'].join('\n')

const missed = (answer: string, handed: string[] = []) => {
  const reply = scanReply(answer)
  return unhanded(reply.named, COMMANDS, [...handed, ...reply.handed])
}

test('a command named in prose or inline code is found, with or without arguments', () => {
  expect(missed('This is a good point for /compact.')).toEqual(['compact'])
  expect(missed('Run `/compact keep the plan` now, then `/config`.')).toEqual(['compact', 'config'])
  expect(missed('Done (/reload-plugins: loads it).')).toEqual(['reload-plugins'])
  expect(missed('Type /compact, and /compact again later.')).toEqual(['compact'])
})

test('a path, a URL, a file name and a word with a slash are not commands', () => {
  expect(missed('The log is in /tmp/compact and ~/compact, see ./compact or src/compact.')).toEqual([])
  expect(missed('Read https://example.com/compact and /compact/notes.md and /compact.md.')).toEqual([])
  expect(missed('Use `/config/settings.json` and either/or.')).toEqual([])
})

test('an unknown /word is not a command', () => {
  expect(missed('Run /frobnicate, or /tmp, or /compacted.')).toEqual([])
})

test('a ```handoff block and a ```draft block are not prose; another code block counts only for a line that starts with the command', () => {
  expect(missed(['Run this:', '```handoff', 'CLAUDE: /compact', '  # keeps the plan', '```'].join('\n'))).toEqual([])
  expect(missed(['Send this:', '```draft', '/compact keep the plan', '```'].join('\n'))).toEqual([])
  expect(missed(['```', '/compact keep the plan', '```'].join('\n'))).toEqual(['compact'])
  expect(missed(['```ts', "const name = '/compact'", '```'].join('\n'))).toEqual([])
  expect(missed(['~~~~handoff', 'CLAUDE: /config', '```', '/compact', '~~~~', 'then /reload-plugins'].join('\n'))).toEqual(['reload-plugins'])
})

test('a command handed over in the same turn is not named again, aliases included', () => {
  expect(missed('Then /compact, as on the card.', ['compact'])).toEqual([])
  expect(missed('See /changelog.')).toEqual(['changelog'])
  expect(missed('See /changelog.', ['release-notes'])).toEqual([])
  expect(unhanded(['release-notes'], [command('changelog')], [])).toEqual(['release-notes'])
})

test('a CLAUDE: entry of a ```handoff block in the same reply hands its command over; CMD: entries and a malformed block hand over nothing', () => {
  expect(scanReply(['Time for /compact.', block('CLAUDE: /compact keep the plan', '  # frees context')].join('\n')).handed).toEqual(['compact'])
  expect(missed(['Time for /compact.', block('CLAUDE: /compact keep the plan', '  # frees context')].join('\n'))).toEqual([])
  expect(missed(['Time for /compact.', block('CMD: ls', '  # lists the folder')].join('\n'))).toEqual(['compact'])
  expect(missed(['Time for /compact.', block('CLAUDE: /compact')].join('\n'))).toEqual(['compact'])
  expect(missed(['Time for /compact.', '```handoff', 'CLAUDE: /compact', '  # frees context'].join('\n'))).toEqual(['compact'])
  expect(scanReply(['```handoff', 'CLAUDE: /compact', '  # frees context', '```', 'and', '```handoff', 'CMD: ls', '  # lists', '```'].join('\n')).handed).toEqual(['compact'])
  expect(missed(['Time for /compact.', block('CLAUDE: /compact', '  # frees context'), block('CLAUDE: /config')].join('\n'))).toEqual(['compact'])
})

test('the handoff and steps tools hand over their Claude Code inputs; a refused call hands over nothing', () => {
  const uses: TurnStepToolUse[] = [
    { name: HANDOFF_TOOL, input: { entries: [{ kind: 'claude', where: 'here', command: '/compact keep the plan', purpose: 'Frees context' }, { kind: 'terminal', where: 'any terminal', command: 'ls', purpose: 'Lists' }] } },
    { name: STEPS_TOOL, input: { steps: [{ kind: 'claude', where: 'here', text: '/config' }, { kind: 'check', where: 'here', text: 'It opens' }] } },
    { name: HANDOFF_TOOL, input: { entries: [{ kind: 'claude', where: 'here', command: '/reload-plugins' }] } },
    { name: 'Read', input: { file_path: '/compact' } },
  ]
  expect(handedCommands(uses)).toEqual(['compact', 'config'])
})

test('the reminder speaks as prismantis, names each command and says to ignore it when they were only mentioned', () => {
  const one = handoffReminder({ names: ['compact'], problems: [] })
  expect(one.startsWith(REMINDER_HEAD)).toBe(true)
  expect(one).toContain('/compact in its text')
  expect(one).toContain('call the handoff tool now')
  expect(one).toContain('If it was only mentioned, ignore this reminder.')
  expect(handoffReminder({ names: ['compact', 'config'], problems: [] })).toContain('/compact, /config in its text instead of handing them over')
  expect(handoffReminder({ names: ['compact', 'config'], problems: [] })).toContain('If they were only mentioned, ignore this reminder.')
})

test('a command with a need of its own gets its sentence, only when it is named', () => {
  expect(handoffReminder({ names: ['compact', 'clear'], problems: [] })).toBe(
    'prismantis: your last reply named /compact, /clear in its text instead of handing them over with the handoff tool. If the user is to run them, call the handoff tool now: it draws a card they can run them from. Give /compact the instruction of what the summary must keep, written after the command: /compact <what to keep: the task, its state, the next step>. If they were only mentioned, ignore this reminder. Do not repeat the rest of your reply.',
  )
  expect(handoffReminder({ names: ['compact'], problems: [] })).toContain(COMMAND_NEEDS.compact!)
  expect(handoffReminder({ names: ['clear', 'config'], problems: [] })).not.toContain('/compact <what to keep')
  expect(handoffReminder({ names: [], problems: ['line 1 is outside any entry: x'] })).not.toContain('/compact <what to keep')
})

test('a malformed handoff block of the reply is read with its problems, and a sound one has none', () => {
  expect(scanReply(['Open it:', block('CLAUDE: ! xdg-open /tmp/x.pdf', '  # opens the paper')].join('\n')).problems).toEqual([
    'CLAUDE: ! xdg-open /tmp/x.pdf is a shell command, not a Claude Code input: drop the ! and put it in a CMD: entry (or the handoff tool with kind terminal)',
  ])
  expect(scanReply(block('CMD: xdg-open /tmp/x.pdf', '  # opens the paper')).problems).toEqual([])
  expect(scanReply('No block here.').problems).toEqual([])
  expect(scanReply(['```handoff', 'CLAUDE: plain words'].join('\n')).problems).toEqual([])
})

test('the block reminder speaks as prismantis, names each problem and asks for the entries again', () => {
  const problems = ['CLAUDE: plain words is not a Claude Code input: it must start with / (a shell command is keyed CMD:)', 'line 3 is outside any entry: x'] as const
  expect(handoffReminder({ names: [], problems })).toBe(
    "prismantis: your last reply's handoff block was not drawn as a card: CLAUDE: plain words is not a Claude Code input: it must start with / (a shell command is keyed CMD:); line 3 is outside any entry: x. Hand its entries over again, fixed: with the handoff tool, or in a corrected block. Do not repeat the rest of your reply.",
  )
})

test('with a bad block and named commands, the block comes first and only the commands may be left', () => {
  expect(handoffReminder({ names: ['compact'], problems: ['line 3 is outside any entry: x'] })).toBe(
    "prismantis: your last reply's handoff block was not drawn as a card: line 3 is outside any entry: x. Hand its entries over again, fixed: with the handoff tool, or in a corrected block. It also named /compact in its text instead of handing it over with the handoff tool. If the user is to run it, call the handoff tool now: it draws a card they can run it from. Give /compact the instruction of what the summary must keep, written after the command: /compact <what to keep: the task, its state, the next step>. If /compact was only mentioned, leave it. Do not repeat the rest of your reply.",
  )
  const two = handoffReminder({ names: ['clear', 'config'], problems: ['line 3 is outside any entry: x'] })
  expect(two).toContain('If /clear, /config were only mentioned, leave them.')
  expect(two).not.toContain('ignore this reminder')
})

test('a reminder needs a named command or a block problem', () => {
  expect(reminderOf([], [])).toBeUndefined()
  expect(reminderOf(['compact'], [])).toEqual({ names: ['compact'], problems: [] })
  expect(reminderOf([], ['line 1 is outside any entry: x'])).toEqual({ names: [], problems: ['line 1 is outside any entry: x'] })
})

const drawnProblems = async ($: Engine, text: string): Promise<string[]> => {
  const ui = await $.ui.mount({ plugin: 'prismantis', component: 'AssistantMessage', props: { text, isFirstOfReply: true }, viewport: { columns: 200, rows: 60 }, surface: 'terminal' })
  const rows = (await ui.findAll({ type: 'Text' })).flatMap(node => node.text.split('\n')).filter(row => row.startsWith('✗ handoff: ') && !row.includes('not drawn as a card'))
  await ui.unmount()
  return [...new Set(rows)].map(row => row.slice('✗ handoff: '.length))
}

test('the reminder names the problems the full drawing shows, line numbers included, for several blocks and an empty one', { options: { handoffRefused: 'full' } }, async $ => {
  const two = ['First:', '```handoff', 'CMD: ls', '  # lists', '```', 'Then:', '```handoff', 'CLAUDE: /compact', '  # frees context', 'stray text', 'CLAUDE: ! open x.pdf', '  # opens it', '```'].join('\n')
  const read = scanReply(two).problems
  expect(read).toEqual([
    'line 6 is outside any entry: stray text',
    'CLAUDE: ! open x.pdf is a shell command, not a Claude Code input: drop the ! and put it in a CMD: entry (or the handoff tool with kind terminal)',
  ])
  expect(await drawnProblems($, two)).toEqual(read)
  const empty = ['Nothing:', '```handoff', '```'].join('\n')
  expect(scanReply(empty).problems).toEqual(['no CLAUDE: or CMD: entry'])
  expect(await drawnProblems($, empty)).toEqual(['no CLAUDE: or CMD: entry'])
  const withEmpty = ['```handoff', 'CMD: ls', '  # lists', '```', '```handoff', '```'].join('\n')
  expect(scanReply(withEmpty).problems).toEqual([])
  expect(await drawnProblems($, withEmpty)).toEqual([])
})

const start = async ($: Engine, on: On, steps: { answer: string; toolUses: TurnStepToolUse[] }[] = [], refuse = false) => {
  const clock = mock.clock(on, { now: new Date(2026, 11, 20, 9, 30).getTime() })
  on('session.messages', () => ({ value: [] }))
  on('command.list', () => ({ value: COMMANDS }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', async (_$, e) => ({ text: e.answer }))
  on('turn.step', async function* (_$, e) {
    return { turnId: e.turnId, index: e.index, ...(steps[e.index] ?? { answer: '', toolUses: [] }), stopReason: 'end_turn' as const, usage: null }
  })
  on('tool.call', () => ({ result: 'ok' }))
  const prompts: string[] = []
  on('prompt.submit', (_$, e) => {
    prompts.push(e.text)
    return refuse ? { drop: 'refused in this test' } : { text: e.text, context: e.context }
  })
  const toasts: string[] = []
  on('ui.toast', (_$, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  mock.env(on, {})
  on('session.start', () => ({ cwd: '/tmp' }))
  await $.session.start({ cwd: '/tmp', surface: 'terminal', isInteractive: true })
  return { prompts, toasts, settle: clock.settle }
}

const step = async ($: Engine, turnId: string, index: number, agentId?: string) => {
  const stream = $.turn.step({ turnId, index, model: 'claude', messageCount: 1, ...(agentId === undefined ? {} : { agentId }) })
  for await (const _ of stream) void _
  return stream.result
}

const turn = async ($: Engine, turnId: string, text: string, answer: string, opts: { agentId?: string; steps?: number; reason?: 'answer' | 'aborted' } = {}) => {
  const agent = opts.agentId === undefined ? {} : { agentId: opts.agentId }
  await $.turn.start({ text, turnId, ...agent })
  for (let i = 0; i < (opts.steps ?? 0); i++) await step($, turnId, i, opts.agentId)
  const reason = opts.reason ?? 'answer'
  await $.turn.complete({ answer, durationMs: 1000, isAborted: reason === 'aborted', turnId, reason, ...agent })
}

test('a reply naming /compact in prose sends one prismantis reminder naming it', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. This is a good point for /compact.')
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['compact'], problems: [] })])
})

test('a reply naming a command in inline code sends the reminder', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'what next?', 'Run `/reload-plugins` to load it.')
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['reload-plugins'], problems: [] })])
})

test('a path, an unknown /word and a command handed over in a ```handoff block send nothing', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'where?', 'It wrote /tmp/claude/tests/out.txt.')
  await turn($, 't2', 'and?', 'Try /frobnicate.')
  await turn($, 't3', 'next?', ['Time for /compact:', '```handoff', 'CLAUDE: /compact', '  # keeps the plan', '```'].join('\n'))
  await settle()
  expect(prompts).toEqual([])
})

test('a command handed over through the handoff tool in the same turn sends nothing', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const card = { entries: [{ kind: 'claude', where: 'here', command: '/compact keep the plan', purpose: 'Frees context' }] }
  const { prompts, settle } = await start($, on, [{ answer: 'Here:', toolUses: [{ name: HANDOFF_TOOL, input: card }] }, { answer: 'The /compact card is above.', toolUses: [] }])
  await turn($, 't1', 'next?', 'The /compact card is above.', { steps: 2 })
  await settle()
  expect(prompts).toEqual([])
})

test('a command handed over in an earlier turn does not count for a later one', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const card = { entries: [{ kind: 'claude', where: 'here', command: '/compact', purpose: 'Frees context' }] }
  const { prompts, settle } = await start($, on, [{ answer: '', toolUses: [{ name: HANDOFF_TOOL, input: card }] }])
  await turn($, 't1', 'next?', 'Card above.', { steps: 1 })
  await turn($, 't2', 'and now?', 'Now /compact.')
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['compact'], problems: [] })])
})

test('the turn the reminder starts never sends another, even when it names the command again', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact.')
  await settle()
  expect(prompts.length).toBe(1)
  await turn($, 't2', prompts[0]!, 'I only meant you could run /compact later.')
  await settle()
  expect(prompts.length).toBe(1)
  await turn($, 't3', 'ok', 'Go ahead with /compact.')
  await settle()
  expect(prompts.length).toBe(2)
})

test('a prompt the user pastes with the reminder\'s words in it, no reminder sent, is checked like any other', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', handoffReminder({ names: ['compact'], problems: [] }), 'Run /compact when you are ready.')
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['compact'], problems: [] })])
})

test('a prompt the user queued before the reminder ran is checked, and the reminder\'s turn after it is still exempt', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact.')
  await settle()
  await turn($, 't2', 'also bump the version', 'Bumped. Now /config.')
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['compact'], problems: [] }), handoffReminder({ names: ['config'], problems: [] })])
  await turn($, 't3', prompts[0]!, 'I only meant /compact as an option.')
  await turn($, 't4', prompts[1]!, 'I only meant /config as an option.')
  await settle()
  expect(prompts.length).toBe(2)
  await turn($, 't5', 'ok', 'Go ahead with /compact.')
  await settle()
  expect(prompts.length).toBe(3)
})

test('a reminder still waiting does not exempt a prompt carrying another reminder\'s words', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact.')
  await settle()
  await turn($, 't2', handoffReminder({ names: ['config'], problems: [] }), 'Run /compact when ready.')
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['compact'], problems: [] }), handoffReminder({ names: ['compact'], problems: [] })])
})

test('a reminder that could not be sent leaves the next turn checked', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, toasts, settle } = await start($, on, [], true)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact.')
  await settle()
  expect(toasts).toContain('prismantis: could not remind Claude to hand over /compact: refused in this test')
  await turn($, 't2', 'ok', 'Go ahead with /compact.')
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['compact'], problems: [] }), handoffReminder({ names: ['compact'], problems: [] })])
})

test('an interrupted turn sends nothing', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact', { reason: 'aborted' })
  await settle()
  expect(prompts).toEqual([])
})

test('a subagent\'s turn sends nothing', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 'a1', 'look', 'Tell the user to run /compact.', { agentId: 'helper' })
  await settle()
  expect(prompts).toEqual([])
})

test('with handoff off nothing is checked', { options: { handoff: false } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. This is a good point for /compact.')
  await settle()
  expect(prompts).toEqual([])
})

const PAPER = ['Open the paper:', block('CLAUDE: ! xdg-open /home/me/papers/a-long-name.pdf', '  # opens it')].join('\n')

const PAPER_PROBLEM = 'CLAUDE: ! xdg-open /home/me/papers/a-long-name.pdf is a shell command, not a Claude Code input: drop the ! and put it in a CMD: entry (or the handoff tool with kind terminal)'

test('a reply ending with a malformed handoff block sends one reminder naming the problem, and the reply to it is not checked', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'open the paper', PAPER)
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: [], problems: [PAPER_PROBLEM] })])
  expect(prompts[0]).toContain(PAPER_PROBLEM)
  await turn($, 't2', prompts[0]!, PAPER)
  await settle()
  expect(prompts.length).toBe(1)
})

test('a named command and a malformed block in one reply send one reminder naming both', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'next?', `Then /compact.\n\n${PAPER}`)
  await settle()
  expect(prompts).toEqual([handoffReminder({ names: ['compact'], problems: [PAPER_PROBLEM] })])
})

test('a block reminder that could not be sent says so', { options: { handoffReminder: 'prompt' } }, async ($, on) => {
  const { toasts, settle } = await start($, on, [], true)
  await turn($, 't1', 'open the paper', PAPER)
  await settle()
  expect(toasts).toContain('prismantis: could not remind Claude to fix its handoff block: refused in this test')
})

test('with handoff off a malformed block sends nothing', { options: { handoff: false } }, async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'open the paper', PAPER)
  await settle()
  expect(prompts).toEqual([])
})
