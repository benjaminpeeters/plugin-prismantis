import type { PluginOptions } from 'claude-code'

import type { ClipboardBackend } from './clipboard'
import type { Mark, NotesLook, PlatformGroup, PlatformName, TermColor, TermLook } from './notes'
import { NOTES_ADDED, NOTES_ASKS, NOTES_COMMAND_COLORS, NOTES_KINDS, NOTES_PLATFORM_NAMES, NOTES_SMALL_TAGS, NOTES_TAG_STYLES, NOTES_WIDTHS, isPlatformName, termPattern } from './notes'
import { doubled, oneOf } from './places'
import type { PresetName } from './presets'
import { PRESET_BACKGROUNDS, PRESET_NAMES, PRESETS } from './presets'
import { MARK_LOOKS, width } from './render'
import { placePalette } from './cards'
import type { Shape, Terminal } from './rtl'
import { TERMINALS } from './rtl'
import type { Runner } from './shell'
import { templateOf } from './shell'

export const HANDOFF_LAYOUTS = ['column', 'stacked'] as const

export const HANDOFF_REFUSED = ['count', 'full', 'problem', 'entries'] as const

export type HandoffRefused = (typeof HANDOFF_REFUSED)[number]

export type FoldedRefusal = Exclude<HandoffRefused, 'full'>

export const HANDOFF_REMINDERS = ['inline', 'next', 'prompt'] as const

export type HandoffReminder = (typeof HANDOFF_REMINDERS)[number]

export const HANDOFF_REMINDER_FOLDS = ['disclosure', 'button', 'preview'] as const

export type HandoffReminderFold = (typeof HANDOFF_REMINDER_FOLDS)[number]

export const STEPS_TITLES = ['strip', 'tint', 'rule'] as const

export type StepsTitle = (typeof STEPS_TITLES)[number]

export const STEPS_PROBLEMS = ['beside', 'under', 'corner', 'onFail'] as const

export type StepsProblem = (typeof STEPS_PROBLEMS)[number]

export const STEPS_MARKER_WIDTHS = ['three', 'two', 'one'] as const

export type StepsMarkerWidth = (typeof STEPS_MARKER_WIDTHS)[number]

export const OPEN_ITEMS_TIMES = ['right', 'elapsed', 'clock', 'both'] as const

export type OpenItemsTime = (typeof OPEN_ITEMS_TIMES)[number]

export const PLACE_STYLES = ['underline', 'chip', 'tint', 'text'] as const

export type PlaceStyle = (typeof PLACE_STYLES)[number]

export type HandoffCardLayout = { layout: 'column' } | { layout: 'stacked'; indent: number }

export const RUN_LOOKS = ['fill', 'frame'] as const

export type RunLook = (typeof RUN_LOOKS)[number]

export const RUN_FILLS = ['accent', 'black', 'coal', 'charcoal', 'ink', 'night', 'grey', 'link', 'heading', 'string', 'added', 'removed', 'number', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink'] as const

export type RunFill = (typeof RUN_FILLS)[number]

export const RUN_STATUSES = ['none', 'soft', 'strong', 'tint'] as const

export type RunStatus = (typeof RUN_STATUSES)[number]

export const RUN_LINES = ['brief', 'compact', 'icons', 'two'] as const

export type RunLine = (typeof RUN_LINES)[number]

export const RUN_PLACE_MARKS = ['purple', 'chip', 'bold', 'dot', 'accent'] as const

export type RunPlaceMark = (typeof RUN_PLACE_MARKS)[number]

export const RUN_GLYPHS = ['tees', 'bars', 'hollow', 'places', 'tacks', 'none'] as const

export type RunGlyphs = (typeof RUN_GLYPHS)[number]

export const RUN_WORDS = ['plain', 'brackets', 'chip', 'underline', 'none'] as const

export type RunWords = (typeof RUN_WORDS)[number]

export const RUN_FRAME_SHAPES = ['single', 'round', 'bold', 'double', 'classic', 'left'] as const

export type RunFrameShape = (typeof RUN_FRAME_SHAPES)[number]

export const RUN_FRAME_COLORS = ['dim', 'accent', 'card', 'distinct'] as const

export type RunFrameColor = (typeof RUN_FRAME_COLORS)[number]

export const RUN_NUMBERS = ['dotted', 'off', 'bar', 'thin'] as const

export type RunNumbers = (typeof RUN_NUMBERS)[number]

export const RUN_MORES = ['tail', 'button', 'earlier', 'corner', 'arrow'] as const

export type RunMore = (typeof RUN_MORES)[number]

export const RUN_MOVES = ['status', 'column', 'aside'] as const

export type RunMoves = (typeof RUN_MOVES)[number]

export const RUN_CLICKS = ['all', 'none', 'fold'] as const

export type RunClick = (typeof RUN_CLICKS)[number]

export const RUN_PANE_CLOSES = ['stay', 'close'] as const

export type RunPaneClose = (typeof RUN_PANE_CLOSES)[number]

export const RUN_FAILEDS = ['keep', 'close'] as const

export type RunFailed = (typeof RUN_FAILEDS)[number]

export type HandoffRun = { runners: readonly Runner[]; look: RunLook; frameShape: RunFrameShape; frameColor: RunFrameColor; fill: RunFill; numbers: RunNumbers; status: RunStatus; line: RunLine; placeMark: RunPlaceMark; more: RunMore; moves: RunMoves; glyphs: RunGlyphs; words: RunWords; click: RunClick; paneClose: RunPaneClose; failed: RunFailed }

export const TOKENS = [
  'accent', 'heading', 'strong', 'emphasis', 'inlineCode', 'codeText', 'codeCommand', 'codeFlag', 'codeString', 'codeComment',
  'link', 'path', 'number', 'quote', 'rule', 'tableHeader', 'tableRule', 'bullet', 'diagram', 'diagramText', 'diffAdded', 'diffRemoved',
  'turnDuration', 'replyBullet', 'heading1', 'heading2', 'heading3', 'heading4', 'heading5', 'heading6', 'diffBackground', 'createdBackground', 'ask', 'agent', 'session',
] as const

export type Theme = Partial<Record<(typeof TOKENS)[number], string>> & { brand?: 'claude' }

export type Clock = 'off' | '24h' | '12h'

const SIDES = ['left', 'right'] as const

const TINTS = ['row', 'icon', 'none'] as const

export type Side = typeof SIDES[number]

export type Tint = typeof TINTS[number]

export type Style = {
  theme: Theme
  placeColors: readonly string[]
  background?: string
  headingStyle: 'bold' | 'underline' | 'uppercase' | 'banner'
  tableStyle: 'box' | 'rules' | 'grid' | 'minimal'
  taskStyle: 'checks' | 'ticks' | 'box' | 'progress'
  promptStyle: 'bubble' | 'wide' | 'bar' | 'chevron' | 'off'
  clock: Clock
  toolStyle: 'chat' | 'tree-dim' | 'tree-bold' | 'classic'
  toolOutput: 'full' | 'quiet'
  narration?: boolean
  inside?: 'quote' | 'alert'
  noteKey?: string
  copyPart?: 'tail' | 'refused'
  pressPreview?: boolean
  diffStyle: 'card' | 'full' | 'marks' | 'bar'
  diffWidth: 'fit' | 'full'
  diffFold: 'none' | 'open' | 'folded'
  diffTint?: number
  diffWordTint?: number
  diffPath: boolean
  createdStyle: 'preview' | 'card'
  diffToggle: 'card' | 'row'
  editErrors: 'shown' | 'folded'
  stepMark: boolean
  dimProse?: true
  proseWidth: number | null
  toolWidth: number | null
  promptFold: number | null
  replyFold: { lines: number; tail: number } | null
  editRow: 'path' | 'file'
  diffBorder: boolean
  pieStyle: 'round' | 'bars'
  highlightNumbers: boolean
  highlightPaths: boolean
  mermaid: boolean
  mermaidAscii: boolean
  copyButtons: boolean
  copyButtonStyle: 'inline' | 'hover' | 'icon'
  replyCopy: 'message' | 'footer'
  htmlCopy: ClipboardBackend | null
  nativeCode?: boolean
  gridFace?: boolean
  httpLinks: boolean
  editorLinks: boolean
  fileLinks: string | null
  pathLinks: boolean
  found?: ReadonlySet<string>
  diagramHints: boolean
  issueHint: boolean
  compaction: boolean
  handoff: boolean
  handoffCard: HandoffCardLayout
  handoffPrompt: boolean
  handoffHighlight: boolean
  handoffBand: boolean
  handoffFold: number | null
  handoffRefused: HandoffRefused
  handoffReminder: HandoffReminder
  handoffReminderFold: HandoffReminderFold
  steps: boolean
  stepsTitle: StepsTitle
  stepsProblem: StepsProblem
  stepsMarkerWidth: StepsMarkerWidth
  openItemsTime: OpenItemsTime
  placeStyle: PlaceStyle
  handoffRun: HandoffRun
  drafts: boolean
  copyIcon: string
  runIcon: string
  explainIcon: string
  replyIcon: string
  thinkingIcon: string
  toolIcon: string
  askIcon: string
  askAlign: Side
  agentAlign: Side
  agentIcon: string
  agentTint: Tint
  agentReplyIcon: string
  sessionAlign: Side
  sessionIcon: string
  sessionReplyIcon: string
  sessionTint: Tint
  talkPreview: boolean
  talkMessageColor: 'row' | 'plain'
  toolResults: 'folded' | 'shown'
  renderLog: boolean
  turnWord: string
  rtl: 'auto' | Terminal | 'off'
  reorder: boolean
  shape: Shape
  latex: boolean
  releaseNotes: boolean
  notes: NotesLook
  cwd: string
  home: string
}

const COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|ansi256\(\d{1,3}\)|(black|red|green|yellow|blue|magenta|cyan|white|gray|grey)(Bright)?)$/i

export const isColor = (value: unknown): value is string => typeof value === 'string' && COLOR.test(value.trim())

const pick = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback

export const RANDOM_THEMES: readonly string[] = PRESET_NAMES.filter(t => !/latte|light|dawn/.test(t) && t !== 'mono')

export const FORK_OPTIONS = [
  'diffWidth', 'diffFold', 'diffTint', 'diffWordTint', 'proseCap', 'toolWidth', 'diffToggle', 'stepMark', 'editErrors', 'editRow', 'createdStyle',
  'diffBorder', 'diffPath', 'compaction', 'handoff', 'handoffLayout', 'handoffPrompt', 'handoffHighlight', 'handoffBand', 'handoffFold', 'handoffRefused', 'handoffReminder', 'handoffReminderFold', 'handoffRunPane', 'handoffRunTab', 'handoffRunWindow', 'handoffRunBackground', 'handoffRunCommand', 'handoffRunName', 'handoffRunLook', 'handoffRunFrameShape', 'handoffRunFrameColor', 'handoffRunFill', 'handoffRunNumbers', 'handoffRunStatus', 'handoffRunLine', 'handoffRunPlaceMark', 'handoffRunMore', 'handoffRunMoves', 'handoffRunMoveGlyphs', 'handoffRunMoveWords', 'handoffRunClick', 'handoffRunPaneClose', 'handoffRunFailed', 'steps', 'stepsTitle', 'stepsProblem', 'stepsMarkerWidth', 'openItemsTime', 'placeStyle', 'drafts', 'copyIcon', 'replyIcon', 'thinkingIcon', 'toolIcon', 'askIcon', 'askAlign', 'agentAlign', 'agentIcon', 'agentTint', 'agentReplyIcon', 'sessionAlign', 'sessionIcon', 'sessionReplyIcon', 'sessionTint', 'talkPreview', 'talkMessageColor', 'runIcon', 'explainIcon', 'toolResults', 'promptFold', 'replyFold', 'replyFoldTail', 'renderLog', 'turnWord', 'replyCopy',
  'releaseNotes', 'notesTerms', 'notesHidden', 'notesPlatforms', 'notesCommandColor', 'notesKind', 'notesTagStyle', 'notesAdded', 'notesSmallTags', 'notesPlatformMark', 'notesWidth', 'notesAsk',
] as const

export type ForkOption = (typeof FORK_OPTIONS)[number]

const fail = (rule: string, value: unknown): never => {
  throw new Error(`prismantis: ${rule}, not ${JSON.stringify(value)}; set it in /config`)
}

const flag = (options: PluginOptions, key: ForkOption): boolean => {
  const value = options[key]
  return typeof value === 'boolean' ? value : fail(`${key} must be true or false`, value)
}

const choice = <T extends string>(options: PluginOptions, key: ForkOption, allowed: readonly T[]): T => {
  const value = options[key]
  return allowed.includes(value as T) ? (value as T) : fail(`${key} must be one of ${allowed.join(', ')}`, value)
}

const text = (options: PluginOptions, key: ForkOption): string => {
  const value = options[key]
  return typeof value === 'string' ? value.trim() : fail(`${key} must be a text`, value)
}

const glyph = (options: PluginOptions, key: ForkOption): string => {
  const value = text(options, key)
  return width(value) === 1 ? value : fail(`${key} must be one glyph, one terminal cell wide`, options[key])
}

const numeric = (options: PluginOptions, key: ForkOption, rule: string): string => {
  const value = options[key]
  return typeof value === 'string' ? value.trim() : typeof value === 'number' && Number.isFinite(value) ? String(value) : fail(rule, value)
}

const tintShare = (options: PluginOptions, key: ForkOption, max: number): number | undefined => {
  const rule = `${key} must be empty or a percent from 0 to ${max}`
  const value = numeric(options, key, rule)
  if (value === '') return undefined
  const percent = Number(value)
  return Number.isFinite(percent) && percent >= 0 && percent <= max ? percent / 100 : fail(rule, options[key])
}

const wholeNumber = (value: unknown, min: number, max: number, rule: string): number => {
  const n = typeof value === 'string' ? (value.trim() === '' ? NaN : Number(value)) : value
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max ? n : fail(rule, value)
}

const TERM = /^[\w.+#-]+( [\w.+#-]+)*$/

const platformList = (options: PluginOptions, key: ForkOption): PlatformName[] => {
  const names: PlatformName[] = []
  for (const item of text(options, key).split(',')) {
    const name = item.trim().toLowerCase()
    if (name === '') continue
    if (!isPlatformName(name)) return fail(`${key} must be empty or a comma-separated list of ${Object.keys(NOTES_PLATFORM_NAMES).join(', ')}, and "${name}" is not one`, options[key])
    names.push(name)
  }
  const twice = doubled(names)
  return twice === undefined ? names : fail(`${key} names the platform "${twice}" twice; list each platform once`, options[key])
}

const isToken = oneOf(TOKENS)

const isMarkLook = oneOf(MARK_LOOKS)

const colorFor = (color: string): TermColor | null => {
  if (isToken(color)) return { token: color }
  return isColor(color) ? { value: color } : null
}

const lookOf = (look: string, color: string, rule: () => never): Mark => {
  const parsed = colorFor(color)
  return isMarkLook(look) && parsed ? { look, color: parsed } : rule()
}

const markOf = (term: string, look: string, color: string, rule: () => never): TermLook => (TERM.test(term) ? { term, ...lookOf(look, color, rule) } : rule())

const COLOR_RULE = `look ${MARK_LOOKS.join(' or ')}, color a theme color name (${TOKENS.join(', ')}) or a color such as #e5c07b`

const termLooks = (options: PluginOptions, key: ForkOption): TermLook[] => {
  const looks = termItems(options, key)
  const terms = looks.map(l => l.term)
  const pairs = terms.flatMap((later, i) => terms.slice(0, i).map(earlier => [earlier, later] as const))
  const clash = pairs.find(([a, b]) => termPattern(a).test(b) || termPattern(b).test(a))
  return clash === undefined ? looks : fail(`${key} names "${clash[0]}" and "${clash[1]}", which match the same words; keep one of them`, options[key])
}

const termItems = (options: PluginOptions, key: ForkOption): TermLook[] =>
  text(options, key).split(',').map(item => item.trim()).filter(item => item !== '').map(item => {
    const rule = () => fail(`${key} must be comma-separated term:look:color items, ${COLOR_RULE}; "${item}" is not one`, options[key])
    const [term = '', look = '', color = '', ...rest] = item.split(':').map(part => part.trim())
    return rest.length > 0 ? rule() : markOf(term, look, color, rule)
  })

const platformMark = (options: PluginOptions): Mark => {
  const rule = () => fail(`notesPlatformMark must be look:color, like tint:accent, ${COLOR_RULE}`, options.notesPlatformMark)
  const [look = '', color = '', ...rest] = text(options, 'notesPlatformMark').split(':').map(part => part.trim())
  return rest.length > 0 ? rule() : lookOf(look, color, rule)
}

const platformGroups = (options: PluginOptions, key: ForkOption): PlatformGroup[] => {
  const groups = platformItems(options, key)
  const twice = doubled(groups.map(g => g.name))
  return twice === undefined ? groups : fail(`${key} names the group "${twice}" twice; give each group one entry`, options[key])
}

const platformItems = (options: PluginOptions, key: ForkOption): PlatformGroup[] =>
  text(options, key).split(';').map(item => item.trim()).filter(item => item !== '').map(item => {
    const at = item.indexOf(':')
    const name = item.slice(0, at).trim()
    const terms = item.slice(at + 1).split(',').map(term => term.trim()).filter(term => term !== '')
    const bad = terms.find(term => !TERM.test(term))
    const rule = `${key} must be groups like "Windows: Windows, WSL; Apple: macOS, iOS", each a name, a colon and comma-separated words; "${item}" is not one`
    return at > 0 && name !== '' && terms.length > 0 && bad === undefined ? { name, terms } : fail(rule, options[key])
  })

const proseColumns = (value: unknown): number => wholeNumber(value, 40, 200, 'proseCap is on, so proseWidth must be a whole number of columns from 40 to 200')

const emptyOrWhole = (options: PluginOptions, key: ForkOption, min: number, max: number, rule: string): number | null =>
  numeric(options, key, rule) === '' ? null : wholeNumber(options[key], min, max, rule)

const toolColumns = (options: PluginOptions): number | null => {
  const rule = 'toolWidth must be empty or a whole number of columns from 40 to 400'
  return emptyOrWhole(options, 'toolWidth', 40, 400, rule)
}

const foldLines = (options: PluginOptions, key: ForkOption): number | null =>
  emptyOrWhole(options, key, 1, 1000, `${key} must be empty or a whole number of lines from 1 to 1000`)

const tailLines = (options: PluginOptions): number => {
  const rule = 'replyFoldTail must be a whole number of lines from 0 to 1000'
  return emptyOrWhole(options, 'replyFoldTail', 0, 1000, rule) ?? fail(rule, options.replyFoldTail)
}

export const pickTheme = (value: unknown, random = Math.random): string => {
  const name = value === 'random' ? RANDOM_THEMES[Math.floor(random() * RANDOM_THEMES.length)] : value
  return (PRESET_NAMES as readonly unknown[]).includes(name) ? String(name) : 'catppuccin-mocha'
}

export const stackedIndent = (options: PluginOptions): number =>
  wholeNumber(options.handoffIndent, 0, 8, 'handoffLayout is stacked, so handoffIndent must be a whole number of columns from 0 to 8')

const handoffRun = (options: PluginOptions): HandoffRun => {
  const on = { pane: flag(options, 'handoffRunPane'), tab: flag(options, 'handoffRunTab'), window: flag(options, 'handoffRunWindow'), background: flag(options, 'handoffRunBackground') }
  const template = templateOf(text(options, 'handoffRunCommand'))
  const customName = text(options, 'handoffRunName')
  const looks = {
    look: choice(options, 'handoffRunLook', RUN_LOOKS),
    frameShape: choice(options, 'handoffRunFrameShape', RUN_FRAME_SHAPES),
    frameColor: choice(options, 'handoffRunFrameColor', RUN_FRAME_COLORS),
    fill: choice(options, 'handoffRunFill', RUN_FILLS),
    numbers: choice(options, 'handoffRunNumbers', RUN_NUMBERS),
    status: choice(options, 'handoffRunStatus', RUN_STATUSES),
    line: choice(options, 'handoffRunLine', RUN_LINES),
    placeMark: choice(options, 'handoffRunPlaceMark', RUN_PLACE_MARKS),
    more: choice(options, 'handoffRunMore', RUN_MORES),
    moves: choice(options, 'handoffRunMoves', RUN_MOVES),
    glyphs: choice(options, 'handoffRunMoveGlyphs', RUN_GLYPHS),
    words: choice(options, 'handoffRunMoveWords', RUN_WORDS),
    click: choice(options, 'handoffRunClick', RUN_CLICKS),
    paneClose: choice(options, 'handoffRunPaneClose', RUN_PANE_CLOSES),
    failed: choice(options, 'handoffRunFailed', RUN_FAILEDS),
  }
  const [program, ...args] = template
  if (program !== undefined && (!customName || /\s/.test(customName))) return fail('handoffRunCommand is set, so handoffRunName must be one word for its button', options.handoffRunName)
  const runners: Runner[] = [
    ...(['pane', 'tab', 'window', 'background'] as const).filter(kind => on[kind]).map(kind => ({ kind })),
    ...(program === undefined ? [] : [{ kind: 'custom' as const, template: [program, ...args] as const, name: customName }]),
  ]
  return { runners, ...looks }
}

const placeColors = (theme: Theme): readonly string[] => {
  const palette = placePalette(theme)
  if (palette.offered.length && !palette.colors.length) {
    fail(`a theme must leave at least one place colour that no kind uses: set one of ${palette.tokens.map(token => `${token}Color`).join(', ')} to a colour of its own`, palette.offered)
  }
  return palette.colors
}

export const resolveStyle = (options: PluginOptions): Style => {
  const handoffLayout = choice(options, 'handoffLayout', HANDOFF_LAYOUTS)
  const preset = (PRESET_NAMES as string[]).includes(String(options.theme)) ? (String(options.theme) as PresetName) : 'catppuccin-mocha'
  const base: Theme = PRESETS[preset]
  const fromFields = Object.fromEntries(
    TOKENS.filter(k => isColor(options[`${k}Color`])).map(k => [k, String(options[`${k}Color`]).trim()]),
  )

  const rtl = pick(options.rtl, ['auto', 'off', ...(Object.keys(TERMINALS) as Terminal[])], 'auto')
  const diffTint = tintShare(options, 'diffTint', 60)
  const diffWordTint = tintShare(options, 'diffWordTint', 90)
  const replyLines = foldLines(options, 'replyFold')
  const replyTail = tailLines(options)

  const theme: Theme = { ...base, ...fromFields }
  return {
    theme,
    placeColors: placeColors(theme),
    ...(PRESET_BACKGROUNDS[preset] ? { background: PRESET_BACKGROUNDS[preset] } : {}),
    headingStyle: pick(options.headingStyle, ['bold', 'underline', 'uppercase', 'banner'] as const, 'banner'),
    tableStyle: pick(options.tableStyle, ['box', 'rules', 'grid', 'minimal'] as const, 'box'),
    taskStyle: pick(options.taskStyle, ['checks', 'ticks', 'box', 'progress'] as const, 'checks'),
    promptStyle: pick(options.promptStyle, ['bubble', 'wide', 'bar', 'chevron', 'off'] as const, 'bubble'),
    clock: pick(options.clock, ['off', '24h', '12h'] as const, 'off'),
    toolStyle: pick(options.toolStyle, ['chat', 'tree-dim', 'tree-bold', 'classic'] as const, 'chat'),
    toolOutput: pick(options.toolOutput, ['full', 'quiet'] as const, 'full'),
    diffStyle: pick(options.diffStyle, ['card', 'full', 'marks', 'bar'] as const, 'card'),
    diffWidth: choice(options, 'diffWidth', ['fit', 'full'] as const),
    diffFold: choice(options, 'diffFold', ['none', 'open', 'folded'] as const),
    ...(diffTint === undefined ? {} : { diffTint }),
    ...(diffWordTint === undefined ? {} : { diffWordTint }),
    diffPath: flag(options, 'diffPath'),
    diffBorder: flag(options, 'diffBorder'),
    createdStyle: choice(options, 'createdStyle', ['preview', 'card'] as const),
    diffToggle: choice(options, 'diffToggle', ['card', 'row'] as const),
    editErrors: choice(options, 'editErrors', ['shown', 'folded'] as const),
    stepMark: flag(options, 'stepMark'),
    proseWidth: flag(options, 'proseCap') ? proseColumns(options.proseWidth) : null,
    toolWidth: toolColumns(options),
    promptFold: foldLines(options, 'promptFold'),
    replyFold: replyLines === null ? null : { lines: replyLines, tail: replyTail },
    editRow: choice(options, 'editRow', ['path', 'file'] as const),
    pieStyle: pick(options.pieStyle, ['round', 'bars'] as const, 'round'),
    highlightNumbers: options.highlightNumbers !== false,
    highlightPaths: options.highlightPaths !== false,
    mermaid: options.mermaid !== false,
    mermaidAscii: options.mermaidAscii === true,
    copyButtons: options.copyButtons !== false,
    copyButtonStyle: pick(options.copyButtonStyle, ['inline', 'hover', 'icon'] as const, 'inline'),
    replyCopy: choice(options, 'replyCopy', ['message', 'footer'] as const),
    htmlCopy: null,
    httpLinks: false,
    editorLinks: false,
    fileLinks: null,
    pathLinks: false,
    diagramHints: options.diagramHints !== false && options.mermaid !== false,
    issueHint: options.issueHint !== false,
    compaction: flag(options, 'compaction'),
    handoff: flag(options, 'handoff'),
    handoffCard: handoffLayout === 'stacked' ? { layout: 'stacked', indent: stackedIndent(options) } : { layout: 'column' },
    handoffPrompt: flag(options, 'handoffPrompt'),
    handoffHighlight: flag(options, 'handoffHighlight'),
    handoffBand: flag(options, 'handoffBand'),
    handoffFold: foldLines(options, 'handoffFold'),
    handoffRefused: choice(options, 'handoffRefused', HANDOFF_REFUSED),
    handoffReminder: choice(options, 'handoffReminder', HANDOFF_REMINDERS),
    handoffReminderFold: choice(options, 'handoffReminderFold', HANDOFF_REMINDER_FOLDS),
    steps: flag(options, 'steps'),
    stepsTitle: choice(options, 'stepsTitle', STEPS_TITLES),
    stepsProblem: choice(options, 'stepsProblem', STEPS_PROBLEMS),
    stepsMarkerWidth: choice(options, 'stepsMarkerWidth', STEPS_MARKER_WIDTHS),
    openItemsTime: choice(options, 'openItemsTime', OPEN_ITEMS_TIMES),
    placeStyle: choice(options, 'placeStyle', PLACE_STYLES),
    handoffRun: handoffRun(options),
    drafts: flag(options, 'drafts'),
    copyIcon: glyph(options, 'copyIcon'),
    runIcon: glyph(options, 'runIcon'),
    explainIcon: glyph(options, 'explainIcon'),
    replyIcon: glyph(options, 'replyIcon'),
    thinkingIcon: glyph(options, 'thinkingIcon'),
    toolIcon: glyph(options, 'toolIcon'),
    askIcon: glyph(options, 'askIcon'),
    askAlign: choice(options, 'askAlign', SIDES),
    agentAlign: choice(options, 'agentAlign', SIDES),
    agentIcon: glyph(options, 'agentIcon'),
    agentTint: choice(options, 'agentTint', TINTS),
    agentReplyIcon: glyph(options, 'agentReplyIcon'),
    sessionAlign: choice(options, 'sessionAlign', SIDES),
    sessionIcon: glyph(options, 'sessionIcon'),
    sessionReplyIcon: glyph(options, 'sessionReplyIcon'),
    sessionTint: choice(options, 'sessionTint', TINTS),
    talkPreview: flag(options, 'talkPreview'),
    talkMessageColor: choice(options, 'talkMessageColor', ['row', 'plain'] as const),
    toolResults: choice(options, 'toolResults', ['folded', 'shown'] as const),
    renderLog: flag(options, 'renderLog'),
    turnWord: text(options, 'turnWord'),
    rtl,
    reorder: rtl !== 'auto' && rtl !== 'off',
    shape: rtl === 'auto' || rtl === 'off' ? 'visual' : TERMINALS[rtl],
    latex: options.latex === true,
    releaseNotes: flag(options, 'releaseNotes'),
    notes: {
      terms: termLooks(options, 'notesTerms'),
      platformMark: platformMark(options),
      hidden: platformGroups(options, 'notesHidden'),
      platforms: platformList(options, 'notesPlatforms'),
      commandColor: choice(options, 'notesCommandColor', NOTES_COMMAND_COLORS),
      kind: choice(options, 'notesKind', NOTES_KINDS),
      tagStyle: choice(options, 'notesTagStyle', NOTES_TAG_STYLES),
      added: choice(options, 'notesAdded', NOTES_ADDED),
      smallTags: choice(options, 'notesSmallTags', NOTES_SMALL_TAGS),
      width: choice(options, 'notesWidth', NOTES_WIDTHS),
      askAt: choice(options, 'notesAsk', NOTES_ASKS),
    },
    cwd: '',
    home: '',
  }
}
