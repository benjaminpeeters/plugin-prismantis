import type { ElementTable, RenderElement, SessionMessage } from 'claude-code'

import type { CommandItem, CommandShell, PinItem } from '../types'
import type { Block } from './markdown'
import { inlineText, parse, parseInline } from './markdown'
import { collapse } from './open-items'
import { commandLine } from './cards'
import { isObject } from './places'
import { headingColor } from './render'
import type { Style } from './theme'

export const PIN_GLYPH = '\u{F0403}'

export const pinInk = (style: Style): string | undefined => headingColor(style.theme, 4)

export const replyInk = (style: Style): string | undefined => style.theme.replyBullet ?? style.theme.accent

export const PIN_ROW = 'prismantis.pin'

export type ReplyPinOn = { reply: string; at: number; on: true; line: string }

export type ReplyPinOff = { reply: string; at: number; on: false }

export type CommandPinOn = { command: string; card: string; shell: CommandShell; at: number; on: true; line: string }

export type CommandPinOff = { command: string; at: number; on: false }

export type PinOn = ReplyPinOn | CommandPinOn

export type PinEvent = PinOn | ReplyPinOff | CommandPinOff

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''

const isAt = (data: Record<string, unknown>): boolean => typeof data.at === 'number' && Number.isFinite(data.at)

const hasKeys = (data: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(data).length === keys.length && keys.every(key => key in data)

const isReplyPinData = (data: Record<string, unknown>): boolean =>
  isText(data.reply) && isAt(data) && (data.on === true ? hasKeys(data, ['reply', 'at', 'on', 'line']) && isText(data.line) : data.on === false && hasKeys(data, ['reply', 'at', 'on']))

const isShell = (value: unknown): value is CommandShell => value === 'claude' || value === 'terminal'

const isCommandPinData = (data: Record<string, unknown>): boolean =>
  isText(data.command) &&
  isAt(data) &&
  (data.on === true ? hasKeys(data, ['command', 'card', 'shell', 'at', 'on', 'line']) && isText(data.card) && isShell(data.shell) && isText(data.line) : data.on === false && hasKeys(data, ['command', 'at', 'on']))

const isPinEvent = (data: unknown): data is PinEvent => isObject(data) && (isReplyPinData(data) || isCommandPinData(data))

export const pinKey = (subject: string, at: number): string => `p:${subject}:${at}`

const subjectOf = (pin: PinEvent): string => ('reply' in pin ? pin.reply : pin.command)

const pinEvents = (rows: readonly SessionMessage[]): PinEvent[] =>
  rows
    .filter(row => row.name === PIN_ROW)
    .map(row => {
      if (!isPinEvent(row.data)) throw new Error(`prismantis: a ${PIN_ROW} row of this session holds ${JSON.stringify(row.data)}, not { reply, at, on: true, line }, { reply, at, on: false }, { command, card, shell, at, on: true, line } or { command, at, on: false }: the band cannot list the pins`)
      return row.data
    })

const itemOf = (pin: PinOn): PinItem => {
  const subject = subjectOf(pin)
  const base = { kind: 'pin' as const, id: pinKey(subject, pin.at), at: pin.at, line: pin.line, subject }
  return 'reply' in pin ? { ...base, what: 'reply' } : { ...base, what: 'command', shell: pin.shell, target: pin.card }
}

export const pinsFrom = (rows: readonly SessionMessage[]): PinItem[] => {
  const pins = new Map<string, PinItem>()
  for (const pin of pinEvents(rows)) {
    const subject = subjectOf(pin)
    pins.delete(subject)
    if (pin.on) pins.set(subject, itemOf(pin))
  }
  return [...pins.values()]
}

export const isPinOpen = (pins: readonly PinItem[], subject: string): boolean => pins.some(pin => pin.subject === subject)

export const pinnedSubjects = (pins: readonly PinItem[]): string[] => pins.map(pin => pin.subject).sort()

export const pinnedAgain = (rows: readonly SessionMessage[], ids: readonly string[], at: number): PinOn[] =>
  pinEvents(rows).flatMap(pin => (pin.on && ids.includes(pinKey(subjectOf(pin), pin.at)) ? [{ ...pin, at }] : []))

export const pinOff = (reply: string, at: number): ReplyPinOff => ({ reply, at, on: false })

export const commandPinOff = (command: string, at: number): CommandPinOff => ({ command, at, on: false })

export const pinOffOf = (pin: PinItem, at: number): PinEvent => (pin.what === 'command' ? commandPinOff(pin.subject, at) : pinOff(pin.subject, at))

export const commandPinOf = (item: CommandItem, at: number): CommandPinOn => ({ command: item.id, card: item.target, shell: item.shell, at, on: true, line: commandLine(item.command) })

const HL = { numbers: false, paths: false }

const firstLine = (text: string): string => collapse(text.split('\n').find(line => line.trim() !== '') ?? '')

const blockLine = (block: Block): string => {
  switch (block.kind) {
    case 'heading':
      return collapse(inlineText(block.inline))
    case 'paragraph':
      return collapse(inlineText(parseInline(firstLine(block.raw), HL)))
    case 'list':
      return collapse(inlineText(block.items[0]?.inline ?? []))
    case 'quote':
    case 'alert':
      return block.blocks.map(blockLine).find(line => line !== '') ?? ''
    case 'code':
    case 'table':
    case 'rule':
    case 'notes':
      return ''
  }
}

export const pinLine = (text: string): string => {
  const line = parse(text, HL).map(blockLine).find(found => found !== '') ?? firstLine(text)
  if (!line) throw new Error('prismantis: a reply with no text cannot be pinned')
  return line
}

export const pinOf = (reply: string, text: string, at: number): ReplyPinOn => ({ reply, at, on: true, line: pinLine(text) })

export const PIN_LABEL = 'pin this reply: add it to the band above the prompt, to jump back to it'

export const UNPIN_LABEL = 'unpin this reply: take it out of the band'

export const COMMAND_PIN_LABEL = 'pin this command: keep it in the band above the prompt, run or not, to jump back to its card'

export const COMMAND_UNPIN_LABEL = 'unpin this command: the band then keeps it only until you run or copy it'

export const commandPinLabel = (pinned: boolean): string => (pinned ? COMMAND_UNPIN_LABEL : COMMAND_PIN_LABEL)

export type ReplyIcon = { el: ElementTable; style: Style; pinned: boolean; press: () => void }

export const drawReplyIcon = (r: ReplyIcon): RenderElement => (
  <r.el.Button key="reply.pin" plain label={r.pinned ? UNPIN_LABEL : PIN_LABEL} onPress={() => r.press()}>
    {r.pinned ? <r.el.Text key="glyph" bold color={pinInk(r.style)}>{PIN_GLYPH}</r.el.Text> : <r.el.Text key="glyph" color={replyInk(r.style)}>{r.style.replyIcon}</r.el.Text>}
    <r.el.Text key="gap"> </r.el.Text>
  </r.el.Button>
)
