import type { SessionMessage } from 'claude-code'

import type { ContinuingStep, HandoffFlow, TurnWindow } from '../types'
import { withRecord } from './clock'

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

type EndCard = HandoffFlow['ends'][string][number]

export const NO_FLOW: HandoffFlow = { continued: {}, ends: {}, mixed: {} }

export const nextHandoffOnly = (prev: boolean, toolNames: readonly string[], text: string, tool: string): boolean => {
  if (toolNames.length) return toolNames.every(name => name === tool)
  return text ? false : prev
}

type FlowTurn = { pending: EndCard[]; followed: EndCard[]; last: string | undefined; handoffOnly: boolean }

const flowStep = (flow: HandoffFlow, turn: FlowTurn, m: SessionMessage, tool: string, refused: ReadonlySet<string>): void => {
  const text = m.text.trim()
  const uses = m.toolUses.filter(use => !refused.has(use.tool_use_id))
  if (text) {
    if (turn.handoffOnly) flow.continued[text] = true
    turn.followed.push(...turn.pending)
    turn.pending = []
    turn.last = text
  }
  turn.pending.push(...uses.filter(use => use.tool === tool).map(use => ({ id: use.tool_use_id, input: use.input })))
  turn.handoffOnly = nextHandoffOnly(turn.handoffOnly, uses.map(use => use.tool), text, tool)
}

const closeTurn = (flow: HandoffFlow, turn: FlowTurn | undefined): void => {
  if (!turn?.last || turn.followed.length === 0) return
  flow.ends[turn.last] = turn.followed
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

export const handoffFlow = (messages: readonly SessionMessage[], tool: string): HandoffFlow => {
  const flow: HandoffFlow = { continued: {}, ends: {}, mixed: {} }
  const refused = new Set(messages.flatMap(m => (m.toolResults ?? []).filter(result => result.isError).map(result => result.tool_use_id)))
  let turn: FlowTurn | undefined
  for (const m of messages) {
    if (isTurnStart(m)) {
      closeTurn(flow, turn)
      turn = { pending: [], followed: [], last: undefined, handoffOnly: false }
    }
    if (m.role === 'user') continue
    if (turn) flowStep(flow, turn, m, tool, refused)
  }
  closeTurn(flow, turn)
  for (const text of repeated(messages)) if (Object.hasOwn(flow.continued, text) || Object.hasOwn(flow.ends, text)) flow.mixed[text] = true
  return withFlow(NO_FLOW, flow)
}

export const continuesAt = (steps: readonly ContinuingStep[], drawnAt: number): boolean =>
  steps.some(step => step.at <= drawnAt && (step.end === undefined || drawnAt <= step.end))

export const endStep = (steps: readonly ContinuingStep[], turnId: string, index: number, at: number): ContinuingStep[] =>
  steps.map(step => (step.turnId === turnId && step.index === index && step.end === undefined ? { ...step, end: at } : step))

const recent = <T>(record: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(record).slice(-KEEP))

const unmixed = <T>(record: Record<string, T>, mixed: Record<string, true>): Record<string, T> =>
  recent(Object.fromEntries(Object.entries(record).filter(([text]) => !Object.hasOwn(mixed, text))))

export const withFlow = (kept: HandoffFlow, found: HandoffFlow): HandoffFlow => {
  const mixed = recent({ ...kept.mixed, ...found.mixed })
  return {
    continued: unmixed({ ...kept.continued, ...found.continued }, mixed),
    ends: unmixed({ ...kept.ends, ...found.ends }, mixed),
    mixed,
  }
}

const isOpen = (window: TurnWindow | undefined): window is TurnWindow => window !== undefined && window.end === undefined

const withLast = (windows: TurnWindow[], last: TurnWindow): TurnWindow[] => [...windows.slice(0, -1), last]

export const openWindow = (windows: TurnWindow[], turnId: string, at: number): TurnWindow[] => {
  const last = windows[windows.length - 1]
  if (isOpen(last) && last.turnId === turnId) return windows
  return withRecord(isOpen(last) ? withLast(windows, { ...last, end: at }) : windows, { turnId, start: at })
}

export const toolInWindow = (windows: TurnWindow[], at: number): TurnWindow[] => {
  const last = windows[windows.length - 1]
  return isOpen(last) && last.tool === undefined ? withLast(windows, { ...last, tool: at }) : windows
}

export const closeWindow = (windows: TurnWindow[], turnId: string, at: number): TurnWindow[] => {
  const last = windows[windows.length - 1]
  return isOpen(last) && last.turnId === turnId ? withLast(windows, { ...last, end: at }) : windows
}

export const isStep = (windows: readonly TurnWindow[], steps: Readonly<Record<string, true>>, drawnAt: number, text: string): boolean => {
  const window = windows.findLast(w => w.start <= drawnAt && (w.end === undefined || drawnAt <= w.end))
  if (window) return window.tool !== undefined && window.tool <= drawnAt
  return Object.hasOwn(steps, text)
}
