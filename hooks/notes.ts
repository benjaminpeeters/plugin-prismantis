import type { FoldState } from '../types'
import { doubled } from './places'
import type { MarkLook } from './render'
import type { Theme } from './theme'

export const NOTES_SHOWN = 'changelog'

export const NOTES_RUN_ID = 'release-notes'

const COMMAND_ALIASES: readonly (readonly string[])[] = [[NOTES_RUN_ID, NOTES_SHOWN]]

export const runName = (name: string): string => COMMAND_ALIASES.find(group => group.includes(name))?.[0] ?? name

export const NOTES_COMMAND_COLORS = ['link', 'codeString', 'emphasis', 'codeFlag', 'inlineCode'] as const

export type NotesCommandColor = (typeof NOTES_COMMAND_COLORS)[number]

export const NOTES_KINDS = ['column', 'column-added', 'glyph', 'glyph-added', 'glyph-column'] as const

export type NotesKind = (typeof NOTES_KINDS)[number]

export const NOTES_TAG_STYLES = ['label', 'sub', 'lead', 'none'] as const

export type NotesTagStyle = (typeof NOTES_TAG_STYLES)[number]

export const NOTES_ADDED = ['green', 'bright', 'strong'] as const

export type NotesAdded = (typeof NOTES_ADDED)[number]

export const NOTES_SMALL_TAGS = ['own', 'other'] as const

export type NotesSmallTags = (typeof NOTES_SMALL_TAGS)[number]

export const NOTES_WIDTHS = ['text', 'row', 'full'] as const

export type NotesWidth = (typeof NOTES_WIDTHS)[number]

export const NOTES_ASKS = ['edge', 'after'] as const

export type NotesAsk = (typeof NOTES_ASKS)[number]

export const NOTES_PLATFORM_NAMES = { linux: 'Linux', macos: 'macOS', windows: 'Windows', wsl: 'WSL', ios: 'iOS', android: 'Android' } as const

export type PlatformName = keyof typeof NOTES_PLATFORM_NAMES

export const isPlatformName = (name: string): name is PlatformName => Object.hasOwn(NOTES_PLATFORM_NAMES, name)

const everyFold = <T extends readonly FoldState[]>(states: T & ([Exclude<FoldState, T[number]>] extends [never] ? unknown : never)): T => states

export const FOLD_STATES = everyFold(['folded', 'important', 'open'] as const)

export type TermColor = { token: keyof Theme } | { value: string }

export type Mark = { look: MarkLook; color: TermColor }

export type TermLook = Mark & { term: string }

export type PlatformGroup = { name: string; terms: readonly string[] }

export type NotesLook = {
  terms: readonly TermLook[]
  platformMark: Mark
  hidden: readonly PlatformGroup[]
  platforms: readonly PlatformName[]
  commandColor: NotesCommandColor
  kind: NotesKind
  tagStyle: NotesTagStyle
  added: NotesAdded
  smallTags: NotesSmallTags
  width: NotesWidth
  askAt: NotesAsk
}

export const NOTES_TITLE = 'Claude Code release notes'

export const NOTES_CAP = 5

export const NOTES_SEEN = 'notesSeen'

export const PICK_ARG = 'pick'

export const PICK_CHOICES = 4

export type Release = { version: string; entries: string[] }

export const releasesOf = (text: string): Release[] => {
  const releases: Release[] = []
  for (const line of text.split('\n')) {
    const head = /^## +(\S+)/.exec(line)
    if (head) releases.push({ version: head[1]!, entries: [] })
    else if (line.startsWith('- ') && releases.length > 0) releases.at(-1)!.entries.push(line.slice(2).trim())
  }
  return releases
}

export const isNewer = (a: string, b: string): boolean => {
  const x = a.split('.').map(Number)
  const y = b.split('.').map(Number)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d !== 0) return d > 0
  }
  return false
}

export type ReleasePick = { ok: true; releases: Release[]; heading: string } | { ok: false; error: string }

const span = (releases: Release[]): string =>
  releases.length === 1 ? releases[0]!.version : `${releases.at(-1)!.version} to ${releases[0]!.version}`

export const pickReleases = (all: Release[], arg: string, seen: string | undefined): ReleasePick => {
  const newest = all[0]
  if (!newest) return { ok: false, error: 'The changelog holds no `## <version>` section.' }
  const wanted = arg.trim().replace(/^v/, '')
  if (wanted) {
    const found = all.find(r => r.version === wanted)
    return found ? { ok: true, releases: [found], heading: headingOf(found.version, '') } : { ok: false, error: `No version ${wanted} in the changelog. The newest is ${newest.version}; versions run from ${all.at(-1)!.version}.` }
  }
  if (seen === undefined) return { ok: true, releases: [newest], heading: headingOf(newest.version, 'the newest') }
  const unseen = all.filter(r => isNewer(r.version, seen))
  if (unseen.length === 0) return { ok: true, releases: [newest], heading: headingOf(newest.version, `the newest; nothing newer since /${NOTES_SHOWN} showed it`) }
  const shown = unseen.slice(0, NOTES_CAP)
  const since = `since ${seen}, the newest /${NOTES_SHOWN} has shown you`
  const versions = unseen.length === 1 ? '1 version' : `${unseen.length} versions`
  const count = unseen.length > NOTES_CAP ? `the ${NOTES_CAP} newest of ${versions} ${since}` : `${versions} ${since}`
  return { ok: true, releases: shown, heading: headingOf(span(shown), count) }
}

export const notesText = (heading: string, releases: Release[]): string =>
  [heading, ...releases.map(r => [`## ${r.version}`, ...r.entries.map(e => `- ${e}`)].join('\n'))].join('\n\n')

export const seenAfter = (seen: string | undefined, releases: Release[]): string | undefined => {
  const top = releases[0]?.version
  return top !== undefined && (seen === undefined || isNewer(top, seen)) ? top : undefined
}

export type Versions = readonly [string, ...string[]]

export type NotesView = { shown: string; note: string; entries: string[]; versions: Versions }

export const notesViewOf = (text: string): NotesView | null => {
  const at = text.indexOf(NOTES_TITLE)
  if (at < 0) return null
  const rest = text.slice(at)
  const { shown, note } = headParts(rest.split('\n')[0]!.trim())
  const releases = releasesOf(rest)
  const entries = releases.flatMap(r => r.entries)
  const [first, ...later] = releases.map(r => r.version)
  return first !== undefined && entries.length > 0 ? { shown, note, entries, versions: [first, ...later] } : null
}

export const releaseView = (release: Release): NotesView => ({ shown: release.version, note: '', entries: release.entries, versions: [release.version] })

export const withNote = (view: NotesView, note: string): NotesView => ({ ...view, note: view.note === '' ? note : `${view.note}, ${note}` })

export type HeadParts = { shown: string; note: string }

const HEAD_LEAD = `${NOTES_TITLE} · `

export const headingOf = (shown: string, note: string): string => (note === '' ? `${HEAD_LEAD}${shown}` : `${HEAD_LEAD}${shown}, ${note}`)

export const headParts = (heading: string): HeadParts => {
  const rest = heading.startsWith(HEAD_LEAD) ? heading.slice(HEAD_LEAD.length) : heading
  const comma = rest.indexOf(', ')
  return comma < 0 ? { shown: rest, note: '' } : { shown: rest.slice(0, comma), note: rest.slice(comma + 2) }
}

const BRACKET_TAG = /^\[([^\]]+)\]\s*/

const COLON_TAG = /^([A-Za-z][\w.-]*(?: [\w.-]+){0,4}):\s+/

export const CHANGE_VERBS = [
  'Added', 'Fixed', 'Improved', 'Changed', 'Removed', 'Updated', 'Reduced', 'Reverted', 'Renamed', 'Hardened', 'Enhanced', 'Introduced', 'Enabled', 'Restored',
  'Increased', 'Decreased', 'Simplified', 'Released', 'Moved', 'Migrated', 'Disabled', 'Upgraded', 'Unshipped', 'Suppressed', 'Shortened', 'Merged', 'Documented', 'Clarified',
  'Switched', 'Stopped', 'Silenced', 'Reserved', 'Redesigned', 'Preserved', 'Optimized', 'Exposed', 'Dropped', 'Dimmed', 'Corrected', 'Combined', 'Capped', 'Bounded', 'Blocked',
  'Aligned', 'Addressed', 'Replaced', 'Expanded', 'Extended', 'Polished', 'Refined', 'Tightened', 'Raised', 'Lowered', 'Allowed', 'Unified',
] as const

const VERB = `(?:${CHANGE_VERBS.join('|')})`

const CHANGE_VERB = new RegExp(`^${VERB}$`)

const VERB_LEAD = new RegExp(`^(${VERB})\\s+`)

const NOT_TAG = /^(Introducing|Fix|Faster|Quieter)$/

const TAG_ALIASES: Readonly<Record<string, string>> = {
  vertexai: 'vertex',
  otel: 'opentelemetry',
  wsl2: 'wsl',
  claudecodeweb: 'claudecodeontheweb',
  vscodeextension: 'vscode',
}

export const tagKey = (name: string): string => {
  const key = name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '')
  return TAG_ALIASES[key] ?? key
}

export type Tag = { key: string; name: string }

export const tagOf = (text: string): { tag: Tag; body: string } | null => {
  const bracket = BRACKET_TAG.exec(text)
  const colon = bracket ? null : COLON_TAG.exec(text)
  const found = bracket ?? colon
  if (!found) return null
  const name = found[1]!.trim()
  const first = name.split(' ')[0]!
  if (colon && (CHANGE_VERB.test(first) || NOT_TAG.test(first))) return null
  const body = text.slice(found[0].length)
  return { tag: { key: tagKey(name), name }, body: body.charAt(0).toUpperCase() + body.slice(1) }
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const suffixes = (term: string): string => (/(s|x|z|ch|sh)$/i.test(term) ? '(?:es|ed|ing)?' : '(?:s|ed|ing)?')

export const termPattern = (term: string): RegExp =>
  new RegExp(`(?<![\\w])${escape(term)}${suffixes(term)}(?![\\w])`, /[A-Z]/.test(term) ? '' : 'i')

export const everywhere = (pattern: RegExp): RegExp => new RegExp(pattern.source, `${pattern.flags}g`)

const names = (text: string, terms: readonly RegExp[]): boolean => terms.some(t => text.search(t) >= 0)

export const PLATFORM_SUBJECT = 'Your platforms'

export const OTHER_SUBJECT = 'Other'

export type SubjectMatch = RegExp | 'platforms' | 'rest'

export type Subject = { title: string; tags: readonly string[]; match: SubjectMatch; fold: FoldState }

export const checkedSubjects = (subjects: readonly Subject[]): readonly Subject[] => {
  const twice = doubled(subjects.map(s => s.title))
  if (twice !== undefined) throw new Error(`prismantis: the release-note subject ${twice} is listed twice`)
  const stray = subjects.flatMap(s => s.tags.filter(t => tagKey(t) !== t).map(t => `${s.title}: ${t} (a tag reads as ${tagKey(t)})`))
  if (stray.length > 0) throw new Error(`prismantis: these release-note subject tags can never match a tag: ${stray.join('; ')}`)
  const count = (match: SubjectMatch) => subjects.filter(s => s.match === match).length
  if (count('platforms') !== 1 || count('rest') !== 1) throw new Error('prismantis: the release-note subjects need exactly one platforms subject and one rest subject')
  return subjects
}

export const NOTES_SUBJECTS: readonly Subject[] = checkedSubjects([
  { title: 'Breaking changes', tags: ['breakingchange'], match: /breaking change/i, fold: 'open' },
  { title: PLATFORM_SUBJECT, tags: [], match: 'platforms', fold: 'open' },
  { title: 'Mods and plugins', tags: ['mod', 'plugin', 'pluginmarketplace', 'pluginmanifest', 'skill', 'customslashcommand', 'slashcommand', 'outputstyle'], match: /\bmods?\b|plugin|marketplace|\bskills?\b/i, fold: 'open' },
  { title: 'Hooks', tags: ['hook', 'stophook'], match: /\bhooks?\b/i, fold: 'open' },
  { title: 'Sandbox and permissions', tags: ['sandbox', 'security', 'automode', 'askpermission', 'planmode', 'opusplanmode', 'enterprisepolicy'], match: /sandbox|permission|allowlist|auto mode|bypass|approv|\btrust/i, fold: 'open' },
  { title: 'MCP', tags: ['mcp'], match: /\bmcp\b/i, fold: 'open' },
  { title: 'Agents and sessions', tags: ['agent', 'subagent', 'agentview', 'agentteam', 'backgroundsession', 'backgroundcommand', 'crosssessionmessaging', 'sendmessage'], match: /agent|teammate|background session|\/loop|schedul|worktree/i, fold: 'open' },
  { title: 'Terminal and UI', tags: ['vimmode', 'fullscreenmode', 'voicemode', 'uiimprovement', 'ui', 'statusline', 'customizablestatusline', 'dialog', 'rewindmenu', 'bash', 'bashtool', 'shell'], match: /fullscreen|terminal|transcript|prompt|scroll|typeahead|status ?line|keybind|\bvim\b|voice|render|\btui\b|theme|paste|clipboard/i, fold: 'open' },
  { title: 'Settings and CLI', tags: ['setting', 'opentelemetry'], match: /setting|config|\bflag\b|--[a-z]|\bclaude [a-z]|environment variable/i, fold: 'open' },
  { title: 'Model and API', tags: ['sdk'], match: /\bmodels?\b|opus|sonnet|haiku|fable|\bapi\b|\btokens?\b|thinking|effort|cach|rate limit/i, fold: 'open' },
  { title: 'Remote Control', tags: ['remotecontrol'], match: /remote control/i, fold: 'open' },
  { title: 'Code Review', tags: ['codereview'], match: /code[ -]review/i, fold: 'open' },
  { title: OTHER_SUBJECT, tags: [], match: 'rest', fold: 'open' },
  { title: 'IDE', tags: ['ide', 'lsp', 'jetbrain'], match: /\bide\b|jetbrains|\blsp\b|language server|\beditor\b/i, fold: 'important' },
  { title: 'VSCode', tags: ['vscode'], match: /vs ?code/i, fold: 'folded' },
  { title: 'Web and cloud', tags: ['claudecodeontheweb', 'cloudsession', 'remotesession', 'selfhostedrunner'], match: /cloud|claude\.ai|self-hosted|teleport|\bweb\b|runner/i, fold: 'important' },
  { title: 'Gateway', tags: ['gateway'], match: /\bgateway\b/i, fold: 'important' },
  { title: 'Claude Tag', tags: ['claudetag'], match: /claude tag|\bslack\b/i, fold: 'important' },
])

const subjectFor = (match: 'platforms' | 'rest'): Subject => NOTES_SUBJECTS.find(s => s.match === match)!

export const HIDDEN_TITLE = 'Platforms you do not use'

export const SMALL_TAG = 2

export type TermPattern = { pattern: RegExp; look: TermLook }

export type EntryTag = { label: string; small: boolean }

export type EntryPlace = { in: 'hidden'; sub: string; tag?: EntryTag } | { in: 'group'; tag?: EntryTag; grey: boolean }

export type VerbSplit = { verb: string; rest: string }

export type Entry = { text: string; body: string; place: EntryPlace; terms: TermPattern[]; split: VerbSplit | null }

export const isAdded = (e: Entry): boolean => e.split?.verb === 'Added'

export const isGrey = (e: Entry): boolean => e.place.in === 'hidden' || e.place.grey

export const isMine = (e: Entry): boolean => e.terms.length > 0

export const hiddenSub = (e: Entry): string => (e.place.in === 'hidden' ? e.place.sub : '')

export type GroupOrigin = { subject: string } | { tag: string; namesTerm: boolean } | { hidden: true }

export type Group = { origin: GroupOrigin; title: string; fold: FoldState; folds: readonly FoldState[]; entries: Entry[] }

export const groupKey = (origin: GroupOrigin): string => ('subject' in origin ? `subject:${origin.subject}` : 'tag' in origin ? `tag:${origin.tag}` : 'hidden')

export const isHidden = (group: Group): boolean => 'hidden' in group.origin

export type Patterns = { terms: TermPattern[]; platforms: TermPattern[]; hidden: HiddenPatterns[]; platformTitle: string; smallTags: NotesSmallTags }

export type HiddenPatterns = { name: string; terms: RegExp[]; keys: string[] }

export const marksOf = (patterns: Patterns): TermPattern[] => [...patterns.terms, ...patterns.platforms]

export const patternsOf = (look: NotesLook): Patterns => {
  const terms = look.terms.map(t => ({ pattern: termPattern(t.term), look: t }))
  const platforms = look.platforms.map(p => NOTES_PLATFORM_NAMES[p]).map(name => ({ pattern: termPattern(name), look: { ...look.platformMark, term: name } }))
  return {
    terms,
    platforms,
    hidden: look.hidden.map(g => ({ name: g.name, terms: g.terms.map(termPattern), keys: g.terms.map(tagKey) })),
    platformTitle: look.platforms.map(p => NOTES_PLATFORM_NAMES[p]).join(', '),
    smallTags: look.smallTags,
  }
}

const regexps = (patterns: readonly TermPattern[]): RegExp[] => patterns.map(t => t.pattern)

const marksIn = (text: string, marks: readonly TermPattern[]): TermPattern[] => marks.filter(m => text.search(m.pattern) >= 0)

export const verbOf = (body: string): VerbSplit | null => {
  const found = VERB_LEAD.exec(body)
  return found ? { verb: found[1]!, rest: body.slice(found[0].length) } : null
}

const entryOf = (text: string, body: string, patterns: Patterns, place: EntryPlace): Entry => {
  const split = verbOf(body)
  return { text, body, place, terms: marksIn(text, marksOf(patterns)), split }
}

type Placed = { origin: GroupOrigin; title: string; fold: FoldState; folds: readonly FoldState[]; entry: Entry }

const HIDDEN_FOLDS: readonly FoldState[] = ['folded', 'open']

const hiddenGroupOf = (text: string, patterns: Patterns): string | undefined =>
  names(text, regexps(marksOf(patterns))) ? undefined : patterns.hidden.find(g => names(text, g.terms))?.name

const titleOf = (subject: Subject, patterns: Patterns): string => (subject.match === 'platforms' ? patterns.platformTitle : subject.title)

const placedIn = (subject: Subject, entry: Entry, patterns: Patterns): Placed => ({ origin: { subject: subject.title }, title: titleOf(subject, patterns), fold: subject.fold, folds: FOLD_STATES, entry })

const hiddenEntry = (text: string, sub: string, patterns: Patterns, tag?: { tag: Tag; body: string }): Placed => {
  const shown = tag && tag.tag.name !== sub ? { tag: { label: tag.tag.name, small: false } } : {}
  return { origin: { hidden: true }, title: HIDDEN_TITLE, fold: 'folded', folds: HIDDEN_FOLDS, entry: entryOf(text, tag?.body ?? text, patterns, { in: 'hidden', sub, ...shown }) }
}

const matches = (subject: Subject, text: string, patterns: Patterns): boolean => {
  switch (subject.match) {
    case 'platforms':
      return names(text, regexps(patterns.platforms))
    case 'rest':
      return false
    default:
      return subject.match.test(text)
  }
}

const subjectOf = (text: string, patterns: Patterns): Subject => NOTES_SUBJECTS.find(s => matches(s, text, patterns)) ?? subjectFor('rest')

const tagNamesPlatform = (tag: Tag, patterns: Patterns): boolean =>
  names(tag.name, regexps(patterns.platforms)) || patterns.platforms.some(p => tagKey(p.look.term) === tag.key)

const tagHiddenGroup = (tag: Tag, patterns: Patterns): HiddenPatterns | undefined =>
  tagNamesPlatform(tag, patterns) ? undefined : patterns.hidden.find(g => names(tag.name, g.terms) || g.keys.includes(tag.key))

const subjectOfTag = (tag: Tag, patterns: Patterns): Subject | undefined =>
  tagNamesPlatform(tag, patterns) ? subjectFor('platforms') : NOTES_SUBJECTS.find(s => s.tags.includes(tag.key))

const subjectKeys = (subject: Subject): string[] => [tagKey(subject.title), ...subject.title.split(' ').map(tagKey)]

const groupPlace = (subject: Subject, tag: Tag, patterns: Patterns, grey: boolean): EntryPlace => {
  const tagged: EntryPlace = { in: 'group', tag: { label: tag.name, small: false }, grey }
  if (subject.match === 'platforms') return patterns.platforms.length > 1 ? tagged : { in: 'group', grey }
  return subjectKeys(subject).includes(tag.key) ? { in: 'group', grey } : tagged
}

const place = (text: string, patterns: Patterns): Placed => {
  const tagged = tagOf(text)
  const sub = hiddenGroupOf(text, patterns)
  if (!tagged) {
    if (sub !== undefined) return hiddenEntry(text, sub, patterns)
    return placedIn(subjectOf(text, patterns), entryOf(text, text, patterns, { in: 'group', grey: false }), patterns)
  }
  const tagHidden = tagHiddenGroup(tagged.tag, patterns)
  if (tagHidden) return hiddenEntry(text, tagHidden.name, patterns, tagged)
  const subject = subjectOfTag(tagged.tag, patterns)
  const grey = sub !== undefined
  if (subject) return placedIn(subject, entryOf(text, tagged.body, patterns, groupPlace(subject, tagged.tag, patterns, grey)), patterns)
  const namesTerm = names(tagged.tag.name, regexps(patterns.terms))
  return { origin: { tag: tagged.tag.key, namesTerm }, title: tagged.tag.name, fold: namesTerm ? 'open' : 'important', folds: FOLD_STATES, entry: entryOf(text, tagged.body, patterns, { in: 'group', grey }) }
}

const weight = (e: Entry): number => (isGrey(e) ? 3 : isAdded(e) ? 0 : isMine(e) ? 1 : 2)

export const pinned = (e: Entry): boolean => !isGrey(e) && (isAdded(e) || isMine(e))

const REST_AT = NOTES_SUBJECTS.indexOf(subjectFor('rest'))

const orderOf = (g: Group): number => {
  const origin = g.origin
  if ('hidden' in origin) return NOTES_SUBJECTS.length + 2
  if ('tag' in origin) return origin.namesTerm ? REST_AT - 0.5 : NOTES_SUBJECTS.length + 1
  return NOTES_SUBJECTS.findIndex(s => s.title === origin.subject)
}

const withoutSmallTags = (groups: Map<string, Group>): Group[] => {
  const rest = subjectFor('rest')
  const small = [...groups.values()].filter(g => 'tag' in g.origin && g.entries.length <= SMALL_TAG)
  if (small.length === 0) return [...groups.values()]
  const origin = { subject: rest.title }
  const into = groups.get(groupKey(origin)) ?? { origin, title: rest.title, fold: rest.fold, folds: FOLD_STATES, entries: [] }
  into.entries.push(...small.flatMap(g => g.entries.map((e): Entry => ({ ...e, place: { in: 'group', tag: { label: g.title, small: true }, grey: isGrey(e) } }))))
  groups.set(groupKey(origin), into)
  return [...groups.values()].filter(g => !small.includes(g))
}

const ordered = (group: Group, subs: readonly string[]): Entry[] => {
  if (isHidden(group)) return subs.flatMap(s => group.entries.filter(e => hiddenSub(e) === s))
  return [...group.entries].sort((a, b) => weight(a) - weight(b))
}

export const groupsOf = (texts: readonly string[], patterns: Patterns): Group[] => {
  const groups = new Map<string, Group>()
  for (const text of texts) {
    const placed = place(text, patterns)
    const key = groupKey(placed.origin)
    const group = groups.get(key) ?? { origin: placed.origin, title: placed.title, fold: placed.fold, folds: placed.folds, entries: [] }
    group.entries.push(placed.entry)
    groups.set(key, group)
  }
  const subs = patterns.hidden.map(g => g.name)
  const all = patterns.smallTags === 'other' ? withoutSmallTags(groups) : [...groups.values()]
  for (const group of all) group.entries = ordered(group, subs)
  const bySize = (a: Group, b: Group) => b.entries.length - a.entries.length || a.title.localeCompare(b.title)
  return all.sort((a, b) => orderOf(a) - orderOf(b) || bySize(a, b))
}

export const mentionsOf = (group: Group, patterns: Patterns): TermPattern[] =>
  marksOf(patterns).filter(m => group.entries.some(e => e.terms.some(t => t.look.term === m.look.term)))

export type SpanKind = 'plain' | 'command' | { kind: 'term'; term: TermPattern }

export type Span = { text: string; code: boolean; kind: SpanKind }

const COMMAND = /(?<![\w/.~-])\/[a-z][a-z0-9-]*(?::[a-z0-9-]+)?(?![\w/-]|\.\w)/g

type Hit = { start: number; end: number; kind: SpanKind }

const hitsOf = (text: string, terms: readonly TermPattern[]): Hit[] => {
  const hits: Hit[] = [...text.matchAll(COMMAND)].map(m => ({ start: m.index, end: m.index + m[0].length, kind: 'command' as const }))
  for (const term of terms) {
    for (const m of text.matchAll(everywhere(term.pattern))) hits.push({ start: m.index, end: m.index + m[0].length, kind: { kind: 'term', term } })
  }
  const command = (h: Hit): number => Number(h.kind === 'command')
  hits.sort((a, b) => a.start - b.start || command(b) - command(a) || b.end - a.end)
  const kept: Hit[] = []
  for (const hit of hits) if (kept.length === 0 || hit.start >= kept.at(-1)!.end) kept.push(hit)
  return kept
}

export const spansOf = (body: string, terms: readonly TermPattern[]): Span[] => {
  const spans: Span[] = []
  for (const part of body.split(/(`[^`]+`)/)) {
    if (part === '') continue
    const code = part.length > 1 && part.startsWith('`') && part.endsWith('`')
    const text = code ? part.slice(1, -1) : part
    let at = 0
    for (const hit of hitsOf(text, terms)) {
      if (hit.start > at) spans.push({ text: text.slice(at, hit.start), code, kind: 'plain' })
      spans.push({ text: text.slice(hit.start, hit.end), code, kind: hit.kind })
      at = hit.end
    }
    if (at < text.length) spans.push({ text: text.slice(at), code, kind: 'plain' })
  }
  return spans
}

export const entryPrompt = (entry: Entry, versions: Versions): string => {
  const from = versions.length === 1 ? `Claude Code ${versions[0]}` : 'Claude Code'
  return `Explain this entry of the ${from} release notes: what it changes, why it matters, and how I would use it in my setup.\n\n> ${entry.text}`
}

export const versionsText = (versions: Versions): string => {
  const sorted = [...versions].sort((a, b) => (isNewer(a, b) ? 1 : isNewer(b, a) ? -1 : 0))
  if (sorted.length === 1) return `Claude Code ${sorted[0]}`
  return `Claude Code ${sorted.slice(0, -1).join(', ')} and ${sorted.at(-1)}`
}

export const summaryPrompt = (versions: Versions, changelog: string): string => {
  const shown = versionsText(versions)
  return [
    `Summarise what in ${shown} matters for my own workflow.`,
    '',
    'First read my setup, so the summary fits how I work now. Do not guess it:',
    '1. My CLAUDE.md files: ~/.claude/CLAUDE.md, the one in this project, and every file they import with @.',
    '2. My settings.json files: ~/.claude/settings.json, and .claude/settings.json and .claude/settings.local.json in this project.',
    '3. My installed plugins (`claude plugin list`) and my hooks: the hooks key of those settings files, and the hooks each enabled plugin ships.',
    '4. The prismantis options notesTerms and notesPlatforms (`claude plugin configure <prismantis id from the list> --json`): the terms and platforms I marked as mine.',
    '',
    `Then go through every entry of ${shown} in ${changelog} and keep only those that touch something you found.`,
    '',
    'Answer in exactly this shape:',
    '',
    '## Breaking for you',
    '- <version>: <change>. Touches: <the file, plugin, hook or option of mine>. To do: <what I change>',
    '## New features worth using',
    '- <version>: <feature>. Fits: <what I do that it helps>. Try: <how I would use it>',
    '## Fixes to things you use',
    '- <version>: <fix>. Fixes: <what of mine it fixes>',
    '',
    'Write "none" under an empty heading. End with one line naming the files and commands you read.',
  ].join('\n')
}

export const nextFold = (group: Group, state: FoldState): FoldState => {
  return group.folds[(group.folds.indexOf(state) + 1) % group.folds.length]!
}
