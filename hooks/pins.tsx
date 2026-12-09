import type { ElementTable, RenderElement, SessionMessage } from 'claude-code'

import type { PinItem } from '../types'
import type { Block } from './markdown'
import { inlineText, parse, parseInline } from './markdown'
import { collapse } from './open-items'
import { isObject } from './places'
import { headingColor } from './render'
import type { Style } from './theme'

export const PIN_GLYPH = '\u{F0403}'

export const pinInk = (style: Style): string | undefined => headingColor(style.theme, 4)

export const replyInk = (style: Style): string | undefined => style.theme.replyBullet ?? style.theme.accent

export const PIN_ROW = 'prismantis.pin'

export type PinOn = { reply: string; at: number; on: true; line: string }

export type PinOff = { reply: string; at: number; on: false }

export type PinEvent = PinOn | PinOff

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''

const isStamped = (data: Record<string, unknown>): boolean => isText(data.reply) && typeof data.at === 'number' && Number.isFinite(data.at)

const isPinOn = (data: unknown): data is PinOn => isObject(data) && Object.keys(data).length === 4 && isStamped(data) && data.on === true && isText(data.line)

const isPinOff = (data: unknown): data is PinOff => isObject(data) && Object.keys(data).length === 3 && isStamped(data) && data.on === false

export const pinKey = (reply: string, at: number): string => `p:${reply}:${at}`

const pinEvents = (rows: readonly SessionMessage[]): PinEvent[] =>
  rows
    .filter(row => row.name === PIN_ROW)
    .map(row => {
      if (!isPinOn(row.data) && !isPinOff(row.data)) throw new Error(`prismantis: a ${PIN_ROW} row of this session holds ${JSON.stringify(row.data)}, not { reply, at, on: true, line } or { reply, at, on: false }: the band cannot list the pinned replies`)
      return row.data
    })

export const pinsFrom = (rows: readonly SessionMessage[]): PinItem[] => {
  const pins = new Map<string, PinItem>()
  for (const pin of pinEvents(rows)) {
    pins.delete(pin.reply)
    if (pin.on) pins.set(pin.reply, { kind: 'pin', id: pinKey(pin.reply, pin.at), at: pin.at, line: pin.line, target: pin.reply })
  }
  return [...pins.values()]
}

export const isPinOpen = (pins: readonly PinItem[], reply: string): boolean => pins.some(pin => pin.target === reply)

export const pinnedReplies = (pins: readonly PinItem[]): string[] => pins.map(pin => pin.target).sort()

export const pinnedAgain = (rows: readonly SessionMessage[], ids: readonly string[], at: number): PinOn[] =>
  pinEvents(rows).flatMap(pin => (pin.on && ids.includes(pinKey(pin.reply, pin.at)) ? [{ ...pin, at }] : []))

export const pinOff = (reply: string, at: number): PinEvent => ({ reply, at, on: false })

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

export const pinOf = (reply: string, text: string, at: number): PinOn => ({ reply, at, on: true, line: pinLine(text) })

export const PIN_LABEL = 'pin this reply: add it to the band above the prompt, to jump back to it'

export const UNPIN_LABEL = 'unpin this reply: take it out of the band'

export type ReplyIcon = { el: ElementTable; style: Style; pinned: boolean; press: () => void }

export const drawReplyIcon = (r: ReplyIcon): RenderElement => (
  <r.el.Button key="reply.pin" plain label={r.pinned ? UNPIN_LABEL : PIN_LABEL} onPress={() => r.press()}>
    {r.pinned ? <r.el.Text key="glyph" bold color={pinInk(r.style)}>{PIN_GLYPH}</r.el.Text> : <r.el.Text key="glyph" color={replyInk(r.style)}>{r.style.replyIcon}</r.el.Text>}
    <r.el.Text key="gap"> </r.el.Text>
  </r.el.Button>
)
