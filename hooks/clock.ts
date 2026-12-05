import type { Clock } from './theme'

export type Sent = { text: string; at: number }
export type TurnEnd = { durationMs: number; at: number }

const KEEP = 500
const SLACK_MS = 2000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const two = (n: number) => String(n).padStart(2, '0')

export const timeText = (at: number, clock: Clock): string => {
  const d = new Date(at)
  const h = d.getHours()
  return clock === '12h' ? `${h % 12 === 0 ? 12 : h % 12}:${two(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}` : `${two(h)}:${two(d.getMinutes())}`
}

export const clockText = (at: number, now: number, clock: Clock): string => {
  const d = new Date(at)
  const time = timeText(at, clock)
  const today = new Date(now)
  const isToday = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate()
  return isToday ? time : `${MONTHS[d.getMonth()]} ${d.getDate()} ${time}`
}

export const promptKey = (text: string) => text.trim().replace(/\s+/g, ' ').slice(0, 300)

export const withRecord = <T>(list: readonly T[], record: T): T[] => [...list, record].slice(-KEEP)

export const sentAt = (sent: readonly Sent[], text: string, drawnAt: number): number | undefined => {
  const key = promptKey(text)
  return sent.findLast(one => one.text === key && one.at <= drawnAt)?.at
}

export const endedAt = (ends: readonly TurnEnd[], durationMs: number, drawnAt: number): number | undefined => turnOf(ends, durationMs, drawnAt)?.at

// The record of the turn a footer closes: the closest duration, ended before the footer was drawn.
export const turnOf = <T extends TurnEnd>(ends: readonly T[], durationMs: number, drawnAt: number): T | undefined => {
  let best: T | undefined
  for (const end of ends) {
    if (end.at > drawnAt) continue
    const gap = Math.abs(end.durationMs - durationMs)
    if (gap <= SLACK_MS && (best === undefined || gap <= Math.abs(best.durationMs - durationMs))) best = end
  }
  return best
}

// A turn's final answer, for the footer's copy button; fewer kept than turn ends, as each holds a reply.
export type TurnReply = TurnEnd & { text: string }

const KEEP_REPLIES = 50

export const withReply = (list: readonly TurnReply[], reply: TurnReply): TurnReply[] => [...list, reply].slice(-KEEP_REPLIES)
