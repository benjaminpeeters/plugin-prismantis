import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'

export const sessionStandIns = (on: On, { messages = false }: { messages?: boolean } = {}): void => {
  on('session.start', () => ({ cwd: '/tmp' }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__prismantis__${e.name}` } }))
  if (messages) on('session.messages', () => ({ value: [] }))
}

export const sessionStarts = ($: Engine, surface: 'terminal' | 'desktop' = 'terminal') =>
  $.session.start({ cwd: '/tmp', surface, isInteractive: true })

export const startSession = async ($: Engine, on: On, options: { messages?: boolean } = {}): Promise<void> => {
  sessionStandIns(on, options)
  await sessionStarts($)
}

export const recordWrites = (on: On): string[] => {
  const written: string[] = []
  on('state.set', { plugin: 'prismantis' }, (_, e, next) => {
    written.push(e.key)
    return next(e)
  })
  return written
}
