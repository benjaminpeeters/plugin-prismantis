import type { SessionMessage } from 'claude-code'

import type { MarkFlow, RowPlace, StoredPlace, TurnWindow } from '../types'

type Turn = { texts: { text: string; afterTool: boolean }[]; hasTools: boolean }

const KEEP = 500

const isTurnStart = (m: SessionMessage): boolean => m.role === 'user' && m.text.trim() !== '' && !m.toolResults?.length

const turnsOf = (messages: readonly SessionMessage[]): Turn[] => {
  const turns: Turn[] = []
  for (const m of messages) {
    if (isTurnStart(m)) turns.push({ texts: [], hasTools: false })
    if (m.role === 'user') continue
    const turn = turns[turns.length - 1]
    if (!turn) continue
    const text = m.text.trim()
    if (text) turn.texts.push({ text, afterTool: turn.hasTools })
    if (m.toolUses.length) turn.hasTools = true
  }
  return turns
}

export const stepTexts = (messages: readonly SessionMessage[]): Record<string, true> => {
  const steps = new Set<string>()
  const others = new Set<string>()
  for (const turn of turnsOf(messages).slice(-KEEP)) for (const { text, afterTool } of turn.texts) (afterTool ? steps : others).add(text)
  const marks: Record<string, true> = {}
  for (const text of steps) if (!others.has(text)) marks[text] = true
  return marks
}

export const NO_FLOW: MarkFlow = { continued: {}, mixed: {} }

export const nextMarkOnly = (prev: boolean, toolNames: readonly string[], text: string, tools: readonly string[]): boolean => {
  if (toolNames.length) return toolNames.every(name => tools.includes(name))
  return text ? false : prev
}

const repeated = (messages: readonly SessionMessage[]): Set<string> => {
  const seen = new Set<string>()
  const again = new Set<string>()
  for (const m of messages) {
    const text = m.role === 'assistant' ? m.text.trim() : ''
    if (text) (seen.has(text) ? again : seen).add(text)
  }
  return again
}

export const refusedIds = (messages: readonly SessionMessage[]): Set<string> =>
  new Set(messages.flatMap(m => (m.toolResults ?? []).filter(result => result.isError).map(result => result.tool_use_id)))

export const markFlow = (messages: readonly SessionMessage[], tools: readonly string[]): MarkFlow => {
  const flow: MarkFlow = { continued: {}, mixed: {} }
  const refused = refusedIds(messages)
  let markOnly = false
  for (const m of messages) {
    if (isTurnStart(m)) markOnly = false
    if (m.role === 'user') continue
    const text = m.text.trim()
    if (text && markOnly) flow.continued[text] = true
    markOnly = nextMarkOnly(markOnly, m.toolUses.filter(use => !refused.has(use.tool_use_id)).map(use => use.tool), text, tools)
  }
  for (const text of repeated(messages)) if (Object.hasOwn(flow.continued, text)) flow.mixed[text] = true
  return withFlow(NO_FLOW, flow)
}

const recent = <T>(record: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(record).slice(-KEEP))

const unmixed = <T>(record: Record<string, T>, mixed: Record<string, true>): Record<string, T> =>
  recent(Object.fromEntries(Object.entries(record).filter(([text]) => !Object.hasOwn(mixed, text))))

export const withFlow = (kept: MarkFlow, found: MarkFlow): MarkFlow => {
  const mixed = recent({ ...kept.mixed, ...found.mixed })
  return {
    continued: unmixed({ ...kept.continued, ...found.continued }, mixed),
    mixed,
  }
}

export const toolSeen = (window: TurnWindow | null): TurnWindow | null => (window === null || window.hasTool ? window : { ...window, hasTool: true })

export const windowClosed = (window: TurnWindow | null, turnId: string): TurnWindow | null => (window?.turnId === turnId ? null : window)

export const TURN_FOOTER = 'turn_duration'

export type AppendedRow = { type: string; isMeta?: true; content: readonly { type: string }[] }

export const drawsAsMessage = (door: string, row: AppendedRow): boolean => {
  if (row.isMeta === true) return false
  if (row.type === 'user') return door === 'prompt' || door === 'delivery'
  return row.type === 'assistant' && door === 'response' && row.content.some(block => block.type === 'text')
}

export const stepKey = (turnId: string, index: number): string => `${turnId}:${index}`

export const placeOf = (openSteps: readonly string[], window: TurnWindow | null): StoredPlace => {
  if (openSteps.length > 0) return 'continuing'
  if (window === null) return 'outside'
  return window.hasTool ? 'after-tool' : 'before-tool'
}

export const markedIn = (index: readonly string[], id: string, max: number): { index: string[]; evicted: string[] } => {
  const kept = [...index.filter(other => other !== id), id]
  const over = Math.max(0, kept.length - max)
  return { index: kept.slice(over), evicted: kept.slice(0, over) }
}

export type FooterSide = { kind: 'row'; row: string } | { kind: 'ended'; at: number }

export type FooterPair = { kind: 'idle' } | FooterSide

export type FooterMark = { row: string; at: number }

export const paired = (pair: FooterPair, side: FooterSide): { pair: FooterPair; mark?: FooterMark } => {
  if (side.kind === 'row' && pair.kind === 'ended') return { pair: { kind: 'idle' }, mark: { row: side.row, at: pair.at } }
  if (side.kind === 'ended' && pair.kind === 'row') return { pair: { kind: 'idle' }, mark: { row: pair.row, at: side.at } }
  return { pair: side }
}

export const isStep = (place: RowPlace, steps: Readonly<Record<string, true>>, text: string): boolean => {
  if (place === 'outside' || place === 'earlier') return Object.hasOwn(steps, text)
  return place === 'after-tool'
}
