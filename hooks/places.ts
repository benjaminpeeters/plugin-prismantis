export const HERE = 'here'

export const ANY_TERMINAL = 'any terminal'

export const CARD_KINDS = ['claude', 'terminal', 'type', 'do', 'check', 'tell'] as const

export type CardKind = (typeof CARD_KINDS)[number]

export const PLACE_KINDS = ['terminal', 'claude', 'other'] as const

export type PlaceKind = (typeof PLACE_KINDS)[number]

export type PlaceName = string & { readonly placeName: true }

export type Opening = { name: PlaceName; is: PlaceKind }

export type Places = ReadonlyMap<string, PlaceKind>

export type Where = typeof HERE | typeof ANY_TERMINAL | PlaceName

export type TerminalWhere = Exclude<Where, typeof HERE>

export const PLACE_NAME = 40

export const SHORT_LINE = 60

const GENERIC_WORDS = new Set(['a', 'an', 'the', 'other', 'another', 'new', 'second', 'different', 'claude', 'code', 'session', 'terminal', 'tab', 'window', 'shell', 'pane', 'here', 'this', 'any'])

export const isVagueName = (name: string): boolean => name.toLowerCase().split(/\s+/).every(word => GENERIC_WORDS.has(word))

export const isHere = (name: string): boolean => name.toLowerCase() === HERE || name.toLowerCase() === 'this session'

export const WHERE_SCHEMA = {
  type: 'string',
  description:
    'Required: where the user does it. "here" for this session; else the name of a place: one an earlier card or step opened (in this call or an earlier call of the session), or the place this card opens itself (where equal to opens.name: Open a new terminal tab, or a command for a new terminal tab). A terminal command never runs "here". "any terminal" is only for a lone terminal command that nothing after it uses: no opens, and never in a steps call of more than one step.',
} as const

export const OPENS_SCHEMA = {
  type: 'object',
  description:
    'Set on the card that brings up a new place, and only there: name is how every later card refers to it (name places by kind and number, counted per kind across the conversation: "Shell #1", "Session #1", then "Shell #2"; never "another session"); is says what it is. A terminal command running claude --name "<name>" opens a Claude session that shows that name. Give where the same name when the card happens in the place it opens.',
  properties: {
    name: { type: 'string', maxLength: PLACE_NAME },
    is: { type: 'string', enum: [...PLACE_KINDS] },
  },
  required: ['name', 'is'],
  additionalProperties: false,
} as const

export const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)

export const without = <T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> => Object.fromEntries(Object.entries(record).filter(([k]) => k !== key))

export const withEntry = <T>(record: Readonly<Record<string, T>>, key: string, value: T | undefined): Record<string, T> =>
  value === undefined ? without(record, key) : { ...without(record, key), [key]: value }

export const trimmed = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.trim() : undefined)

export const doubled = (names: readonly string[]): string | undefined => names.find((name, i) => names.indexOf(name) !== i)

export const oneOf =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    (list as readonly unknown[]).includes(value)

export const oneLine = (at: string, name: string, value: unknown, max: number, rest?: string): string[] => {
  if (value === undefined) return []
  const text = trimmed(value)
  if (text === undefined) return [`${at}.${name} is not text`]
  if (text.includes('\n')) return [`${at}.${name} is more than one line${rest ? `: keep it to one, ${rest}` : ''}`]
  return text.length > max ? [`${at}.${name} has ${text.length} characters, over ${max}${rest ? `: shorten it, ${rest}` : ''}`] : []
}

export const verbatim = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value.replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, '') : undefined)

export type Opened = { thisCall: Set<string> } & ({ check: 'call'; open: Map<string, PlaceKind> } | { check: 'render' })

export const openedFrom = (earlier: Places | 'drawn'): Opened =>
  earlier === 'drawn' ? { check: 'render', thisCall: new Set() } : { check: 'call', open: new Map(earlier), thisCall: new Set() }

export const noteOpening = (opened: Opened, opening: Opening | undefined): void => {
  if (opening === undefined) return
  if (opened.check === 'call') opened.open.set(opening.name, opening.is)
  opened.thisCall.add(opening.name)
}

const isNamed = (name: string): boolean => !isHere(name) && name.toLowerCase() !== ANY_TERMINAL && !isVagueName(name)

export const placeName = (name: string): PlaceName => {
  if (!isNamed(name)) throw new Error(`"${name}" is not a place name: name a place by kind and number, such as "Shell #1"`)
  return name as PlaceName
}

export const terminalWhere = (at: string, where: Where): TerminalWhere => {
  if (where === HERE) throw new Error(`${at} is a terminal command here, which the place check refuses before this point`)
  return where
}

const isPlaceKind = oneOf(PLACE_KINDS)

export const openingOf = (at: string, raw: unknown, thisCall: ReadonlySet<string>): { opening?: Opening; problems: string[] } => {
  if (raw === undefined) return { problems: [] }
  if (!isObject(raw)) return { problems: [`${at}.opens is not an object with name and is`] }
  const name = trimmed(raw.name)
  const problems = [
    ...Object.keys(raw).filter(k => k !== 'name' && k !== 'is').map(k => `${at}.opens.${k} is not a field (use name, is)`),
    ...(name === undefined ? [`${at}.opens.name is missing or empty`] : []),
    ...(name !== undefined && !isNamed(name) ? [`${at}.opens.name "${name}" does not tell places apart: name it by kind and number, such as "Session #2"`] : []),
    ...(name !== undefined && name.length > PLACE_NAME ? [`${at}.opens.name has ${name.length} characters, over ${PLACE_NAME}`] : []),
    ...(name !== undefined && thisCall.has(name) ? [`${at}.opens.name "${name}" is already open in this call: use it in where, or open a place with another name`] : []),
    ...(isPlaceKind(raw.is) ? [] : [`${at}.opens.is must be one of ${PLACE_KINDS.join(', ')}`]),
  ]
  return problems.length || name === undefined || !isPlaceKind(raw.is) ? { problems } : { opening: { name: placeName(name), is: raw.is }, problems: [] }
}

export const whereOf = (at: string, raw: unknown): { where?: Where; problems: string[] } => {
  const given = trimmed(raw)
  if (raw !== undefined && given === undefined) return { problems: [`${at}.where is not text`] }
  if (given === undefined) return { problems: [`${at}.where is missing: every card says where it happens ("here" for this session, or a place's name)`] }
  if (isHere(given)) return { where: HERE, problems: [] }
  if (given.toLowerCase() === ANY_TERMINAL) return { where: ANY_TERMINAL, problems: [] }
  return isVagueName(given) ? { problems: [`${at}.where "${given}" does not say which place: give its name, such as "Session #2", or "here" for this session`] } : { where: placeName(given), problems: [] }
}

type PlaceOf = PlaceKind | 'here' | undefined

const placeKindOf = (where: string, opening: Opening | undefined, open: Places): PlaceOf => {
  if (where === HERE) return 'here'
  if (opening?.name === where) return opening.is
  return open.get(where)
}

const kindProblems = (at: string, kind: CardKind, where: string, place: PlaceKind | 'here'): string[] => {
  const what = place === 'here' ? 'in this session' : `in ${where}, ${place === 'claude' ? 'a Claude session' : place === 'other' ? 'a place that is not a terminal' : 'a terminal'}`
  if (kind === 'terminal' && place !== 'terminal') return [`${at} is a terminal command ${what}: a terminal command runs in a terminal; open one (opens is terminal) and give its name in where`]
  if (kind === 'claude' && place !== 'here' && place !== 'claude') return [`${at} is a Claude Code input ${what}: give "here" or a place opened with is claude`]
  return []
}

const anyProblems = (at: string, kind: CardKind, opening: Opening | undefined): string[] => [
  ...(kind === 'terminal' ? [] : [`${at}.where "${ANY_TERMINAL}" is only for a terminal command: give "here" or a place's name`]),
  ...(opening === undefined ? [] : [`${at} runs in "${ANY_TERMINAL}" but opens a place: a later card that uses it needs a named terminal; open one (opens is terminal, the same name in where)`]),
]

export const placeProblems = (at: string, kind: CardKind, where: Where, opening: Opening | undefined, opened: Opened): string[] => {
  if (where === ANY_TERMINAL) return anyProblems(at, kind, opening)
  if (kind === 'tell' && where !== HERE) return [`${at} is a tell step in ${where}: what the user tells you is typed here; give where "here"`]
  const place = placeKindOf(where, opening, opened.check === 'call' ? opened.open : new Map())
  if (place !== undefined) return kindProblems(at, kind, where, place)
  if (opened.check === 'render') return []
  return [`${at}.where "${where}" is a place nothing opened: open it first (opens on the card that brings it up, or on this card with where equal to its name), or use "here" for this session`]
}

export const anyTerminalProblems = (at: (i: number) => string, wheres: readonly (string | undefined)[], what: string): string[] =>
  wheres.flatMap((where, i) => (where === ANY_TERMINAL ? [`${at(i)}.where "${ANY_TERMINAL}" is only for a lone terminal command, ${what}: name the terminal (opens on the card that brings it up) and use that name`] : []))

export const opensElsewhere = (where: string | undefined, opening: Opening | undefined): opening is Opening => opening !== undefined && opening.name !== where

