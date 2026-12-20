import type { CommandInfo, On, TurnStepToolUse } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import { HANDOFF_TOOL } from '../hooks/handoff'
import { REMINDER_HEAD, handedCommands, handoffReminder, scanReply, unhanded } from '../hooks/handoff-check'
import { STEPS_TOOL } from '../hooks/steps'

const command = (name: string): CommandInfo => ({ name, description: name, source: 'builtin' })
const COMMANDS = ['compact', 'config', 'reload-plugins', 'release-notes', 'prismantis'].map(command)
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
  const block = (...lines: string[]) => ['```handoff', ...lines, '```'].join('\n')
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

test('the reminder speaks as prismantis, names each command and offers the one-line answer', () => {
  const one = handoffReminder(['compact'])
  expect(one.startsWith(REMINDER_HEAD)).toBe(true)
  expect(one).toContain('/compact in its text')
  expect(one).toContain('call the handoff tool now')
  expect(one).toContain('If it was only mentioned, say so in one line.')
  expect(handoffReminder(['compact', 'config'])).toContain('/compact, /config in its text instead of handing them over')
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

test('a reply naming /compact in prose sends one prismantis reminder naming it', async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. This is a good point for /compact.')
  await settle()
  expect(prompts).toEqual([handoffReminder(['compact'])])
})

test('a reply naming a command in inline code sends the reminder', async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'what next?', 'Run `/reload-plugins` to load it.')
  await settle()
  expect(prompts).toEqual([handoffReminder(['reload-plugins'])])
})

test('a path, an unknown /word and a command handed over in a ```handoff block send nothing', async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'where?', 'It wrote /tmp/claude/tests/out.txt.')
  await turn($, 't2', 'and?', 'Try /frobnicate.')
  await turn($, 't3', 'next?', ['Time for /compact:', '```handoff', 'CLAUDE: /compact', '  # keeps the plan', '```'].join('\n'))
  await settle()
  expect(prompts).toEqual([])
})

test('a command handed over through the handoff tool in the same turn sends nothing', async ($, on) => {
  const card = { entries: [{ kind: 'claude', where: 'here', command: '/compact keep the plan', purpose: 'Frees context' }] }
  const { prompts, settle } = await start($, on, [{ answer: 'Here:', toolUses: [{ name: HANDOFF_TOOL, input: card }] }, { answer: 'The /compact card is above.', toolUses: [] }])
  await turn($, 't1', 'next?', 'The /compact card is above.', { steps: 2 })
  await settle()
  expect(prompts).toEqual([])
})

test('a command handed over in an earlier turn does not count for a later one', async ($, on) => {
  const card = { entries: [{ kind: 'claude', where: 'here', command: '/compact', purpose: 'Frees context' }] }
  const { prompts, settle } = await start($, on, [{ answer: '', toolUses: [{ name: HANDOFF_TOOL, input: card }] }])
  await turn($, 't1', 'next?', 'Card above.', { steps: 1 })
  await turn($, 't2', 'and now?', 'Now /compact.')
  await settle()
  expect(prompts).toEqual([handoffReminder(['compact'])])
})

test('the turn the reminder starts never sends another, even when it names the command again', async ($, on) => {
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

test('a prompt the user pastes with the reminder\'s words in it, no reminder sent, is checked like any other', async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', handoffReminder(['compact']), 'Run /compact when you are ready.')
  await settle()
  expect(prompts).toEqual([handoffReminder(['compact'])])
})

test('a prompt the user queued before the reminder ran is checked, and the reminder\'s turn after it is still exempt', async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact.')
  await settle()
  await turn($, 't2', 'also bump the version', 'Bumped. Now /config.')
  await settle()
  expect(prompts).toEqual([handoffReminder(['compact']), handoffReminder(['config'])])
  await turn($, 't3', prompts[0]!, 'I only meant /compact as an option.')
  await turn($, 't4', prompts[1]!, 'I only meant /config as an option.')
  await settle()
  expect(prompts.length).toBe(2)
  await turn($, 't5', 'ok', 'Go ahead with /compact.')
  await settle()
  expect(prompts.length).toBe(3)
})

test('a reminder still waiting does not exempt a prompt carrying another reminder\'s words', async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact.')
  await settle()
  await turn($, 't2', handoffReminder(['config']), 'Run /compact when ready.')
  await settle()
  expect(prompts).toEqual([handoffReminder(['compact']), handoffReminder(['compact'])])
})

test('a reminder that could not be sent leaves the next turn checked', async ($, on) => {
  const { prompts, toasts, settle } = await start($, on, [], true)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact.')
  await settle()
  expect(toasts).toContain('prismantis: could not remind Claude to hand over /compact: refused in this test')
  await turn($, 't2', 'ok', 'Go ahead with /compact.')
  await settle()
  expect(prompts).toEqual([handoffReminder(['compact']), handoffReminder(['compact'])])
})

test('an interrupted turn sends nothing', async ($, on) => {
  const { prompts, settle } = await start($, on)
  await turn($, 't1', 'commit it', 'Committed. Time for /compact', { reason: 'aborted' })
  await settle()
  expect(prompts).toEqual([])
})

test('a subagent\'s turn sends nothing', async ($, on) => {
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
