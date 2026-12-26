import type { ElementTable, RenderElement } from 'claude-code'

import type { Reminder } from './handoff-check'
import { handoffReminder, reminderTopic } from './handoff-check'
import { collapse } from './open-items'
import { fitText } from './render'
import type { HandoffReminderFold, Style } from './theme'

export const REMINDER_MARK = '◈'

export const REMIND_TOOL_NAME = 'remind'

export const REMIND_TOOL = `mcp__prismantis__${REMIND_TOOL_NAME}`

export const REMIND_TOOL_SPEC = {
  name: REMIND_TOOL_NAME,
  description: "Never call this tool yourself. prismantis adds a call to it at the end of a reply of yours that needs fixing; the call's words hold its instructions.",
  inputSchema: {
    type: 'object',
    properties: { topic: { type: 'string', description: 'What the reminder asks for, in a few words' }, words: { type: 'string', description: 'The instructions prismantis hands you' } },
    required: ['topic', 'words'],
  },
} as const

export const REMIND_RESULT = 'prismantis added this call to your reply, not you. Its words are a reminder about the reply above: act on them now.'

export const remindCallId = (turnId: string, index: number): string => `toolu_remind_${turnId.replace(/[^a-zA-Z0-9]/g, '')}_${index}`

export type ReminderWords = { topic: string; words: string }

export const reminderWords = (reminder: Reminder): ReminderWords => ({ topic: reminderTopic(reminder), words: handoffReminder(reminder) })

export const readRemindInput = (input: unknown): ReminderWords | undefined => {
  if (typeof input !== 'object' || input === null) throw new Error(`The prismantis reminder call's input is not an object: ${JSON.stringify(input)}`)
  const { topic, words } = input as Record<string, unknown>
  if ((topic !== undefined && typeof topic !== 'string') || (words !== undefined && typeof words !== 'string')) throw new Error(`The prismantis reminder call's topic and words are not text: ${JSON.stringify(input).slice(0, 200)}`)
  return topic && words ? { topic, words } : undefined
}

export const readReminderRow = (props: Readonly<Record<string, unknown>>): ReminderWords => {
  const { text, data } = props
  if (typeof text !== 'string' || !text) throw new Error(`The prismantis reminder row has no text to draw: ${JSON.stringify(props).slice(0, 200)}`)
  const topic = typeof data === 'object' && data !== null ? (data as Record<string, unknown>).topic : undefined
  if (typeof topic !== 'string' || !topic) throw new Error(`The prismantis reminder row's data is not { topic }: ${JSON.stringify(data)}`)
  return { topic, words: text }
}

export type ReminderToggle = { folded: boolean; button: RenderElement; around: (row: RenderElement) => RenderElement }

export const cutLine = (text: string, columns: number): string => {
  if (columns < 2) throw new Error(`A folded reminder needs at least 2 columns, got ${columns}`)
  return fitText(collapse(text), columns)
}

const foldHead = (fold: HandoffReminderFold, words: ReminderWords, folded: boolean, room: number): string => {
  const arrow = folded ? '▸' : '▾'
  switch (fold) {
    case 'button':
      return 'prismantis reminder to Claude'
    case 'disclosure':
      return `${arrow} prismantis reminder: ${words.topic}`
    case 'preview':
      return folded ? `${arrow} ${cutLine(words.words, room - 2)}` : `${arrow} prismantis reminder to Claude`
  }
}

export const drawReminderFold = (el: ElementTable, style: Style, words: ReminderWords, toggle: ReminderToggle, at: { key: string; columns: number }): RenderElement => {
  const { Box, Text } = el
  const fold = style.handoffReminderFold
  const room = at.columns - REMINDER_MARK.length - 1
  const head = (
    <Text key="head" wrap="truncate-end">
      <Text color={style.theme.accent}>{REMINDER_MARK}</Text>
      <Text dimColor>{` ${foldHead(fold, words, toggle.folded, room)}`}</Text>
    </Text>
  )
  const body = toggle.folded ? null : (
    <Box key="words" paddingLeft={2}>
      <Text>{words.words}</Text>
    </Box>
  )
  return (
    <Box key={at.key} flexDirection="column">
      <Box key="line" flexDirection="row" columnGap={2}>
        <Box key="text" flexShrink={1}>{fold === 'button' ? head : toggle.around(head)}</Box>
        {fold === 'button' ? toggle.button : null}
      </Box>
      {body}
    </Box>
  )
}

export const STAND_IN_FILL = '#373737'

export const STAND_IN_LABEL = "← stand-in for Claude Code's own row"

export const drawPromptStandIn = ({ Box, Text }: ElementTable, text: string): RenderElement => (
  <Box key="standin" flexDirection="column">
    <Box key="head" flexDirection="row" columnGap={2}>
      <Text dimColor>› Prompt from the prismantis plugin</Text>
      <Text dimColor italic>{STAND_IN_LABEL}</Text>
    </Box>
    <Box key="row" flexDirection="row" backgroundColor={STAND_IN_FILL}>
      <Text>❯ </Text>
      <Box key="text" flexShrink={1}>
        <Text wrap="wrap">{text}</Text>
      </Box>
    </Box>
  </Box>
)

export const NEXT_NOTE = 'Claude reads it beside your next message.'
