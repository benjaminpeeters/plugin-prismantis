import type { ElementTable, RenderElement } from 'claude-code'

import type { EndedRun, RunView, RunningRun, ShellLine, ShellRun } from '../types'
import type { CardEntry, CardTools, DetailsFold, EntryFrame, EntryRun, RunCardTools } from './cards'
import { MARK_WIDTH, accentOf, buttonsWidth, cardGlyph, commandExtra, runMark, runnable, slashCell, slashEntryRun } from './cards'
import { timeText } from './clock'
import { runFill, statusBand, width } from './render'
import type { Runner } from './shell'
import { runnerPlace, runnerWord } from './shell'
import type { RunFrameColor, RunGlyphs, RunPlaceMark, RunWords, Style } from './theme'

export type ShellAction =
  | { kind: 'run'; runner: Runner; command: string; mark: string }
  | { kind: 'goto'; pane: number }
  | { kind: 'stop'; id: string }
  | { kind: 'move'; id: string; to: RunView }

export type MoveFace = { kind: 'move'; icon: string; word: string; words: RunWords }

export type MarkedFace = { kind: 'marked'; text: string; mark: RunPlaceMark }

export type ShellButton = (action: ShellAction, glyph: string | MoveFace | MarkedFace, label: string, key: string) => RenderElement | null

export type ShellTools = { runs: Readonly<Record<string, readonly ShellRun[]>>; button: ShellButton }

export type BackgroundShellRun = Extract<ShellRun, { runner: 'background' }>

export const clockOf = (ms: number): string => {
  const tenths = Math.round(Math.max(0, ms) / 100)
  if (tenths < 600) return `${(tenths / 10).toFixed(1)} s`
  const seconds = Math.round(tenths / 10)
  return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`
}

export const latestRun = (runs: readonly ShellRun[]): ShellRun | undefined =>
  runs.reduce<ShellRun | undefined>((last, run) => (last === undefined || run.startedAt > last.startedAt ? run : last), undefined)

export const isSuccess = (run: ShellRun): boolean => run.state === 'done' && run.ending === 'exit' && run.code === 0

const HELD = /this repeats an? (\S+) (?:call|script) that is not allowed/

export const heldTool = (error: string): string | null => HELD.exec(error)?.[1] ?? null

export const heldText = (tool: string): string =>
  tool === 'AskUserQuestion'
    ? "Held: Claude's open question shares text with this command; answer it, then press again"
    : `Held: Claude's open ${tool} call shares text with this command; decide its prompt, then press again`

export const endingText = (run: EndedRun): string => {
  switch (run.ending) {
    case 'exit':
      return `exit ${run.code}`
    case 'closed':
      return 'closed before it ended'
    case 'stopped':
      return 'stopped'
    case 'lost':
      return `lost: ${run.error}`
    case 'unstarted': {
      const tool = heldTool(run.error)
      return tool === null ? `did not start: ${run.error}` : heldText(tool)
    }
  }
}

const tookOf = (run: EndedRun): string => clockOf(run.endedAt - run.startedAt)

const TAIL_LINES = 3

type WindowBox = { borderStyle?: string; borderColor?: string; borderDimColor?: boolean; backgroundColor?: string; paddingX?: number; paddingLeft?: number }

const FRAME_COLORS: Record<RunFrameColor, (style: Style) => { borderColor: string | undefined; borderDimColor: boolean }> = {
  dim: style => ({ borderColor: style.theme.codeComment, borderDimColor: true }),
  accent: style => ({ borderColor: accentOf(style), borderDimColor: false }),
  card: style => ({ borderColor: style.theme.codeComment, borderDimColor: false }),
  distinct: style => ({ borderColor: style.theme.heading, borderDimColor: false }),
}

export const frameColor = (style: Style): { borderColor: string | undefined; borderDimColor: boolean } => FRAME_COLORS[style.handoffRun.frameColor](style)

const framed = (style: Style): boolean => style.handoffRun.look === 'frame' || runFill(style.theme, style.background, style.handoffRun.fill) === undefined

const leftBar = (style: Style): boolean => framed(style) && style.handoffRun.frameShape === 'left'

export const windowBox = (style: Style): WindowBox => {
  if (!framed(style)) return { paddingX: 1, backgroundColor: runFill(style.theme, style.background, style.handoffRun.fill) }
  if (style.handoffRun.frameShape === 'left') return {}
  return { paddingX: 1, borderStyle: style.handoffRun.frameShape, ...frameColor(style) }
}

const boxChrome = (box: WindowBox): number => (box.borderStyle ? 2 : 0) + (box.paddingX ?? 0) * 2 + (box.paddingLeft ?? 0)

const GLYPH_SETS: Record<RunGlyphs, Record<RunView, string>> = {
  tees: { band: '↧', pane: '↦', card: '↥' },
  bars: { band: '⤓', pane: '⇥', card: '⤒' },
  hollow: { band: '⇩', pane: '⇨', card: '⇧' },
  places: { band: '▁', pane: '▕', card: '▔' },
  tacks: { band: '⊥', pane: '⊣', card: '⊤' },
  none: { band: '', pane: '', card: '' },
}

export type ShownWords = Exclude<RunWords, 'none'>

export const shownWords = ({ icon, words }: MoveFace): ShownWords | null => {
  if (words !== 'none') return words
  return icon ? null : 'plain'
}

const WORD_EXTRA: Record<ShownWords, number> = { plain: 0, brackets: 2, chip: 2, underline: 0 }

const wordFace = ({ Text }: ElementTable, shown: ShownWords, word: string): RenderElement => {
  switch (shown) {
    case 'plain':
      return <Text key="word" dimColor>{word}</Text>
    case 'brackets':
      return <Text key="word" dimColor>{`[${word}]`}</Text>
    case 'chip':
      return <Text key="word" inverse>{` ${word} `}</Text>
    case 'underline':
      return <Text key="word" dimColor underline>{word}</Text>
  }
}

export const moveFace = (el: ElementTable, face: MoveFace): RenderElement[] => {
  const shown = shownWords(face)
  const icon = face.icon ? [<el.Text key="icon" dimColor>{face.icon}</el.Text>] : []
  if (shown === null) return icon
  const space = face.icon ? [<el.Text key="gap">{' '}</el.Text>] : []
  return [...icon, ...space, wordFace(el, shown, face.word)]
}

const faceOf = (style: Style, view: RunView): MoveFace => ({ kind: 'move', icon: GLYPH_SETS[style.handoffRun.glyphs][view], word: view, words: style.handoffRun.words })

export const faceWidth = (face: MoveFace): number => {
  const shown = shownWords(face)
  const words = shown === null ? 0 : width(face.word) + WORD_EXTRA[shown]
  return width(face.icon) + (face.icon && words ? 1 : 0) + words
}

const VIEW_PLACES: Record<RunView, string> = { card: 'in the card', band: 'in the band', pane: 'in the side pane' }

const moveLabel = (run: ShellRun, view: RunView): string => `show the output of ${run.command.split('\n')[0]} ${VIEW_PLACES[view]}`

export const moveButtons = (style: Style, button: ShellButton, run: ShellRun, here: RunView, key: string): RenderElement[] =>
  (['card', 'band', 'pane'] as const)
    .filter(view => view !== here)
    .flatMap(view => button({ kind: 'move', id: run.id, to: view }, faceOf(style, view), moveLabel(run, view), `${key}.to${view}`) ?? [])

export const moveGroup = ({ Box }: ElementTable, moves: RenderElement[]): RenderElement[] =>
  moves.length ? [<Box key="moves" flexDirection="row" columnGap={1} flexShrink={0}>{moves}</Box>] : []

const beside = (style: Style): boolean => style.handoffRun.moves === 'column' || style.handoffRun.moves === 'aside'

const moveColumn = (style: Style): number => Math.max(...(['card', 'band', 'pane'] as const).map(view => faceWidth(faceOf(style, view)))) + 1

type Status = { mark: string; ending: string; brief: string; compact: string; quick: string; details: string; tint: string | undefined }

const ENDING_WORDS: Record<EndedRun['ending'], string> = { exit: 'exit', closed: 'closed', stopped: 'stopped', lost: 'lost', unstarted: 'not started' }

const statusOf = (style: Style, run: ShellRun, now: number | null): Status => {
  const t = style.theme
  if (run.state === 'running') {
    const since = now === null ? `since ${timeText(run.startedAt, style.clock)}` : clockOf(now - run.startedAt)
    return { mark: '⋯', ending: 'running', brief: since, compact: since, quick: since, details: since, tint: t.codeComment }
  }
  const took = tookOf(run)
  const at = timeText(run.endedAt, style.clock)
  const code = run.ending === 'exit' ? String(run.code) : ENDING_WORDS[run.ending]
  return { mark: isSuccess(run) ? '✓' : '✗', ending: endingText(run), brief: `${took} · ended at ${at}`, compact: `${code} · ${took} · ${at}`, quick: took, details: `took ${took} · ended at ${at}`, tint: isSuccess(run) ? t.diffAdded : t.diffRemoved }
}

type StatusParts = { lead: RenderElement[]; tail: RenderElement[] }

const statusHead = ({ Text }: ElementTable, style: Style, s: Status): RenderElement => {
  switch (style.handoffRun.line) {
    case 'brief':
      return (
        <Text key="line" wrap="wrap">
          <Text key="e" color={s.tint} bold>{`${s.mark} ${s.ending}`}</Text>
          <Text key="r" dimColor>{` · ${s.brief}`}</Text>
        </Text>
      )
    case 'compact':
      return <Text key="line" color={s.tint} bold>{`${s.mark} ${s.compact}`}</Text>
    case 'icons':
      return <Text key="line" color={s.tint} bold>{`${s.mark} ${s.quick}`}</Text>
    case 'two':
      return <Text key="line" color={s.tint} bold>{`${s.mark} ${s.ending}`}</Text>
  }
}

const drawStatus = (el: ElementTable, style: Style, run: ShellRun, now: number | null, parts: StatusParts): RenderElement => {
  const { Box, Text } = el
  const s = statusOf(style, run, now)
  const status = style.handoffRun.status
  const band = status === 'none' ? {} : { backgroundColor: statusBand(style.theme, style.background, status), paddingX: 1 }
  const row = (
    <Box key="row" flexDirection="row" flexWrap="wrap" columnGap={1}>
      {parts.lead}
      <Box key="text" flexShrink={1}>{statusHead(el, style, s)}</Box>
      <Box key="tail" flexGrow={1} flexDirection="row" justifyContent="flex-end" columnGap={1}>{parts.tail}</Box>
    </Box>
  )
  return (
    <Box key="status" flexDirection="column" {...band}>
      {row}
      {style.handoffRun.line === 'two' ? <Text key="details" dimColor wrap="wrap">{s.details}</Text> : null}
    </Box>
  )
}

type Wrap = 'wrap' | 'truncate-end'

const lineColor = (style: Style, line: ShellLine): string | undefined => (line.stream === 'stderr' ? style.theme.diffRemoved : style.theme.codeText)

const NUMBER_CUTS = { off: '', bar: '│ ', thin: '▏ ', dotted: ' ┊ ' } as const

const numberOf = (style: Style, first: number, count: number, n: number): string | null => {
  const numbers = style.handoffRun.numbers
  if (numbers === 'off') return null
  return `${String(first + n).padStart(String(first + count - 1).length)}${NUMBER_CUTS[numbers]}`
}

type BlockPart = { run: ShellRun; lines: readonly ShellLine[]; first: number; wrap: Wrap; tail: RenderElement | null; room: number }

const LEFT_BAR = '│ '

const barText = ({ Text }: ElementTable, style: Style): RenderElement | null => {
  if (!leftBar(style)) return null
  const color = frameColor(style)
  return <Text key="bar" color={color.borderColor} dimColor={color.borderDimColor}>{LEFT_BAR}</Text>
}

type LineParts = { bar: RenderElement | null; number: string | null; text: string; color: string | undefined; last: boolean }

const lineParts = (el: ElementTable, style: Style, { lines, first }: BlockPart, line: ShellLine, n: number): LineParts => ({
  bar: barText(el, style),
  number: numberOf(style, first, lines.length, n),
  text: line.text || ' ',
  color: lineColor(style, line),
  last: n === lines.length - 1,
})

const blockRows = (el: ElementTable, style: Style, part: BlockPart): RenderElement[] => {
  const { Box, Text } = el
  return part.lines.map((line, n) => {
    const { bar, number, text, color, last } = lineParts(el, style, part, line, n)
    const tailed = last && part.tail !== null
    return (
      <Box key={`o${n}`} flexDirection="row">
        {bar}
        {number === null ? null : <Box key="n" width={width(number)} flexShrink={0}><Text dimColor>{number}</Text></Box>}
        <Box key="l" {...(tailed ? { flexShrink: 1 } : { width: 0, flexGrow: 1 })}><Text color={color} wrap={part.wrap}>{text}</Text></Box>
        {tailed ? part.tail : null}
      </Box>
    )
  })
}

const blockText = (el: ElementTable, style: Style, part: BlockPart, tailText: string): RenderElement => {
  const { Text } = el
  return (
    <Text wrap="wrap">
      {part.lines.map((line, n) => {
        const { bar, number, text, color, last } = lineParts(el, style, part, line, n)
        const used = (bar ? width(LEFT_BAR) : 0) + width(number ?? '') + width(text) + (last ? width(tailText) : 0)
        return (
          <Text key={`o${n}`}>
            {bar}
            {number === null ? null : <Text key="n" dimColor>{number}</Text>}
            <Text key="l" color={color}>{text}</Text>
            {last ? part.tail : null}
            {' '.repeat(Math.max(0, part.room - used))}
            {last ? null : '\n'}
          </Text>
        )
      })}
    </Text>
  )
}

type Clicked = (face: RenderElement) => RenderElement

const drawBlock = (el: ElementTable, style: Style, part: BlockPart, click: Clicked | null = null, tailText = ''): RenderElement => {
  const { Box, Text } = el
  const box = windowBox(style)
  const empty = <Text key="none" dimColor>{part.run.state === 'running' ? 'no output yet' : 'no output'}</Text>
  const inner = { ...part, room: Math.max(1, part.room - boxChrome(box)) }
  const body = !part.lines.length ? empty : click === null ? blockRows(el, style, inner) : click(blockText(el, style, inner, tailText))
  return (
    <Box key="block" flexDirection="column" {...box}>
      {body}
    </Box>
  )
}

const tailWords = (folded: boolean, earlier: number): string => (folded ? `  ⋯ ${earlier} more` : '  ⋯ fewer')

const moreText = ({ Text }: ElementTable, style: Style, all: number, noun: string, earlier: number) => (folded: boolean): RenderElement => {
  switch (style.handoffRun.more) {
    case 'earlier':
      return <Text dimColor italic>{folded ? `↑ ${earlier} earlier lines` : `↓ hide the ${earlier} earlier lines`}</Text>
    case 'corner':
      return <Text dimColor>{folded ? `⋯ ${all}` : `⋯ ${TAIL_LINES}`}</Text>
    case 'tail':
      return <Text dimColor>{tailWords(folded, earlier)}</Text>
    case 'arrow':
      return <Text color={style.theme.codeComment}>{folded ? '▸' : '▾'}</Text>
    case 'button':
      return <Text dimColor>{folded ? `[ show ${noun} ]` : '[ show fewer ]'}</Text>
  }
}

type Click = { fold: DetailsFold; allId: string; hideId: string; key: string; noun: string; count: number; toggled: boolean }

const clickOf = (el: ElementTable, style: Style, c: Click): Clicked | null => {
  switch (style.handoffRun.click) {
    case 'all':
      return c.toggled ? face => c.fold(c.allId, `${c.key}.outclick`, c.noun, { face: () => face })?.element ?? face : null
    case 'fold': {
      const hidden = <el.Text dimColor>{`▸ ${c.count} output ${c.count === 1 ? 'line' : 'lines'} hidden`}</el.Text>
      return face => c.fold(c.hideId, `${c.key}.outhide`, 'output', { face: shown => (shown ? face : hidden), label: 'hide the output lines', close: 'show the output lines' })?.element ?? face
    }
    case 'none':
      return null
  }
}

const besideMoves = ({ Box }: ElementTable, style: Style, block: RenderElement, moves: RenderElement[]): RenderElement => {
  const column = <Box key="moves" width={moveColumn(style) - 1} flexShrink={0} flexDirection="column">{moves}</Box>
  const lines = <Box key="b" width={0} flexGrow={1}>{block}</Box>
  return <Box key="output" flexDirection="row" columnGap={1}>{style.handoffRun.moves === 'column' ? [column, lines] : [lines, column]}</Box>
}

type Toggle = { folded: boolean; element: RenderElement } | null

const tailParts = (style: Style, toggle: Toggle, click: Clicked | null, face: RenderElement) => {
  if (toggle === null || style.handoffRun.more !== 'tail') return { tailInside: false, tail: null, after: [] }
  if (style.handoffRun.click === 'fold') return { tailInside: false, tail: null, after: [toggle.element] }
  return { tailInside: true, tail: click === null ? toggle.element : face, after: [] }
}

type Window = { fold: DetailsFold; key: string; foldId: string; room: number; moves: RenderElement[] }

export const drawSubWindow = (el: ElementTable, style: Style, run: BackgroundShellRun, { fold, key, foldId, room, moves }: Window): RenderElement => {
  const lines = run.output
  const { more } = style.handoffRun
  const noun = run.lineCount > lines.length ? `the last ${lines.length} of ${run.lineCount} lines` : `all ${run.lineCount} lines`
  const allId = `${foldId}.output.${run.id}`
  const earlier = lines.length - TAIL_LINES
  const face = moreText(el, style, lines.length, noun, earlier)
  const toggle = run.lineCount > TAIL_LINES ? fold(allId, `${key}.outfold`, noun, more === 'button' ? undefined : { face }) : null
  const folded = toggle?.folded ?? false
  const shown = toggle !== null && !folded ? lines : lines.slice(-TAIL_LINES)
  const click = clickOf(el, style, { fold, allId, hideId: `${foldId}.outhide.${run.id}`, key, noun, count: lines.length, toggled: toggle !== null })
  const { tailInside, tail, after } = tailParts(style, toggle, click, face(folded))
  const at = (place: typeof more) => (toggle && more === place ? [toggle.element] : [])
  const side = beside(style) && moves.length > 0
  const part = { run, lines: shown, first: run.lineCount - shown.length + 1, wrap: 'wrap' as const, tail, room: side ? room - moveColumn(style) : room }
  const block = drawBlock(el, style, part, click, tailInside ? tailWords(folded, earlier) : '')
  const output = side ? besideMoves(el, style, block, moves) : block
  return (
    <el.Box key={`${key}.window`} flexDirection="column">
      {drawStatus(el, style, run, null, { lead: at('arrow'), tail: [...at('corner'), ...(side ? [] : moveGroup(el, moves))] })}
      {at('earlier')}
      {output}
      {at('button')}
      {after}
    </el.Box>
  )
}

export const drawRunResult = (el: ElementTable, style: Style, runs: readonly ShellRun[], tools: ShellTools, fold: DetailsFold, key: string, foldId: string, room: number): RenderElement[] => {
  const latest = latestRun(runs)
  if (latest === undefined) return []
  if (latest.runner !== 'background') return [<el.Box key={`${key}.runline`}>{drawStatus(el, style, latest, null, { lead: [], tail: [] })}</el.Box>]
  const view = latest.view
  const moves = moveButtons(style, tools.button, latest, view, `${key}.move`)
  if (view === 'card') return [drawSubWindow(el, style, latest, { fold, key, foldId, room, moves })]
  return [
    <el.Box key={`${key}.runline`} flexDirection="column">
      {drawStatus(el, style, latest, null, { lead: [], tail: moveGroup(el, moves) })}
      <el.Text key="where" dimColor>{`output ${VIEW_PLACES[view]}`}</el.Text>
    </el.Box>,
  ]
}

export const drawLiveRun = (el: ElementTable, style: Style, run: BackgroundShellRun, now: number, lines: number, key: string, controls: RenderElement[]): RenderElement => {
  const { Box, Text } = el
  const shown = run.output.slice(-lines)
  return (
    <Box key={key} flexDirection="column">
      <Box key="head" flexDirection="row" columnGap={2}>
        <Box width={0} flexGrow={1}><Text wrap="truncate-end" color={style.theme.codeCommand}>{`$ ${run.command.split('\n')[0]}`}</Text></Box>
        {moveGroup(el, controls)}
      </Box>
      {drawStatus(el, style, run, now, { lead: [], tail: [] })}
      {drawBlock(el, style, { run, lines: shown, first: run.lineCount - shown.length + 1, wrap: 'truncate-end', tail: null, room: 0 })}
    </Box>
  )
}

export const RUN_CLOSE_TEXT = ' × '

export const BAND_RUN_ROWS = 10

export const liveChrome = (style: Style): number => 1 + (style.handoffRun.line === 'two' ? 2 : 1) + (windowBox(style).borderStyle ? 2 : 0)

export const liveRunLines = (style: Style, run: BackgroundShellRun): number => Math.max(1, Math.min(BAND_RUN_ROWS - liveChrome(style), run.output.length))

const runLabel = (style: Style, runner: Runner): string => `${style.runIcon} ${runnerWord(runner)}`

export const shellCellWidth = (style: Style): number =>
  style.handoffRun.runners.reduce((sum, runner) => sum + Math.max(width(cardGlyph(runLabel(style, runner))), width(cardGlyph(`■ ${runnerWord(runner)}`))), 0)

export const shellMark = ({ Box, Text }: ElementTable, style: Style, runs: readonly ShellRun[]): RenderElement => {
  const latest = latestRun(runs)
  const shown = latest === undefined ? null : statusOf(style, latest, null)
  return <Box key="mark" width={MARK_WIDTH} flexShrink={0}><Text color={shown?.tint}>{shown?.mark ?? ''}</Text></Box>
}

type Swap = { swap: '■' | '↗'; action: ShellAction; label: string }

const swapOf = (active: RunningRun | undefined, word: string, first: string): Swap | null => {
  if (active === undefined) return null
  if (active.runner === 'background') return { swap: '■', action: { kind: 'stop', id: active.id }, label: `stop ${first}` }
  if (active.pane === undefined) return null
  return { swap: '↗', action: { kind: 'goto', pane: active.pane }, label: `go to the ${word} running ${first}` }
}

const isRunning = (run: ShellRun): run is RunningRun => run.state === 'running'

export const shellButtons = ({ Box }: ElementTable, style: Style, command: string, mark: string, tools: ShellTools, key: string): RenderElement[] => {
  const first = command.split('\n')[0]!
  const runs = tools.runs[mark] ?? []
  const last = latestRun(runs)?.runner
  return style.handoffRun.runners.map(runner => {
    const word = runnerWord(runner)
    const swap = swapOf(runs.filter(isRunning).find(r => r.runner === runner.kind), word, first)
    const text = cardGlyph(swap === null ? runLabel(style, runner) : `${swap.swap} ${word}`)
    const glyph: string | MarkedFace = runner.kind === last ? { kind: 'marked', text, mark: style.handoffRun.placeMark } : text
    const action: ShellAction = swap === null ? { kind: 'run', runner, command, mark } : swap.action
    const label = swap === null ? `run ${first} ${runnerPlace(runner)}` : swap.label
    return <Box key={runner.kind} flexShrink={0}>{tools.button(action, glyph, label, `${key}.${runner.kind}`)}</Box>
  })
}

const shellRunWidth = (style: Style, entries: readonly CardEntry[]): number =>
  Math.max(entries.some(e => runnable(e)) ? width(cardGlyph(style.runIcon)) : 0, entries.some(e => e.kind === 'terminal') ? shellCellWidth(style) : 0)

const shellEntryRun = (el: ElementTable, style: Style, tools: CardTools, shell: ShellTools, runWidth: number) => (e: CardEntry, frame: EntryFrame): EntryRun => {
  const runBox = (inner: RenderElement[]) => <el.Box key="run" width={runWidth} flexShrink={0} flexDirection="row" justifyContent="flex-end">{inner}</el.Box>
  if (e.kind !== 'terminal') {
    if (runnable(e) === undefined) return { cell: [<el.Box key="mark" width={MARK_WIDTH + runWidth} flexShrink={0} />], below: [] }
    const [mark, ...button] = slashCell(el, style, e, tools, frame)
    return { cell: [...(mark === undefined ? [] : [mark]), runBox(button)], below: [] }
  }
  const mark = runMark(tools.scope, frame.key, frame.i)
  const runs = shell.runs[mark] ?? []
  return {
    cell: [shellMark(el, style, runs), runBox(shellButtons(el, style, e.text, mark, shell, `${frame.key}.run${frame.i}`))],
    below: drawRunResult(el, style, runs, shell, tools.fold, `${frame.key}.${frame.i}`, frame.foldId, frame.room + commandExtra(style)),
  }
}

export type EntryRuns<T extends CardTools> = { runs: boolean; buttonWidth: number; tools: T & RunCardTools }

export const entryRuns = <T extends CardTools>(el: ElementTable, style: Style, tools: T, entries: readonly CardEntry[]): EntryRuns<T> => {
  const kinds = entries.map(e => e.kind)
  const shell = tools.shell
  if (shell === null || !style.handoffRun.runners.length || !entries.some(e => e.kind === 'terminal')) {
    const runs = entries.some(e => runnable(e) !== undefined)
    return { runs, buttonWidth: buttonsWidth(style, kinds, runs), tools: { ...tools, entryRun: slashEntryRun(el, style, tools) } }
  }
  const runWidth = shellRunWidth(style, entries)
  return { runs: true, buttonWidth: buttonsWidth(style, kinds, false) + MARK_WIDTH + runWidth, tools: { ...tools, entryRun: shellEntryRun(el, style, tools, shell, runWidth) } }
}
