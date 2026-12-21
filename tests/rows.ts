import type { Engine } from 'claude-code/testing'

import { TURN_FOOTER } from '../hooks/turns'

export const stored = ($: Engine, uuid: string, text: string) =>
  $.session.append({ message: { type: 'assistant', role: 'assistant', content: [{ type: 'text', text }] }, door: 'response', origin: { kind: 'model', model: 'claude' }, uuid })

export const promptRow = ($: Engine, uuid: string, text: string) =>
  $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'text', text }] }, door: 'prompt', origin: { kind: 'composer' }, uuid })

export const footerRow = ($: Engine, uuid: string) =>
  $.session.append({ message: { type: 'system', name: TURN_FOOTER, content: [] }, door: 'notice', origin: { kind: 'engine' }, uuid })

export const toolUseRow = ($: Engine, uuid: string) =>
  $.session.append({ message: { type: 'assistant', role: 'assistant', content: [{ type: 'tool_use', id: `t-${uuid}`, name: 'Read', input: {} }] }, door: 'response', origin: { kind: 'model', model: 'claude' }, uuid })

export const toolResultRow = ($: Engine, uuid: string) =>
  $.session.append({ message: { type: 'user', role: 'user', content: [{ type: 'tool_result', tool_use_id: `t-${uuid}`, content: 'ok' }] }, door: 'tool-result', origin: { kind: 'tool', tool: 'Read' }, uuid })
