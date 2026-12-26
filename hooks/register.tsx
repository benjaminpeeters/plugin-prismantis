import { atom, read, update } from 'claude-code'
import type { HookStream, TurnStepChunk, TurnStepInput, TurnStepResult } from 'claude-code'
import type { CommandRunInput, CommandRunResult, EngineInterface, PluginOptions, PromptFillArgs, PromptOrigin, PromptSubmitInput, PromptSubmitResult, Register, RenderElement, RenderSurface, SessionMessage, TurnCompleteInput, TurnStepToolUse } from 'claude-code'

import { clockText, promptKey, sentAt, withRecord, withReply } from './clock'
import type { Formula } from './latex'
import { LATEX_DPR, LATEX_FONT_PX, MAX_IMAGE_BYTES, fitImage, fitsImage, imageFile, imageOf, keepFormulas, mathOf, padFor, pickFormula, pngSize, ratexColor, renderedOf } from './latex'
import type { Block } from './markdown'
import { nestedBlocks, parse } from './markdown'
import type { ClipboardBackend } from './clipboard'
import { clipboardCommand } from './clipboard'
import { FIGURE_HINT } from './figure'
import type { DiffPalette } from './diff-palettes'
import { DIFF_PALETTES, DIFFS_TEXT, paletteOptions } from './diff-palettes'
import { COMPACT_STEPS, NOTHING_TO_COMPACT, RESUME_PROMPT, keptLine, keptMessages, pinnedOutside, withGuidance } from './compaction'
import { drawDraft, isDraftLang } from './draft'
import type { AskButton, DetailsFold, EntryPin, FillButton, RunButton, RunTarget, SlashCommand } from './cards'
import { RUN_PURPLE, accentOf, cardGlyph } from './cards'
import type { OwnCommand } from './own-run'
import { DRAFT_IN_BOX, FILLS_KEPT, filledMark, isOwnCommand, ownCommands, pendingFill } from './own-run'
import type { Handed, HandoffCard, Refusal } from './handoff'
import { HANDOFF_SAMPLE, HANDOFF_TOOL, drawHandoff, drawRefusedFold, drawnHandoff, explainPrompt, handoffRejection, handoffLast, handoffOpenings, handoffToolSpec, isHandoffLang, parseHandoff, toolHandoff } from './handoff'
import type { HandedOver, Reminder } from './handoff-check'
import type { ReminderToggle, ReminderWords } from './reminder'
import { NEXT_NOTE, REMINDER_MARK, REMIND_RESULT, REMIND_TOOL, REMIND_TOOL_SPEC, drawPromptStandIn, drawReminderFold, readReminderRow, readRemindInput, remindCallId, reminderWords } from './reminder'
import { handedCommands, reminderOf, scanReply, unhanded, withHanded } from './handoff-check'
import type { BackgroundShellRun, MarkedFace, ShellAction, ShellButton, ShellTools } from './runs'
import { RUN_CLOSE_TEXT, drawLiveRun, heldText, heldTool, liveChrome, liveRunLines, moveButtons, moveFace } from './runs'
import type { Afterwards, Launcher, PanePlan, TerminalRunner } from './shell'
import { DETACHERS, LAUNCHER_NAMES, NO_DETACHER, NO_PARTIAL, LIST_ARGV, MACOS_LAUNCHER, backgroundArgv, customArgv, gotoArgv, isIdleShell, paneArgv, paneIdOf, panePlan, pathDirs, psArgv, reuseLine, posixShell, runFiles, runScript, runsDir, sendTextArgv, statusEnds, tabArgv, terminalArgv, windowArgv, withPiece, withRest, runnerWord } from './shell'
import type { Opening, PlaceKind, Places } from './places'
import { without } from './places'
import type { CanonicalFill, BandSite, BackgroundEnding, FoldState, LostEnding, OpenFound, OpenItem, OpenMarks, RunFiles, RunMark, RunView, RowMark, RowPlace, RunningRun, ShellRun, StoredPlace, TerminalEnding, TrialFocus, TrialRun, TrialState, TurnWindow, Verdict } from '../types'
import type { StepProblem, StepSet, StepTools } from './steps'
import { STEPS_SAMPLE, STEPS_TOOL, STEPS_TOOL_SPEC, cycled, drawSteps, statusKey, stepsOpenings, stepsResult, toolSteps } from './steps'
import type { TrialFeature, TrialShown, TrialSpec, TrialView } from './trials'
import { CLOSE, LAST, NOTE_WORD, NOTHING_TO_CLOSE, NO_BAND, TRIAL_SHAPE, TRIAL_STATE, afterLead, bandRun, checkedTrials, checkInRun, checkSummary, closeBand, closedNote, deliverInRun, keptNotes, lastRun, legendInRun, markInRun, moveInRun, noteInRun, noteProblem, selectInRun, noTrial, noteLead, noteReply, pickInRun, pickNotes, readHead, readNote, readPicks, readTrialArgs, reopenRun, startRun, tabInRun, trialHead, trialList } from './trials'
import type { BandActions, BandCommand, BandPress, BandView } from './trial-band'
import { BAND_KEYS, bandKey, drawTrialForm, missingTrial, stepRing } from './trial-band'
import type { FormRows, ItemActs, ItemRow, ItemsView } from './open-band'
import { FOLDED_ROWS, HEAD_ONLY_ROWS, answerPrompt, drawAnswerMark, drawOpenBand, reminderPrompt, withoutLead } from './open-band'
import type { Asks, BandItem, ItemStamp, RunOutput, WaitingUse } from './open-items'
import type { PinEvent } from './pins'
import type { CommandItem, PinItem, ShellRunner } from '../types'
import { PIN_GLYPH, PIN_ROW, commandPinLabel, commandPinOf, commandPinOff, drawReplyIcon, isPinOpen, pinInk, pinOf, pinOff, pinOffOf, pinnedAgain, pinnedSubjects, pinsFrom, replyInk } from './pins'
import { ANSWER_RESULT, ANSWER_TOOL, ANSWER_TOOL_SPEC, FOUND_SHAPE, ITEM_AT_ROW, NOTHING_FOUND, NO_MARKS, NO_QUESTION_WAITING, OPEN_SHAPE, RECEIVED_ROW, RESOLVE_RESULT, RESOLVE_TOOL, RESOLVE_TOOL_SPEC, allWaiting, answersFrom, receivedFrom, receivedRow, broughtBack, closedIds, matchedItems, openTests, questionNote, questionsIn, stampsFrom, timesOfItems, toggledMore, toolAnswer, unansweredKey, toolResolve, unknownItem, commandItems, commandsWithPins, isKeyedByUser, FAILED_ROW, RAN_ROW, failedRow, failuresFrom, failureReport, ranFrom, ranItem, ranRow, isSentForUser, readOrigin, undeclaredOriginNotice, withAsked, withQuestionNote, withClosedAll, withCopied, withRetired, withRowClosed } from './open-items'
import { NO_FLOW, TURN_FOOTER, drawsAsMessage, markFlow, isStep, markedIn, nextMarkOnly, paired, placeOf, stepKey, stepTexts, toolSeen, windowClosed, withFlow } from './turns'
import type { FooterMark, FooterPair, FooterSide } from './turns'
import { renderLine } from './render-log'
import type { Entry, NotesView, Release, Versions } from './notes'
import { NOTES_SHOWN, NOTES_RUN_ID, NOTES_SEEN, PICK_ARG, PICK_CHOICES, entryPrompt, notesText, notesViewOf, patternsOf, pickReleases, releaseView, releasesOf, seenAfter, summaryPrompt, withNote } from './notes'
import type { Folds, Picker } from './notes-draw'
import { drawNotes, paintOf } from './notes-draw'
import { drawDiagrams } from './mermaid'
import type { CopyButton, DrawFold, DrawnBlock, DrawPaste, Fold, FoldLook, TerminalEnv } from './render'
import type { AgentColors, AsideMessage, RowHint, RowToggle, TalkHint, TalkKind, ToolRow } from './render'
import { MARK, MESSAGE_LOOK, agentColor, agentDefinition, delegatedType, sentMessage, unknownAgent, callEnding, continuesLaunch, launchedInBackground, columnsOf, hintAside, isAsk, messageAside, peerSender, record, rememberBounded, withStepRule, renderAnswers, renderHintAside, asideResult, resultAside, bashEdits, fileStats, glyphButton, foldLook, foldPlainPrompt, foldReply, foldOpen, iconButton, drawMath, drawsHyperlinks, editNotes, fileRoot, hasShellOutput, instanceKey, isReadOnlyCall, leftToEngine, markerRoom, mirrored, noteTip, proseMeasure, pasteLang, pathsToProbe, remember, rememberCall, renderBashEdits, renderBlocks, renderDiffCard, renderExpandedShell, renderFailure, renderShellResult, renderToolGroup, renderToolRow, renderTurnDuration, renderUserPrompt, takesClickableMarks, takesEditorLinks, takesHttpLinks, withoutBashEdits } from './render'
import type { SetupStep } from './help'
import { HINT, ISSUE_HINT, REFUSED_SAMPLE, SETUP_DONE, SETUP_PANE_KEYS, SETUP_PANE_OPENED, THEME_PREVIEW, findSetup, helpText, languageShowcase, rtlShowcaseText, setupParts, setupSteps, setupText, setupValueOf, showcaseText } from './help'
import { PRESET_NAMES } from './presets'
import type { FoldedRefusal, HandoffCardLayout, Style } from './theme'
import { RANDOM_THEMES, pickTheme, resolveStyle, stackedIndent } from './theme'
import type { Terminal } from './rtl'
import { ROW_MARK_TEXT, TERMINALS, hasRtl, opensLatin } from './rtl'

const HINTED_ORIGINS = ['composer', 'bridge', 'plugin'] as const satisfies readonly PromptOrigin['kind'][]

const takesHint = (origin: PromptOrigin): boolean => HINTED_ORIGINS.some(kind => kind === origin.kind)

const LATEX_HINT = 'This terminal typesets LaTeX math: a formula in $$…$$ on lines of its own, or in a ```math block, renders as an image (KaTeX syntax). Inline $…$ does not render, so write inline math as plain text or Unicode.'

const detectTerminal = async ($: EngineInterface): Promise<Terminal | null> => {
  const program = await $.env.get('TERM_PROGRAM')
  const term = await $.env.get('TERM')
  if ((await $.env.get('KITTY_WINDOW_ID')) || term === 'xterm-kitty') return 'kitty'
  if (program === 'Apple_Terminal') return 'apple-terminal'
  if (program === 'WarpTerminal') return 'warp'
  if (program === 'ghostty') return 'ghostty'
  if (program === 'WezTerm') return 'wezterm'
  if (program === 'vscode') return 'vscode'
  if (program === 'iTerm.app') return 'iterm'
  if (term === 'alacritty' || (await $.env.get('ALACRITTY_WINDOW_ID'))) return 'alacritty'
  if (await $.env.get('WT_SESSION')) return 'windows-terminal'
  if (await $.env.get('VTE_VERSION')) return 'gnome'
  if (await $.env.get('KONSOLE_VERSION')) return 'konsole'
  return null
}

const applyRtl = async ($: EngineInterface, style: Style): Promise<Terminal | null> => {
  if (style.rtl === 'off') return null
  if (style.rtl !== 'auto') return style.rtl
  const terminal = await detectTerminal($)
  style.reorder = terminal !== null
  if (terminal) style.shape = TERMINALS[terminal]
  return terminal
}

const expandedCalls = new Set<string>()
const readOnlyCalls = new Set<string>()
const askInputs = new Map<string, unknown>()
const interruptedCalls = new Set<string>()

const formulas = atom({ plugin: 'prismantis', key: 'formulas' } as const, {})
const latexDir = atom({ plugin: 'prismantis', key: 'dir' } as const, '')
const unfolded = atom({ plugin: 'prismantis', key: 'unfolded' } as const, [] as string[])
const agentCalls = atom({ plugin: 'prismantis', key: 'agentCalls' } as const, {} as Record<string, string>)

const notesPicked = atom({ plugin: 'prismantis', key: 'notesPicked' } as const, {} as Record<string, string>)
const notesFolds = atom({ plugin: 'prismantis', key: 'notesFolds' } as const, {} as Record<string, FoldState>)
const handoffRuns = atom({ plugin: 'prismantis', key: 'handoffRuns' } as const, {} as Record<string, RunMark>)
const pendingFills = atom({ plugin: 'prismantis', key: 'pendingFills' } as const, {} as Record<string, CanonicalFill>)
const bandFocus = atom({ plugin: 'prismantis', key: 'bandFocus' } as const, null as TrialFocus)

type RunPicks = Record<string, Record<string, number>>

const trialState = atom({ plugin: 'prismantis', key: 'trialState' } as const, TRIAL_STATE, { shape: TRIAL_SHAPE })

const trialPicks = atom({ plugin: 'prismantis', key: 'trialPicks' } as const, {} as RunPicks, { shape: TRIAL_SHAPE })


const openMarks = atom({ plugin: 'prismantis', key: 'openMarks' } as const, NO_MARKS, { shape: OPEN_SHAPE })

const openFound = atom({ plugin: 'prismantis', key: 'openFound' } as const, NOTHING_FOUND, { shape: FOUND_SHAPE })

const pinnedIds = atom({ plugin: 'prismantis', key: 'pinnedIds' } as const, [] as string[])

const picksOf = (trials: TrialState): RunPicks => Object.fromEntries(trials.runs.map(r => [String(r.run), r.picks]))

const syncPicks = async ($: EngineInterface): Promise<void> => {
  for (;;) {
    const fresh = picksOf(await read($, trialState))
    if (JSON.stringify(fresh) === JSON.stringify(await read($, trialPicks))) return
    await update($, trialPicks, () => fresh)
  }
}

const changeTrials = async ($: EngineInterface, next: (trials: TrialState) => TrialState): Promise<TrialState> => {
  const changed = await update($, trialState, next)
  await syncPicks($)
  return changed
}
const stepsStatus = atom({ plugin: 'prismantis', key: 'stepsStatus' } as const, {} as Record<string, Verdict>)

const STATUSES_KEPT = 500

const RUNS_KEPT = 500
const shellRuns = atom({ plugin: 'prismantis', key: 'shellRuns' } as const, {} as Record<string, ShellRun[]>)
const SHELL_ENTRIES_KEPT = 200
const RUNS_PER_ENTRY = 5
const flowState = atom({ plugin: 'prismantis', key: 'markFlow' } as const, NO_FLOW)
const openSteps = atom({ plugin: 'prismantis', key: 'openSteps' } as const, [] as string[])
const placeOrder = atom({ plugin: 'prismantis', key: 'placeOrder' } as const, [] as string[])
const sent = atom({ plugin: 'prismantis', key: 'sent' } as const, [])
const replies = atom({ plugin: 'prismantis', key: 'replies' } as const, [])
const turnSteps = atom({ plugin: 'prismantis', key: 'turnSteps' } as const, {} as Record<string, true>)
const handedOver = atom({ plugin: 'prismantis', key: 'handedOver' } as const, {} as HandedOver)
const reminderPrompts = atom({ plugin: 'prismantis', key: 'reminderPrompts' } as const, [] as string[])
const reminderTurns = atom({ plugin: 'prismantis', key: 'reminderTurns' } as const, [] as string[])
const reminderContext = atom({ plugin: 'prismantis', key: 'reminderContext' } as const, [] as string[])
const carryingPrompt = atom({ plugin: 'prismantis', key: 'carryingPrompt' } as const, null as string | null)
const turnWindow = atom({ plugin: 'prismantis', key: 'turnWindow' } as const, null as TurnWindow | null)
const setupAt = atom({ plugin: 'prismantis', key: 'setupAt' } as const, 0)
const setupFocus = atom({ plugin: 'prismantis', key: 'setupFocus' } as const, '')
const setupLand = atom({ plugin: 'prismantis', key: 'setupLand' } as const, '')
const foundPaths = atom({ plugin: 'prismantis', key: 'foundPaths' } as const, [])
const markedRows = atom({ plugin: 'prismantis', key: 'markedRows' } as const, [] as string[])
const ROWS_KEPT = 2000

const flowTools = (style: Style): string[] => [...(style.handoff ? [HANDOFF_TOOL] : []), ANSWER_TOOL]

const readFlow = async ($: EngineInterface, style: Style): Promise<void> => {
  const found = markFlow(await $.session.messages(), flowTools(style))
  await update($, flowState, kept => withFlow(kept, found))
}

const settleFlow = async ($: EngineInterface, style: Style, markOnly: Map<string, boolean>, { turnId, agentId }: { turnId: string; agentId?: string | undefined }): Promise<void> => {
  if (agentId !== undefined) return
  markOnly.delete(turnId)
  await readFlow($, style)
}

const continuesCard = async ($: EngineInterface, text: string, place: RowPlace): Promise<boolean> =>
  place === 'continuing' || (await read($, flowState)).continued[text.trim()] === true

const noteContinued = async ($: EngineInterface, text: string): Promise<void> => {
  await update($, flowState, kept => withFlow(kept, { ...NO_FLOW, continued: { [text]: true } }))
}

const readTurnSteps = async ($: EngineInterface): Promise<void> => {
  const steps = stepTexts(await $.session.messages())
  await update($, turnSteps, () => steps)
}

const livePlace = async ($: EngineInterface): Promise<StoredPlace> => placeOf(await read($, openSteps), await read($, turnWindow))

const markRow = async ($: EngineInterface, id: string, mark: RowMark): Promise<void> => {
  await $.state.set({ plugin: 'prismantis', key: 'rowMark', id }, mark)
  let evicted: string[] = []
  await update($, markedRows, index => {
    const next = markedIn(index, id, ROWS_KEPT)
    evicted = next.evicted
    return next.index
  })
  for (const old of evicted) await $.state.set({ plugin: 'prismantis', key: 'rowMark', id: old }, null)
}

const markStored = async ($: EngineInterface, id: string): Promise<void> => {
  await markRow($, id, { kind: 'stored', place: await livePlace($), at: await $.clock.now() })
}

const markFooter = async ($: EngineInterface, mark: FooterMark | undefined): Promise<void> => {
  if (mark !== undefined) await markRow($, mark.row, { kind: 'footer', endedAt: mark.at })
}

const rowMark = async ($: EngineInterface, id: string): Promise<RowMark | undefined> => (await $.state.get({ plugin: 'prismantis', key: 'rowMark', id })).value ?? undefined

const rowPlace = async ($: EngineInterface, id: string): Promise<RowPlace> => {
  const mark = await rowMark($, id)
  return mark?.kind === 'stored' ? mark.place : 'earlier'
}

const promptTime = async ($: EngineInterface, style: Style, id: string, text: string): Promise<string | undefined> => {
  if (style.clock === 'off') return undefined
  const mark = await rowMark($, id)
  const stored = mark?.kind === 'stored' ? mark.at : undefined
  const at = stored === undefined ? undefined : sentAt(await read($, sent), text, stored)
  return at === undefined ? undefined : clockText(at, await $.clock.now(), style.clock)
}

type FooterParts = { time?: string | undefined; answer?: string | undefined }

const footerParts = async ($: EngineInterface, style: Style, id: string): Promise<FooterParts> => {
  const kept = style.copyButtons && style.replyCopy === 'footer' ? await read($, replies) : []
  if (style.clock === 'off' && kept.length === 0) return {}
  const mark = await rowMark($, id)
  if (mark?.kind !== 'footer') return {}
  const endAt = mark.endedAt
  const answer = kept.findLast(reply => reply.at === endAt)?.text
  if (style.clock === 'off') return { answer }
  return { answer, time: clockText(endAt, await $.clock.now(), style.clock) }
}

const reasonOf = (err: unknown): string => (err instanceof Error ? err.message : String(err))

const dropOldest = <T,>(items: readonly T[], max: number, pinned: (item: T) => boolean): T[] => {
  let over = items.length - max
  return items.filter(item => {
    if (over <= 0 || pinned(item)) return true
    over--
    return false
  })
}

const keepLast = <T,>(record: Readonly<Record<string, T>>, key: string, value: T, max: number, pinned: (value: T) => boolean = () => false): Record<string, T> => {
  const older = Object.entries(record).filter(([k]) => k !== key)
  return Object.fromEntries([...dropOldest(older, max - 1, ([, value]) => pinned(value)), [key, value]])
}

const markRun = ($: EngineInterface, mark: string, result: RunMark) =>
  update($, handoffRuns, runs => keepLast(runs, mark, result, RUNS_KEPT))

const hostRun = async ($: EngineInterface, slash: SlashCommand, { line, mark }: RunTarget): Promise<void> => {
  await noteRan($, mark)
  const failure = await $.command.run(slash).then(() => null, reasonOf)
  await markRun($, mark, failure === null ? 'ran' : 'failed')
  if (failure !== null) $.ui.toast(`Could not run ${line}: ${failure}`)
}

const fillRun = async ($: EngineInterface, slash: SlashCommand, { line, mark }: RunTarget): Promise<void> => {
  const draft = await readDraft($, line)
  if (draft === undefined) return
  if (draft.trim()) {
    $.ui.toast(DRAFT_IN_BOX)
    return
  }
  const filled = await putInPrompt($, { text: line })
  if (!filled.isFilled) {
    notPut($, line, filled)
    return
  }
  await update($, pendingFills, fills => keepLast(fills, mark, pendingFill(slash), FILLS_KEPT))
}

const runButton = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, glyph: string, releaseNotes: boolean, slash: SlashCommand, target: RunTarget): RenderElement => {
  const press = () => (isOwnCommand(slash.command, releaseNotes) ? fillRun($, slash, target) : hostRun($, slash, target))
  return glyphButton(el, cardGlyph(glyph), <el.Button key={target.key} variant="primary" label={`run ${target.line}`} onPress={press} />, target.key)
}

const askButton = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, glyph: string, command: string, key: string): RenderElement => {
  const press = async () => {
    await $.prompt.submit({ text: explainPrompt(command) }).catch((err: unknown) => $.ui.toast(`Could not ask about ${command.split('\n')[0]}: ${reasonOf(err)}`))
  }
  return glyphButton(el, cardGlyph(glyph), <el.Button key={key} variant="primary" label={`explain ${command.split('\n')[0]}`} onPress={press} />, key)
}

const replyGlyph = (style: Style, row: { first: boolean; continued: boolean; isSummary: boolean }): string => {
  if (!row.first || row.continued) return ' '
  return row.isSummary ? style.thinkingIcon : style.replyIcon
}

type ReplyHead = { requestId: string; text: string; first: boolean; continued: boolean; isSummary: boolean }

const replyGutter = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, head: ReplyHead): Promise<RenderElement> => {
  if (!head.first || head.continued || head.isSummary) return <el.Text color={replyInk(style)}>{replyGlyph(style, head)}</el.Text>
  const pinned = (await read($, pinnedIds)).includes(head.requestId)
  const press = () => void pressPin($, style, head.requestId, head.text).catch((err: unknown) => $.ui.toast(`Could not ${pinned ? 'unpin' : 'pin'} this reply: ${reasonOf(err)}`))
  return drawReplyIcon({ el, style, pinned, press })
}

type ShellLive = { streams: Map<string, () => void>; stopping: Set<string>; ticker: { cancel: () => void } | null; focused: Set<string> }

const shellLive: ShellLive = { streams: new Map(), stopping: new Set(), ticker: null, focused: new Set() }

type BackgroundRunning = Extract<RunningRun, { runner: 'background' }>

const holdsRunning = (list: readonly ShellRun[]): boolean => list.some(r => r.state === 'running')

const endedTrimmed = (list: readonly ShellRun[], max: number): ShellRun[] => dropOldest([...list].reverse(), max, run => run.state === 'running').reverse()

const addRun = ($: EngineInterface, mark: string, run: RunningRun) =>
  update($, shellRuns, all => keepLast(all, mark, endedTrimmed([run, ...(all[mark] ?? [])], RUNS_PER_ENTRY), SHELL_ENTRIES_KEPT, holdsRunning))

const withRunning = ($: EngineInterface, mark: string, id: string, change: (run: RunningRun) => ShellRun) =>
  update($, shellRuns, all => {
    const list = all[mark]
    if (!list?.some(r => r.id === id && r.state === 'running')) return all
    return { ...all, [mark]: list.map(r => (r.id === id && r.state === 'running' ? change(r) : r)) }
  })

const endBackground = async ($: EngineInterface, mark: string, id: string, ending: BackgroundEnding) => {
  const endedAt = await $.clock.now()
  await withRunning($, mark, id, r => (r.runner === 'background' ? { ...r, state: 'done', endedAt, ...ending } : r))
}

const endTerminal = async ($: EngineInterface, mark: string, id: string, ending: TerminalEnding) => {
  const endedAt = await $.clock.now()
  const run = (await read($, shellRuns))[mark]?.find(r => r.id === id)
  if (run !== undefined && run.runner !== 'background') await dropRunFiles($, run.files)
  await withRunning($, mark, id, r => (r.runner === 'background' ? r : { ...r, state: 'done', endedAt, ...ending }))
}

const runsDirFor = async ($: EngineInterface, session: string): Promise<string> => runsDir((await $.env.get('TMPDIR')) ?? '/tmp', session)

const dropRunFiles = async ($: EngineInterface, files: RunFiles): Promise<void> => {
  for (const path of [files.status, files.err, files.script]) if (await $.fs.exists(path)) await $.fs.remove(path)
}

const dropRunsDir = async ($: EngineInterface, session: string): Promise<void> => {
  const dir = await runsDirFor($, session)
  if (!(await $.fs.exists(dir))) return
  for (const entry of await $.fs.list(dir)) await $.fs.remove(`${dir}/${entry.name}`)
  await $.fs.remove(dir)
}

const openRuns = (all: Readonly<Record<string, readonly ShellRun[]>>) =>
  Object.entries(all).flatMap(([mark, list]) => list.filter(r => r.state === 'running').map(run => ({ mark, run })))

const tickShell = async ($: EngineInterface, style: Style): Promise<void> => {
  const open = openRuns(await read($, shellRuns))
  if (!open.length) {
    shellLive.ticker?.cancel()
    shellLive.ticker = null
    return
  }
  if (open.some(o => o.run.runner === 'background' && o.run.view !== 'card')) $.ui.invalidate('ui.render')
  await noteFocus($, open.flatMap(o => (o.run.runner === 'background' && o.run.view === 'pane' ? [o.run.id] : [])))
  for (const { mark, run } of open) {
    if (run.runner === 'background') continue
    const file = run.files.status
    if (!(await $.fs.exists(file))) {
      const error = `its status file ${file} is gone, so how it ended is unknown`
      await endTerminal($, mark, run.id, { ending: 'lost', error })
      $.ui.toast(`Stopped following ${run.command.split('\n')[0]}: ${error}`)
      continue
    }
    const end = statusEnds(await $.fs.read(file)).get(run.id)
    if (end === undefined) continue
    await endTerminal($, mark, run.id, end === 'closed' ? { ending: 'closed' } : { ending: 'exit', code: end })
    if (end !== 'closed') await noteExit($, style, { mark, code: end, runner: run.runner, command: run.command, output: null })
  }
}

const watchShell = ($: EngineInterface, style: Style) => {
  shellLive.ticker ??= $.clock.every(1000, () => void tickShell($, style).catch((err: unknown) => $.ui.toast(`Could not check the runs: ${reasonOf(err)}`)))
}

type ExitBase = { mark: string; code: number; command: string }

type Exit = (ExitBase & { runner: 'background'; output: RunOutput }) | (ExitBase & { runner: Exclude<ShellRunner, 'background'>; output: null })

const runPlace = (style: Style, kind: ShellRunner): string => {
  const runner = style.handoffRun.runners.find(r => r.kind === kind)
  if (runner === undefined) throw new Error(`a ${kind} run ended, but no ${kind} runner is switched on to name it by`)
  return `▷ ${runnerWord(runner)}`
}

const keepFailure = async ($: EngineInterface, style: Style, exit: Exit): Promise<void> => {
  const item = ranItem((await read($, openFound)).commands, exit.mark)
  if (item === undefined) return
  const kept = await $.session.append({ message: { ...failedRow(item.id, await $.clock.now(), exit.code), name: 'prismantis.failed' satisfies typeof FAILED_ROW } })
  if (kept.deny !== undefined) throw new Error(`the failure of ${item.command.split('\n')[0]} was not kept in the session: ${kept.deny}`)
  await update($, openFound, found => ({ ...found, failed: { ...found.failed, [item.id]: exit.code } }))
  void $.prompt.submit({ text: failureReport({ command: exit.command, code: exit.code, place: runPlace(style, exit.runner), output: exit.output }) }).catch((err: unknown) => $.ui.toast(`Could not report the failure of ${exit.command.split('\n')[0]} to Claude: ${reasonOf(err)}`))
}

const noteExit = async ($: EngineInterface, style: Style, exit: Exit): Promise<void> => {
  if (style.handoffRun.failed !== 'keep') return
  if (exit.code === 0) return noteRan($, exit.mark)
  await keepFailure($, style, exit).catch((err: unknown) => $.ui.toast(`Could not keep or report the failure of ${exit.command.split('\n')[0]}: ${reasonOf(err)}`))
}

const backgroundEnding = (ended: { code: number | null; signal: string | null }, stopped: boolean): BackgroundEnding => {
  if (ended.signal !== null) return stopped ? { ending: 'stopped' } : { ending: 'lost', error: `ended by ${ended.signal}` }
  if (ended.code !== null) return { ending: 'exit', code: ended.code }
  return { ending: 'unstarted', error: 'ended with neither an exit code nor a signal' }
}

const storeOutput = ($: EngineInterface, mark: string, { id, output, lineCount }: BackgroundRunning) =>
  withRunning($, mark, id, r => (r.runner === 'background' ? { ...r, output, lineCount } : r))

const startBackground = async ($: EngineInterface, style: Style, mark: string, base: BackgroundRunning, shell: string) => {
  let run = base
  let partial = NO_PARTIAL
  let queued = false
  let finished = false
  const flush = () => {
    queued = false
    if (!finished) void storeOutput($, mark, run)
  }
  let ending: BackgroundEnding
  let pulled = false
  try {
    const stream = $.process.spawn({ argv: backgroundArgv(shell, base.command), cwd: await $.session.cwd() })
    shellLive.streams.set(base.id, () => void stream.return({ code: null, signal: 'SIGTERM' }))
    for await (const piece of stream) {
      pulled = true
      const next = withPiece(run, partial, piece)
      run = next.run
      partial = next.partial
      if (!queued) {
        queued = true
        $.clock.after(150, flush)
      }
    }
    ending = backgroundEnding(await stream.result, shellLive.stopping.has(base.id))
  } catch (err) {
    ending = shellLive.stopping.has(base.id) ? { ending: 'stopped' } : { ending: pulled ? 'lost' : 'unstarted', error: reasonOf(err) }
  } finally {
    shellLive.streams.delete(base.id)
    shellLive.stopping.delete(base.id)
  }
  finished = true
  const rest = withRest(run, partial)
  await storeOutput($, mark, rest)
  await endBackground($, mark, base.id, ending)
  await settleRunPane($, style, base.id)
  if (ending.ending === 'exit') await noteExit($, style, { mark, code: ending.code, runner: 'background', command: base.command, output: { lines: rest.output.map(line => line.text), total: rest.lineCount } })
}

const RUN_PANE = 'prismantis-run'

const closeRunPane = ($: EngineInterface) => $.ui.close({ id: RUN_PANE }).catch((err: unknown) => $.ui.toast(`Could not close the run pane: ${reasonOf(err)}`))

const launcherOf = async ($: EngineInterface): Promise<Launcher> => {
  if (await $.fs.exists(MACOS_LAUNCHER)) return { kind: 'macos' }
  const dirs = pathDirs(await $.env.get('PATH'))
  for (const name of LAUNCHER_NAMES) {
    for (const dir of dirs) {
      const path = `${dir.replace(/\/+$/, '')}/${name}`
      if (await $.fs.exists(path)) return { kind: name === 'xdg-terminal-exec' ? 'xdg' : 'debian', path }
    }
  }
  throw new Error(`no default terminal found: looked for ${LAUNCHER_NAMES.join(' and ')} on PATH, and ${MACOS_LAUNCHER} for macOS`)
}

const leftPanePlan = async ($: EngineInterface) => {
  const me = await $.env.get('WEZTERM_PANE')
  if (me === undefined) throw new Error('▷ pane needs Claude Code running in WezTerm, and WEZTERM_PANE is not set')
  if (!/^\d+$/.test(me)) throw new Error(`▷ pane needs WEZTERM_PANE to be a pane number, and it is ${me}`)
  const listed = await $.process.run(LIST_ARGV, { timeoutMs: 5000 })
  if (listed.exitCode !== 0) throw new Error(`wezterm cli list failed: ${listed.stderr.trim() || `exit ${listed.exitCode}`}`)
  return panePlan(listed.stdout, Number(me))
}

const idlePane = async ($: EngineInterface, plan: PanePlan): Promise<boolean> => {
  if (plan.kind === 'self' || plan.tty === null) return false
  const ps = await $.process.run(psArgv(plan.tty), { timeoutMs: 5000 })
  if (ps.exitCode !== 0) throw new Error(`ps could not tell whether pane ${plan.pane} is idle: ${ps.stderr.trim() || `exit ${ps.exitCode}`}`)
  return isIdleShell(ps.stdout)
}

type TerminalOpening = { argv: string[] } & ({ pane: 'known'; id: number } | { pane: 'stdout' } | { pane: 'none' })

const terminalOpening = async ($: EngineInterface, runner: TerminalRunner, command: (cwd: string, then: Afterwards) => string[], files: RunFiles): Promise<TerminalOpening> => {
  const cwd = await $.session.cwd()
  const run = (then: Afterwards) => command(cwd, then)
  switch (runner.kind) {
    case 'pane': {
      const plan = await leftPanePlan($)
      if (!(await idlePane($, plan))) return { argv: paneArgv(plan, cwd, run('stay')), pane: 'stdout' }
      await $.fs.write(files.script, runScript(run('return')))
      return { argv: sendTextArgv(plan.pane, reuseLine(files.script)), pane: 'known', id: plan.pane }
    }
    case 'tab':
      return { argv: tabArgv(cwd, run('stay')), pane: 'stdout' }
    case 'window':
      return { argv: windowArgv(await launcherOf($), files.err, run('stay')), pane: 'none' }
    case 'custom':
      return { argv: customArgv(runner.template, cwd, files.err, run('stay')), pane: 'none' }
  }
}

const backgroundRuns = (runs: Readonly<Record<string, readonly ShellRun[]>>): BackgroundShellRun[] => Object.values(runs).flat().filter((r): r is BackgroundShellRun => r.runner === 'background')

const latestIn = (runs: Readonly<Record<string, readonly ShellRun[]>>, view: RunView): BackgroundShellRun | undefined =>
  backgroundRuns(runs)
    .filter(r => r.view === view)
    .sort((a, b) => b.startedAt - a.startedAt)[0]

const viewed = (run: ShellRun, id: string, view: RunView): ShellRun => {
  if (run.runner !== 'background') return run
  if (run.id === id) return { ...run, view }
  return view !== 'card' && run.view === view ? { ...run, view: 'card' } : run
}

const viewRun = ($: EngineInterface, id: string, view: RunView) =>
  update($, shellRuns, all => Object.fromEntries(Object.entries(all).map(([mark, list]) => [mark, list.map(r => viewed(r, id, view))])))

const moveRun = async ($: EngineInterface, id: string, to: RunView): Promise<void> => {
  const before = backgroundRuns(await read($, shellRuns)).find(r => r.id === id)
  if (before === undefined) throw new Error(`no background run ${id} to move`)
  await viewRun($, id, to)
  const paned = backgroundRuns(await read($, shellRuns)).some(r => r.view === 'pane')
  if (to === 'pane') await $.ui.open({ id: RUN_PANE, title: 'background run', rows: 14 }).catch((err: unknown) => $.ui.toast(`Could not open the run pane: ${reasonOf(err)}`))
  else if (before.view === 'pane' && !paned) await closeRunPane($)
}

const noteFocus = async ($: EngineInterface, inPane: readonly string[]): Promise<void> => {
  if (!inPane.length) return
  const pane = (await $.ui.panes()).find(p => p.id === RUN_PANE)
  if (pane?.isFocused) for (const id of inPane) shellLive.focused.add(id)
}

const settleRunPane = async ($: EngineInterface, style: Style, id: string): Promise<void> => {
  const watched = shellLive.focused.delete(id)
  const run = backgroundRuns(await read($, shellRuns)).find(r => r.id === id)
  if (run?.view !== 'pane' || watched || style.handoffRun.paneClose !== 'close') return
  await viewRun($, id, 'card')
  const running = openRuns(await read($, shellRuns)).some(o => o.run.id !== id && o.run.runner === 'background' && o.run.view === 'pane')
  if (!running) await closeRunPane($)
}

const canDetach = async ($: EngineInterface): Promise<boolean> => {
  for (const dir of pathDirs(await $.env.get('PATH'))) {
    for (const name of DETACHERS) if (await $.fs.exists(`${dir.replace(/\/+$/, '')}/${name}`)) return true
  }
  return false
}

const unstarted = async ($: EngineInterface, end: (ending: LostEnding) => Promise<void>, verb: 'run' | 'open', error: string): Promise<void> => {
  await end({ ending: 'unstarted', error })
  const tool = heldTool(error)
  $.ui.toast(tool === null ? `Could not ${verb} it: ${error}` : heldText(tool))
}

const startShellRun = async ($: EngineInterface, style: Style, action: Extract<ShellAction, { kind: 'run' }>): Promise<void> => {
  const id = crypto.randomUUID().slice(0, 8)
  const { runner, command, mark } = action
  const common = { id, command, startedAt: await $.clock.now(), state: 'running' as const }
  const { shell, problem } = posixShell(await $.env.get('SHELL'))
  if (runner.kind === 'background') {
    const base: BackgroundRunning = { ...common, runner: 'background', view: 'card', output: [], lineCount: 0 }
    const end = (ending: LostEnding) => endBackground($, mark, id, ending)
    await addRun($, mark, base)
    if (shell === null) return unstarted($, end, 'run', problem)
    if (!(await canDetach($))) return unstarted($, end, 'run', NO_DETACHER)
    watchShell($, style)
    await noteRan($, mark)
    void startBackground($, style, mark, base, shell).catch((err: unknown) => $.ui.toast(`Could not follow ${command.split('\n')[0]}: ${reasonOf(err)}`))
    return
  }
  const terminal: TerminalRunner = runner.kind === 'custom' ? runner : { kind: runner.kind }
  const end = (ending: LostEnding) => endTerminal($, mark, id, ending)
  const files = runFiles(await runsDirFor($, await $.session.id()), id)
  await $.fs.write(files.status, '')
  await addRun($, mark, { ...common, runner: terminal.kind, files })
  if (shell === null) return unstarted($, end, 'run', problem)
  const run = (cwd: string, then: Afterwards) => terminalArgv(shell, command, files.status, id, cwd, then)
  const failed = (error: string) => unstarted($, end, 'open', error)
  const opening = await terminalOpening($, terminal, run, files).catch((err: unknown) => reasonOf(err))
  if (typeof opening === 'string') return failed(opening)
  const opened = await $.process.run(opening.argv, { timeoutMs: 15000 }).catch((err: unknown) => ({ exitCode: -1, stdout: '', stderr: reasonOf(err) }))
  if (opened.exitCode !== 0) return failed(opened.stderr.trim().split('\n').at(-1) || `${opening.argv[0]} ended with ${opened.exitCode}`)
  const pane = opening.pane === 'known' ? opening.id : opening.pane === 'stdout' ? paneIdOf(opened.stdout) : undefined
  if (pane !== undefined) await withRunning($, mark, id, r => (r.runner === 'background' ? r : { ...r, pane }))
  watchShell($, style)
  await noteRan($, mark)
}

const stopShellRun = async ($: EngineInterface, id: string): Promise<void> => {
  const stop = shellLive.streams.get(id)
  if (stop !== undefined) {
    shellLive.stopping.add(id)
    stop()
    return
  }
  const found = openRuns(await read($, shellRuns)).find(o => o.run.id === id)
  if (found === undefined) return
  const ending: LostEnding = { ending: 'lost', error: 'no longer running in this session' }
  if (found.run.runner === 'background') await endBackground($, found.mark, id, ending)
  else await endTerminal($, found.mark, id, ending)
}

const pressShell = async ($: EngineInterface, style: Style, action: ShellAction): Promise<void> => {
  switch (action.kind) {
    case 'run':
      return startShellRun($, style, action)
    case 'stop':
      return stopShellRun($, action.id)
    case 'move':
      return moveRun($, action.id, action.to)
    case 'goto': {
      const went = await $.process.run(gotoArgv(action.pane), { timeoutMs: 5000 }).catch((err: unknown) => ({ exitCode: -1, stderr: reasonOf(err) }))
      if (went.exitCode !== 0) $.ui.toast(`Could not go to pane ${action.pane}: ${went.stderr.trim() || 'wezterm failed'}`)
      return
    }
  }
}

const settleOrphans = async ($: EngineInterface, style: Style): Promise<void> => {
  const open = openRuns(await read($, shellRuns))
  for (const { mark, run } of open) if (run.runner === 'background' && !shellLive.streams.has(run.id)) await endBackground($, mark, run.id, { ending: 'lost', error: 'prismantis reloaded' })
  if (open.some(o => o.run.runner !== 'background')) watchShell($, style)
}

const isStepRow = async ($: EngineInterface, style: Style, place: RowPlace, text: string, isSummary: boolean, continued: boolean): Promise<boolean> => {
  if (!style.stepMark || continued) return false
  if (isSummary) return true
  return isStep(place, await read($, turnSteps), text.trim())
}

type Typeset = Exclude<Formula, { error: true }> & { tex: string }

const showsImages = async ($: EngineInterface): Promise<boolean> => {
  if (await $.env.get('CLAUDE_CODE_FORCE_TERMINAL_IMAGES')) return true
  if (await $.env.get('TMUX')) return false
  const terminal = await detectTerminal($)
  return terminal === 'kitty' || terminal === 'ghostty'
}

type Latex = { command: string; dir: string }
type LatexSession = { style: Style; color: string; pending: Set<string>; wanted: Set<string>; batch: string[]; engine?: Promise<Latex | null>; ready?: Latex | null; stopped?: boolean; queue: Promise<void> }

const formulaKey = (color: string, tex: string) => `${color}\0${tex}`

const typeset = async ($: EngineInterface, color: string, engine: Latex, texs: string[], fontSize = LATEX_FONT_PX, dpr = LATEX_DPR): Promise<Formula[]> => {
  const { stdout } = await $.process.run(
    [engine.command, '--output-dir', engine.dir, '--color', color, '--background-color', 'transparent', '--font-size', String(fontSize), '--dpr', String(dpr)],
    { stdin: `${texs.join('\n')}\n`, timeoutMs: 2000 },
  )
  const rendered = renderedOf(stdout)
  return Promise.all(texs.map(async (_, i): Promise<Formula> => {
    if (!rendered.has(i + 1)) return { error: true }
    const png = await $.fs.read(`${engine.dir}/${String(i + 1).padStart(4, '0')}.png`, { as: 'bytes' }).then(r => r.base64, () => '')
    const size = png ? pngSize(png) : null
    return size && fitsImage(png) ? { png, ...size } : { error: true }
  }))
}

const withPadding = async ($: EngineInterface, color: string, engine: Latex, texs: string[], results: Formula[]): Promise<Formula[]> => {
  const padded: Formula[] = []
  for (const [i, result] of results.entries()) {
    const pad = 'png' in result ? padFor(result) : null
    const [again] = pad ? await typeset($, color, engine, [texs[i]!], pad.fontSize, pad.dpr).catch((): Formula[] => []) : []
    padded.push(again && 'png' in again && 'png' in result ? { ...result, padded: again } : result)
  }
  return padded
}

const startLatex = async ($: EngineInterface, latex: LatexSession): Promise<Latex | null> => {
  if (!latex.style.latex || !(await $.session.surfaces()).includes('terminal') || !(await showsImages($))) return null
  const tmp = (await $.env.get('TMPDIR')) ?? (await $.env.get('TEMP')) ?? '/tmp'
  const suffix = (await read($, latexDir)) || crypto.randomUUID()
  await update($, latexDir, () => suffix)
  const engine = { command: 'ratex-render', dir: `${tmp.replace(/[\\/]+$/, '')}/prismantis-latex-${await $.session.id()}-${suffix}` }
  const [check] = await typeset($, latex.color, engine, ['x^2'])
  return check && 'png' in check ? engine : null
}

const latexEngine = ($: EngineInterface, latex: LatexSession): Promise<Latex | null> =>
  (latex.engine ??= startLatex($, latex)
    .catch(() => null)
    .then(engine => {
      latex.ready = engine
      if (engine) $.ui.invalidate('ui.render')
      return engine
    }))

const stopLatex = (latex: LatexSession) => {
  latex.stopped = true
  latex.pending.clear()
  latex.batch = []
}

const typesetLater = async ($: EngineInterface, latex: LatexSession, texs: string[]): Promise<void> => {
  const color = latex.color
  const engine = await latexEngine($, latex)
  if (!engine || latex.stopped) return
  const results = await typeset($, color, engine, texs).then(
    done => withPadding($, color, engine, texs, done),
    () => null,
  )
  if (!results) return stopLatex(latex)
  const fresh = texs.map((tex, i) => [formulaKey(color, tex), results[i]!] as const)
  await update($, formulas, store => keepFormulas(store, fresh, latex.wanted))
  latex.wanted.clear()
  for (const tex of texs) latex.pending.delete(formulaKey(color, tex))
}

const typesetBatch = ($: EngineInterface, latex: LatexSession): Promise<void> =>
  (latex.queue = latex.queue
    .then(() => {
      const texs = latex.batch
      latex.batch = []
      return texs.length === 0 ? undefined : typesetLater($, latex, texs)
    })
    .catch((err: unknown) => {
      stopLatex(latex)
      $.ui.toast(`prismantis stopped typesetting LaTeX for this session, so formulas stay text: ${reasonOf(err)}`)
    }))

const mathOfBlocks = async ($: EngineInterface, chores: Chores, latex: LatexSession, surface: string, blocks: Block[]): Promise<Map<number, Typeset>> => {
  const maths = [...blocks.entries()].flatMap(([i, block]) => {
    const tex = mathOf(block)
    return tex === null ? [] : [{ i, tex, key: formulaKey(latex.color, tex) }]
  })
  if (surface !== 'terminal' || maths.length === 0 || !latex.ready) return new Map()
  for (const { key } of maths) latex.wanted.add(key)
  const store = (await read($, formulas)) as Record<string, Formula>
  const missing = latex.stopped ? [] : [...new Map(maths.map(({ key, tex }) => [key, tex]))].filter(([key]) => !store[key] && !latex.pending.has(key))
  if (missing.length) {
    for (const [key, tex] of missing) {
      latex.pending.add(key)
      latex.batch.push(tex)
    }
    askChore($, chores, 'math')
  }
  return new Map(maths.flatMap(({ i, tex, key }) => {
    const formula = store[key]
    return formula && 'png' in formula ? [[i, { tex, ...formula }] as const] : []
  }))
}

type Picture = { png: string; width: number; height: number; alt: string }

const pictureOf = async ($: EngineInterface, src: string, home: string): Promise<Omit<Picture, 'alt'> | null> => {
  const file = imageFile(src, home)
  if (!file) return null
  const stat = 'path' in file ? await $.fs.stat(file.path).catch(() => null) : null
  if ('path' in file && (stat?.kind !== 'file' || stat.size > MAX_IMAGE_BYTES)) return null
  const png = 'png' in file ? file.png : await $.fs.read(file.path, { as: 'bytes' }).then(r => r.base64, () => '')
  const size = png ? pngSize(png) : null
  return size && size.width > 0 && size.height > 0 && fitsImage(png) ? { png, ...size } : null
}

const loaded = new Map<string, Promise<Omit<Picture, 'alt'> | null>>()

const picturesOf = async ($: EngineInterface, style: Style, probes: Probes, surface: string, blocks: Block[]): Promise<Map<number, Picture>> => {
  const images = [...blocks.entries()].flatMap(([i, block]) => {
    const image = imageOf(block)
    return image ? [{ i, ...image }] : []
  })
  if (surface !== 'terminal' || images.length === 0 || !(await (probes.images ??= showsImages($).catch(() => false)))) return new Map()
  await locate($, style)
  const found = await Promise.all(images.map(async ({ i, alt, src }) => {
    const picture = await remember(loaded, src, () => pictureOf($, src, style.home), 50)
    return picture ? [[i, { ...picture, alt }] as const] : []
  }))
  return new Map(found.flat())
}

const locate = async ($: EngineInterface, style: Style) => {
  style.cwd = await $.session.root().catch(() => style.cwd)
  style.home ||= (await $.env.get('HOME').catch(() => undefined)) ?? (await $.env.get('USERPROFILE').catch(() => undefined)) ?? ''
}

const htmlBackend = async ($: EngineInterface): Promise<ClipboardBackend | null> => {
  if (await $.env.get('SSH_CONNECTION') || await $.env.get('SSH_TTY')) return null
  if (await $.env.get('OS') === 'Windows_NT') return 'windows'
  const helper = await $.fs.stat('/usr/bin/osascript').catch(() => null)
  if (helper?.kind === 'file') return 'macos'
  return await $.env.get('WAYLAND_DISPLAY') || await $.env.get('DISPLAY') ? 'linux' : null
}

type LinkReach = { http: boolean; editor: boolean; marks: boolean; files: string | null; paths: boolean }

type Probes = { terminal?: Promise<Terminal | null>; htmlCopy?: Promise<ClipboardBackend | null>; links?: Promise<LinkReach>; images?: Promise<boolean> }

const terminalEnv = async ($: EngineInterface): Promise<TerminalEnv> => ({
  FORCE_HYPERLINK: await $.env.get('FORCE_HYPERLINK'),
  TERM_PROGRAM: await $.env.get('TERM_PROGRAM'),
  TERM_PROGRAM_VERSION: await $.env.get('TERM_PROGRAM_VERSION'),
  TERM: await $.env.get('TERM'),
  WT_SESSION: await $.env.get('WT_SESSION'),
  LC_TERMINAL: await $.env.get('LC_TERMINAL'),
  VTE_VERSION: await $.env.get('VTE_VERSION'),
  TERMINAL_EMULATOR: await $.env.get('TERMINAL_EMULATOR'),
})

const overSsh = async ($: EngineInterface): Promise<boolean> => Boolean(await $.env.get('SSH_CONNECTION') || await $.env.get('SSH_TTY'))

const fileRootOf = async ($: EngineInterface): Promise<string> => {
  const distro = await $.env.get('WSL_DISTRO_NAME')
  const linuxTerminal = distro !== undefined && Boolean(await $.env.get('VTE_VERSION') || await $.env.get('KONSOLE_VERSION') || await $.env.get('KITTY_WINDOW_ID'))
  return fileRoot(linuxTerminal ? undefined : distro)
}

const readLinkReach = async ($: EngineInterface, style: Style): Promise<LinkReach> => {
  const base = await $.session.version().then(v => v.base, () => undefined)
  const http = takesHttpLinks(base)
  if (http) await locate($, style)
  const files = http && !(await overSsh($).catch(() => true)) ? await fileRootOf($).catch(() => 'file://') : null
  return { http, editor: takesEditorLinks(base), marks: takesClickableMarks(base), files, paths: files !== null && drawsHyperlinks(await terminalEnv($).catch(() => ({}))) }
}

const linkReach = ($: EngineInterface, probes: Probes, style: Style): Promise<LinkReach> => (probes.links ??= readLinkReach($, style))

type ChoreKind = 'paths' | 'math' | 'agents'

type ChoreTargets = { checks: PathChecks; latex: LatexSession; talk: TalkState }

const makeChores = () => {
  const asked = new Set<ChoreKind>()
  let sleeping: (() => void) | undefined
  let started = false
  const wake = (): void => {
    const resolve = sleeping
    sleeping = undefined
    resolve?.()
  }
  return {
    ask: (kind: ChoreKind, schedule: (wake: () => void) => void): void => {
      const first = asked.size === 0
      asked.add(kind)
      if (first) schedule(wake)
    },
    run: (consume: (kind: ChoreKind) => void): void => {
      if (started) return
      started = true
      void (async () => {
        for (;;) {
          if (asked.size === 0) await new Promise<void>(resolve => { sleeping = resolve })
          const kinds = [...asked]
          asked.clear()
          for (const kind of kinds) consume(kind)
        }
      })()
    },
  }
}

type Chores = ReturnType<typeof makeChores>

const doChore = ($: EngineInterface, targets: ChoreTargets, kind: ChoreKind): Promise<void> => {
  switch (kind) {
    case 'paths':
      return statBatch($, targets.checks)
    case 'math':
      return typesetBatch($, targets.latex)
    case 'agents':
      return scanAgentCalls($, targets.talk)
  }
}

const askChore = ($: EngineInterface, chores: Chores, kind: ChoreKind): void => chores.ask(kind, wake => $.clock.after(0, wake))

const startChores = ($: EngineInterface, chores: Chores, targets: ChoreTargets): void =>
  chores.run(kind => void doChore($, targets, kind).catch((err: unknown) => $.ui.toast(`prismantis: work a drawing asked for failed: ${reasonOf(err)}`)))

type PathChecks = { asked: Set<string>; batch: string[]; list?: readonly string[]; found: ReadonlySet<string>; warned: boolean }

const MAX_FOUND = 2000

const statPaths = async ($: EngineInterface, paths: string[]): Promise<void> => {
  const kinds = await Promise.all(paths.map(path => $.fs.stat(path).then(stat => stat.kind, () => 'other')))
  const hits = paths.filter((_, i) => kinds[i] !== 'other')
  if (hits.length) await update($, foundPaths, list => [...list, ...hits].slice(-MAX_FOUND))
}

const statBatch = async ($: EngineInterface, checks: PathChecks): Promise<void> => {
  const batch = checks.batch
  checks.batch = []
  if (batch.length === 0) return
  await statPaths($, batch).catch((err: unknown) => {
    if (checks.warned) return
    checks.warned = true
    $.ui.toast(`prismantis could not keep which paths exist, so paths written without ./ stay unlinked: ${reasonOf(err)}`)
  })
}

const askPaths = ($: EngineInterface, chores: Chores, checks: PathChecks, paths: string[]) => {
  const fresh = [...new Set(paths)].filter(path => !checks.asked.has(path))
  for (const path of fresh) {
    checks.asked.add(path)
    checks.batch.push(path)
  }
  if (fresh.length) askChore($, chores, 'paths')
}

const withFoundPaths = async ($: EngineInterface, chores: Chores, checks: PathChecks, style: Style, blocks: Block[]): Promise<Style> => {
  const paths = pathsToProbe(blocks, style)
  if (paths.length === 0) return style
  askPaths($, chores, checks, paths)
  const list = await read($, foundPaths)
  if (list !== checks.list) {
    checks.list = list
    checks.found = new Set(list)
  }
  return { ...style, found: checks.found }
}

const fileCard = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, output: unknown, id: string, style: Style, probes: Probes, drawn: () => Style, columns?: number): Promise<RenderElement | undefined> => {
  const press = (await linkReach($, probes, style)).marks
  if (leftToEngine(output, press)) return undefined
  await locate($, style)
  return renderDiffCard(el, drawn(), output, folder($, el, await read($, unfolded), press), id, columns)
}

const probe = async ($: EngineInterface, style: Style, probes: Probes): Promise<Terminal | null> => {
  probes.terminal ??= applyRtl($, style)
  const terminal = await probes.terminal
  probes.htmlCopy ??= htmlBackend($)
  const before = style.htmlCopy
  style.htmlCopy = await probes.htmlCopy
  if (style.htmlCopy !== before) $.ui.invalidate('ui.render')
  return terminal
}

const copyTable = async ($: EngineInterface, backend: ClipboardBackend, html: string, text: string): Promise<string | null> => {
  const systemRoot = backend === 'windows' ? await $.env.get('SystemRoot') : undefined
  const command = clipboardCommand(backend, html, text, systemRoot)
  if (backend === 'windows' && !systemRoot) return command.failure
  const result = await $.process.run(command.argv, { stdin: command.stdin, timeoutMs: 5000 }).catch(() => null)
  if (!result) return command.failure
  return result.exitCode === 0 ? null : result.stderr.trim() || command.failure
}

function folder($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, open: string[], faces?: boolean): (...args: Parameters<Fold>) => NonNullable<ReturnType<Fold>>
function folder($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, open?: string[], faces?: boolean): Fold
function folder($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, open?: string[], faces = false): Fold {
  return (id, hidden, key, look) => foldButton($, el, open, faces, id, hidden, key, look)
}

const foldButton = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, open: string[] | undefined, faces: boolean, ...[id, hidden, key, look]: Parameters<Fold>): ReturnType<Fold> => {
  if (!open) return null
  const folded = !open.includes(id)
  const label = folded ? look?.label ?? `+${hidden} more lines` : look?.close ?? 'show less'
  const toggle = () => update($, unfolded, ids => (folded ? [...ids, id].slice(-500) : ids.filter(x => x !== id)))
  if (!faces && !look?.whole) return { folded, faced: false, element: <el.Button key={key} variant="secondary" label={label} onPress={toggle} /> }
  const element = look?.face ? <el.Button key={key} plain label={label} onPress={toggle}>{look.face(folded)}</el.Button> : <el.Button key={key} variant="secondary" label={label} onPress={toggle} />
  return { folded, faced: look?.face !== undefined, element, around: (rows, hover) => <el.Button key={`${key}.rows`} plain label={label} hover={hover} onPress={toggle}>{rows}</el.Button> }
}

const changelogPath = async ($: EngineInterface): Promise<string> => {
  const dir = await $.env.get('CLAUDE_CONFIG_DIR')
  if (dir) return `${dir}/cache/changelog.md`
  const home = await $.env.get('HOME')
  if (!home) throw new Error('prismantis: HOME is not set, so the changelog cannot be found')
  return `${home}/.claude/cache/changelog.md`
}

const seenVersion = async ($: EngineInterface): Promise<string | undefined> => {
  const stored = await $.store.get(NOTES_SEEN)
  if (stored === undefined || typeof stored === 'string') return stored
  throw new Error(`prismantis: the stored ${NOTES_SEEN} is ${JSON.stringify(stored)}, not a version`)
}

type Changelog = { releases: Release[] } | { error: string }

const changelogs = new Map<string, Promise<Changelog>>()

const readChangelog = async ($: EngineInterface, fresh: boolean): Promise<Changelog> => {
  const path = await changelogPath($)
  const cached = changelogs.get(path)
  if (cached && !fresh) return cached
  const loaded = $.fs.read(path).then(
    (text: string) => ({ releases: releasesOf(text) }),
    (err: unknown) => ({ error: `Cannot read Claude Code's changelog at ${path}: ${reasonOf(err)}. Claude Code saves it there when it fetches its release notes; set releaseNotes to false in /config for the built-in /${NOTES_SHOWN}.` }),
  )
  changelogs.set(path, loaded)
  return loaded
}

type Asked = { version: string } | { declined: string }

const askRelease = ($: EngineInterface, releases: Release[]): Promise<Asked> =>
  $.ui.ask('Which release of Claude Code? Type any other version under Other.', { header: 'Release', options: releases.slice(0, PICK_CHOICES).map(r => r.version) }).then(
    (version: string) => ({ version }),
    (err: unknown) => ({ declined: reasonOf(err) }),
  )

const releaseNotes = async ($: EngineInterface, args: string): Promise<CommandRunResult> => {
  const log = await readChangelog($, true)
  if ('error' in log) return { text: log.error, isTextDisplayOnly: true }
  const asked: Asked = args.trim() === PICK_ARG ? await askRelease($, log.releases) : { version: args }
  if ('declined' in asked) return { text: `No release picked: ${asked.declined}`, isTextDisplayOnly: true }
  const seen = await seenVersion($)
  const picked = pickReleases(log.releases, asked.version, seen)
  if (!picked.ok) return { text: picked.error, isTextDisplayOnly: true }
  const next = seenAfter(seen, picked.releases)
  if (next !== undefined) await $.store.set(NOTES_SEEN, next)
  return { text: notesText(picked.heading, picked.releases), isTextDisplayOnly: true }
}

const PICKS_KEPT = 50

const askEntry = ($: EngineInterface, versions: Versions) => (entry: Entry) =>
  void $.prompt.submit({ text: entryPrompt(entry, versions) }).catch((err: unknown) => $.ui.toast(`Could not ask about the entry: ${reasonOf(err)}`))

const askSummary = ($: EngineInterface, versions: Versions) => () =>
  void changelogPath($)
    .then(path => $.prompt.submit({ text: summaryPrompt(versions, path) }))
    .catch((err: unknown) => $.ui.toast(`Could not ask what matters for your setup: ${reasonOf(err)}`))

const notesPicker = async ($: EngineInterface, requestId: string, shown: NotesView): Promise<{ view: NotesView; picker?: Picker }> => {
  const log = await readChangelog($, false)
  if ('error' in log) return { view: withNote(shown, log.error) }
  const chosen = (await read($, notesPicked))[requestId]
  const release = log.releases.find(r => r.version === chosen)
  const view = release ? releaseView(release) : shown
  const versions = log.releases.map(r => r.version)
  const missing = view.versions.filter(v => !versions.includes(v))
  if (missing.length > 0) return { view: withNote(view, `${missing.join(' and ')} not in the cached changelog, so no older or newer release to step to`) }
  const pick = (version: string) => void update($, notesPicked, picks => keepLast(picks, requestId, version, PICKS_KEPT))
  return { view, picker: { versions, pick, top: () => void scrollTo($, requestId, "the release notes' top") } }
}

const KEPT_LOOK: FoldLook = { label: 'show', close: 'hide' }

const drawKept = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, kept: string[], id: string) => {
  const toggle = folder($, el, await read($, unfolded))(id, kept.length, 'kept', KEPT_LOOK)
  return (
    <el.Box flexDirection="column">
      <el.Box key="line" flexDirection="row" columnGap={2}>
        <el.Text dimColor>{keptLine(kept.length)}</el.Text>
        {toggle.element}
      </el.Box>
      {toggle.folded ? null : <el.Box key="body" flexDirection="column" paddingLeft={2}>{kept.map((line, i) => <el.Text key={`m${i}`} dimColor>{line}</el.Text>)}</el.Box>}
    </el.Box>
  )
}

const rowToggles = (style: Style): boolean => style.diffToggle === 'row' && style.diffFold !== 'none'

const RESULT_LOOK: FoldLook = { label: 'show result', close: 'hide result', whole: true }

const MORE_LOOK: FoldLook = { label: 'show more' }

const registerTool = async ($: EngineInterface, spec: Parameters<EngineInterface['tool']['register']>[0], expected: string, noun: string): Promise<void> => {
  const failure = await $.tool.register(spec).then(
    ({ tool }) => (tool === expected ? null : `Claude Code named it ${tool}, not ${expected}, so its ${noun} would not draw`),
    reasonOf,
  )
  if (failure !== null) $.ui.toast(`prismantis: the ${spec.name} tool did not register: ${failure}`)
}

const detailsFold = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, open: string[] | undefined): DetailsFold => (id, key, noun, look) =>
  folder($, el, open, look !== undefined)(id, 0, key, { label: look?.label ?? `show ${noun}`, close: look?.close ?? `hide ${noun}`, ...(look ? { face: look.face } : {}) })

const foldedRow = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, id: string, cut: { text: string; hidden: number }, whole: string, draw: (text: string) => Promise<RenderElement>): Promise<RenderElement> => {
  const toggle = folder($, el, await read($, unfolded))(id, cut.hidden, 'promptfold', MORE_LOOK)
  const row = await draw(toggle.folded ? cut.text : whole)
  return <el.Box flexDirection="column">{row}{toggle.element}</el.Box>
}

type ReplyNotes = { id: string; press: boolean; wholeReply: Block[]; runs: Readonly<Record<string, RunMark>>; shell: ShellNotes }

type Rest = { blocks: Block[]; columns: number; reply: string | undefined; open: string[]; notes: ReplyNotes }

const drawRest = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, chores: Chores, latex: LatexSession, probes: Probes, drawn: Style, surface: string, rest: Rest): Promise<RenderElement> => {
  const math = await mathOfBlocks($, chores, latex, surface, rest.blocks)
  const pictures = await picturesOf($, latex.style, probes, surface, rest.blocks)
  return <el.Box key="tail" flexDirection="column" rowGap={1}>{drawMarkdown($, el, { ...drawn, copyPart: 'tail' }, rest.blocks, rest.columns, math, pictures, rest.reply, rest.open, rest.notes)}</el.Box>
}

const replyParts = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, blocks: Block[], id: string, columns: number, open: string[]) => {
  const folding = foldReply(style, blocks, columns)
  if (folding === null) return { body: blocks, rest: null, toggle: null }
  const toggle = folder($, el, open)(`${id}:reply`, folding.hidden, 'replyfold')
  return { ...(toggle.folded ? folding.folded : folding.opened), toggle }
}

const foldsResult = (style: Style, tool: string, failed: boolean): boolean => style.toolResults === 'folded' && resultAside(style, tool) && !failed

const isEdit = (tool: string): boolean => tool === 'Edit' || tool === 'Write'

const foldsError = (style: Style, tool: string): boolean => isEdit(tool) && style.editErrors === 'folded' && style.toolOutput !== 'quiet' && rowToggles(style)

const placeFace = ({ Text }: ReturnType<EngineInterface['ui']['resolve']>, style: Style, { text, mark }: MarkedFace): RenderElement => {
  switch (mark) {
    case 'purple':
      return <Text key="face" color={RUN_PURPLE} bold>{text}</Text>
    case 'chip':
      return <Text key="face" inverse>{text}</Text>
    case 'bold':
      return <Text key="face" bold underline>{text}</Text>
    case 'dot':
      return <Text key="face" bold>{`●${text.slice(1)}`}</Text>
    case 'accent':
      return <Text key="face" color={accentOf(style)} bold>{text}</Text>
  }
}

const cardButtons = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, onCopied?: (key: string) => void) => {
  const { Button } = el
  const copy = (text: string | (() => string), key: string, label = '⧉ copy', html?: () => string) => {
    const copied = async (surface: RenderSurface): Promise<string> => {
      const content = typeof text === 'function' ? text() : text
      const backend = style.htmlCopy
      const failure = html && backend ? await copyTable($, backend, html(), content) : undefined
      if (failure === null) return 'Copied formatted table'
      const result = await $.ui.copy({ text: content, surface })
      if (!result.isCopied) return `Copy failed: ${result.reason}`
      onCopied?.(key)
      return failure ? `Copied as plain text (${failure})` : 'Copied'
    }
    return style.copyButtons && (!html || style.htmlCopy) ? (
      <Button
        key={key}
        variant="primary"
        label={label}
        onPress={async press => $.ui.toast(await copied(press.surface).catch(() => 'Copy failed'))}
      />
    ) : null
  }
  const icon = (text: string | (() => string), key: string, label = 'copy') => {
    const button = copy(text, key, label)
    return button ? glyphButton(el, cardGlyph(style.copyIcon), button, key) : null
  }
  const run: RunButton = (slash, target) => runButton($, el, style.runIcon, style.releaseNotes, slash, target)
  const ask: AskButton = (command, key) => askButton($, el, style.explainIcon, command, key)
  const fill: FillButton = (text, label, key) => fillButton($, el, text, label, key)
  const shell: ShellButton = (action, glyph, label, key) => {
    const press = () => pressShell($, style, action)
    if (typeof glyph === 'string') return glyphButton(el, glyph, <el.Button key={key} variant="primary" label={label} onPress={press} />, key)
    switch (glyph.kind) {
      case 'marked':
        return <el.Button key={key} plain label={label} onPress={press}>{placeFace(el, style, glyph)}</el.Button>
      case 'move':
        return <el.Button key={key} plain label={label} onPress={press}>{moveFace(el, glyph)}</el.Button>
    }
  }
  return { copy, icon, run, ask, fill, shell }
}

type ShellNotes = { runs: Readonly<Record<string, readonly ShellRun[]>> }

const replyShell = (notes: ReplyNotes | undefined): ShellNotes | null => (notes === undefined ? null : notes.shell)

const readShell = async ($: EngineInterface): Promise<ShellNotes> => ({ runs: await read($, shellRuns) })

const handoffCard = (buttons: ReturnType<typeof cardButtons>, fold: DetailsFold, runs: Readonly<Record<string, RunMark>>, scope: string, places: readonly string[], shell: ShellNotes | null, pin: EntryPin | null): HandoffCard => {
  const { copy: labelledCopy, icon: iconCopy, run, ask, fill, shell: button } = buttons
  const tools: ShellTools | null = shell === null ? null : { ...shell, button }
  return { copy: iconCopy, copyAll: labelledCopy, run, ask, fill, fold, marks: runs, scope, places, shell: tools, pin }
}

const CARD_INDENT = 2

const placedCard = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, handoff: Handed, card: HandoffCard, key: string, columns: number): RenderElement => (
  <el.Box key={key} paddingLeft={CARD_INDENT}>{drawHandoff(el, style, handoff, { ...card, span: proseMeasure(style, columns) }, key, columns)}</el.Box>
)

const scrollTo = async ($: EngineInterface, requestId: string, what: string): Promise<void> => {
  const moved = await $.ui.scroll({ to: { requestId }, block: 'start' }).catch((err: unknown) => ({ deny: reasonOf(err) }))
  if (moved.deny !== undefined) $.ui.toast(`Could not jump to ${what}: ${moved.deny}`)
}

const readDraft = ($: EngineInterface, what: string): Promise<string | undefined> =>
  $.prompt.read().then(
    prompt => prompt.text,
    (err: unknown) => {
      $.ui.toast(`Could not read the prompt to put ${what} in it: ${reasonOf(err)}`)
      return undefined
    },
  )

type Filled = { isFilled: true } | { isFilled: false; refusal: string | undefined }

const putInPrompt = ($: EngineInterface, fill: PromptFillArgs): Promise<Filled> =>
  $.prompt.fill(fill).then(
    filled => (filled.isFilled ? { isFilled: true as const } : { isFilled: false as const, refusal: filled.refusal }),
    (err: unknown) => ({ isFilled: false as const, refusal: reasonOf(err) }),
  )

const notPut = ($: EngineInterface, what: string, filled: Filled): void => {
  if (!filled.isFilled) $.ui.toast(`Could not put ${what} in the prompt${refusalText(filled)}`)
}

const fillPrompt = async ($: EngineInterface, text: string) => {
  const what = text.split('\n')[0] ?? ''
  const draft = await readDraft($, what)
  if (draft === undefined) return
  notPut($, what, await putInPrompt($, draft.trim() ? { text: `\n${text}`, mode: 'append' } : { text }))
}

const refusal = (name: string, problems: readonly string[]): string =>
  [...problems.map(problem => `${name}: ${problem}`), `${name}: nothing was shown; call it again with the problems fixed`].join('\n')

const fillButton = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, text: string, label: string, key: string): RenderElement => (
  <el.Button key={key} variant="secondary" label={label} onPress={() => fillPrompt($, text)} />
)

const fillProblem = async ($: EngineInterface, problem: StepProblem) => {
  const draft = await readDraft($, `the lead for step ${problem.step}`)
  if (draft === undefined) return
  const filled = problem.fill(draft)
  const replaced = await replacePrompt($, filled.text, filled.bold)
  $.ui.toast(replaced.isFilled ? `Describe the problem with step ${problem.step} after its lead in the prompt, Enter sends it` : `The prompt did not take the lead for step ${problem.step}${refusalText(replaced)}`)
}

const cycleStatus = async ($: EngineInterface, mark: string, problem: StepProblem) => {
  const statuses = await update($, stepsStatus, now => Object.fromEntries(Object.entries(cycled(now, mark)).slice(-STATUSES_KEPT)))
  if (statuses[mark] === 'failed') await fillProblem($, problem)
}

const stepTools = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, card: HandoffCard): Promise<StepTools> => ({
  ...card,
  statuses: await read($, stepsStatus),
  status: (mark, key, face, problem) => (
    <el.Button key={key} plain label="mark this step done, failed or not done" onPress={() => cycleStatus($, mark, problem)}>
      {face}
    </el.Button>
  ),
  problem: (key, face, problem) => (
    <el.Button key={key} plain label="describe a problem with this step in the prompt" onPress={() => fillProblem($, problem)}>
      {face}
    </el.Button>
  ),
})

const stepsBox = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, set: StepSet, card: StepTools, key: string, columns: number): RenderElement => (
  <el.Box key={key} paddingLeft={CARD_INDENT}>{drawSteps(el, style, set, card, key, proseMeasure(style, columns))}</el.Box>
)

const TRIAL_SPECS: readonly TrialSpec[] = checkedTrials<TrialSpec>([])

const toolArgs = ({ tool: _tool, tool_use_id: _id, consent: _consent, ...args }: { tool: string; tool_use_id?: string; consent?: string }): Record<string, unknown> => args

const drawTrialContent = async (_$: EngineInterface, name: string, _view: TrialView): Promise<RenderElement[]> => {
  throw new Error(`The ${name} trial has no draw function in drawTrialContent`)
}

type RefusedBlock = { block: Extract<Block, { kind: 'code' }>; refusal: Refusal; reply: string; key: string }

const REFUSED_FOLD = 'refusedfold'

const refusedFold = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, look: FoldedRefusal, refused: RefusedBlock, open: string[], columns: number, copy: CopyButton): RenderElement => {
  const fold = folder($, el, open)
  const toggle = fold(`refused:${refused.reply}`, 0, REFUSED_FOLD, { label: 'show', close: 'hide' })
  const inner: Style = { ...style, noteKey: instanceKey(refused.reply), copyPart: 'refused' }
  const full = () => renderBlocks(el, inner, [refused.block], columns, new Map([[0, { warning: handoffRejection(refused.refusal.problems) }]]), copy, fold)
  return drawRefusedFold(el, style, look, refused.refusal, toggle, full, refused.key)
}

type HandoffAt = { i: number; columns: number; open: string[] | undefined; notes: ReplyNotes | undefined; copy: CopyButton }

const handoffDrawn = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, block: Extract<Block, { kind: 'code' }>, card: HandoffCard, at: HandoffAt): DrawnBlock => {
  const handoff = parseHandoff(block.lines)
  const look = style.handoffRefused
  if (handoff.ok || look === 'full' || at.open === undefined || at.notes === undefined) return drawnHandoff(el, style, handoff, card, `b${at.i}`, at.columns)
  return { element: refusedFold($, el, style, look, { block, refusal: handoff, reply: at.notes.id, key: `b${at.i}` }, at.open, at.columns, at.copy) }
}

const reminderToggle = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, open: string[], id: string, key: string): ReminderToggle => {
  const toggle = folder($, el, open)(id, 0, key, { label: 'show the instructions prismantis sent Claude', close: 'fold the instructions', whole: true, face: folded => <el.Text dimColor>{folded ? '▸ show' : '▾ hide'}</el.Text> })
  const around = toggle.around
  if (around === undefined) throw new Error(`The fold ${id} was asked for a whole-row toggle and has none`)
  return { folded: toggle.folded, button: toggle.element, around: row => around(row, { dimColor: false }) }
}

const reminderLine = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, words: ReminderWords, e: { requestId: string; viewport?: { columns?: number | undefined } }): Promise<RenderElement> =>
  drawReminderFold(el, style, words, reminderToggle($, el, await read($, unfolded), `reminder:${e.requestId}`, 'reminder.fold'), { key: 'reminder', columns: columnsOf(e.viewport) })

const FOLDS_KEPT = 200

const notesFoldsOf = async ($: EngineInterface): Promise<Folds> => {
  const kept = await read($, notesFolds)
  return {
    state: (key, initial) => kept[key] ?? initial,
    set: (key, state) => void update($, notesFolds, folds => keepLast(folds, key, state, FOLDS_KEPT)),
  }
}

const trialsOf = ($: EngineInterface): TrialFeature[] => TRIAL_SPECS.map(spec => ({ ...spec, draw: (view: TrialView) => drawTrialContent($, spec.name, view) }))

const closeRun = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, run: BackgroundShellRun): RenderElement => (
  <el.Button key="band.close" plain label="take the run out of the band, back to its card" onPress={() => pressShell($, style, { kind: 'move', id: run.id, to: 'card' })}>
    <el.Text dimColor>{RUN_CLOSE_TEXT}</el.Text>
  </el.Button>
)

const runBand = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, run: BackgroundShellRun): Promise<RenderElement> =>
  drawLiveRun(el, style, run, await $.clock.now(), liveRunLines(style, run), 'band', [...moveButtons(style, cardButtons($, el, style).shell, run, 'band', 'band'), closeRun($, el, style, run)])

const drawTrial = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, shown: TrialShown<TrialFeature>, columns: number): Promise<RenderElement> => {
  const kept = (await read($, trialPicks))[String(shown.run)]
  const typed = kept ? { ok: true as const, picks: kept } : readPicks(shown.feature, shown.words)
  if (!typed.ok) return <el.Text color={style.theme.codeFlag} wrap="wrap">{`✗ ${typed.problem}`}</el.Text>
  const { picks } = typed
  return (
    <el.Box flexDirection="column" rowGap={1}>
      <el.Text key="head" bold wrap="wrap">{trialHead(shown.feature, shown.run, picks)}</el.Text>
      {pickNotes(el, shown.feature, picks)}
      {await shown.feature.draw({ el, style, picks, columns })}
    </el.Box>
  )
}

const TRIAL_PANE = 'prismantis-trial'

const TRIAL_PANE_COLUMNS = 84

const bandOf = async ($: EngineInterface) => {
  const run = bandRun(await read($, trialState))
  return { run, feature: trialsOf($).find(f => f.name === run?.feature) }
}

const openTrialPane = async ($: EngineInterface, feature: TrialFeature, run: TrialRun): Promise<boolean> => {
  const opened = await $.ui.open({ id: TRIAL_PANE, title: `${feature.title} trial ${run.run}`, columns: TRIAL_PANE_COLUMNS }).catch((err: unknown) => ({ isPlaced: false as const, reason: reasonOf(err) }))
  if (!opened.isPlaced) $.ui.toast(`Could not open the trial pane, so the trial stays in the band: ${opened.reason}`)
  return opened.isPlaced
}

const closeTrialPane = ($: EngineInterface) => $.ui.close({ id: TRIAL_PANE })

const seatPane = async ($: EngineInterface) => {
  const { run, feature } = await bandOf($)
  if (!run?.view.inPane || !feature) return
  if (!(await openTrialPane($, feature, run))) await changeTrials($, state => moveInRun(state, run.run))
}

const movePlace = async ($: EngineInterface, feature: TrialFeature, run: TrialRun) => {
  await changeTrials($, state => moveInRun(state, run.run))
  if (run.view.inPane) return closeTrialPane($)
  if (!(await openTrialPane($, feature, run))) await changeTrials($, state => moveInRun(state, run.run))
}

const leavePane = async ($: EngineInterface) => {
  const { run } = await bandOf($)
  if (run?.view.inPane) await closeTrialPane($)
}

const runTrial = async ($: EngineInterface, feature: TrialFeature, words: string[]): Promise<string> => {
  const typed = readTrialArgs(feature, words)
  if (!typed.ok) return `${typed.problem}\n\n${trialList(feature)}`
  await leavePane($)
  const started = await changeTrials($, state => startRun(state, feature, typed.picks, typed.to))
  if (started.band === null) throw new Error(`The ${feature.name} trial run was not started`)
  return trialHead(feature, started.band, typed.picks)
}

const sendResults = async ($: EngineInterface, feature: TrialFeature, run: TrialRun) => {
  const text = checkSummary(feature, run)
  if (run.to === null) return fillPrompt($, text)
  const delivery = await $.session.send({ to: { sessionId: run.to }, text }).catch((err: unknown) => ({ isDelivered: false as const, reason: reasonOf(err) }))
  await changeTrials($, state => deliverInRun(state, run.run, delivery.isDelivered ? { delivered: true } : { delivered: false, reason: delivery.reason }))
}

const reopenTrial = async ($: EngineInterface, trials: readonly TrialFeature[]): Promise<string> => {
  const last = lastRun(await read($, trialState))
  if (!last) return `No trial run to bring back yet.\n\n${noTrial(trials, undefined)}`
  const feature = trials.find(f => f.name === last.feature)
  if (!feature) return `Trial run ${last.run} is a ${last.feature} trial, which is not offered now: its option is off, or the trial was removed.\n\n${noTrial(trials, undefined)}`
  await leavePane($)
  await changeTrials($, state => reopenRun(state, last.run))
  await seatPane($)
  return trialHead(feature, last.run, last.picks)
}

const closeTrial = async ($: EngineInterface): Promise<string> => {
  const run = bandRun(await read($, trialState))
  if (!run) return NOTHING_TO_CLOSE
  await leavePane($)
  await changeTrials($, closeBand)
  return closedNote(run.run)
}

const replacePrompt = ($: EngineInterface, text: string, bold: number): Promise<Filled> =>
  putInPrompt($, { text, mode: 'replace', decorations: bold ? [{ start: 0, end: bold, bold: true }] : [] })

const refusalText = (filled: Filled): string => (filled.isFilled || filled.refusal === undefined ? '' : `: ${filled.refusal}`)

const leadPrompt = async ($: EngineInterface, lead: string) => {
  const draft = await readDraft($, lead.trim())
  if (draft === undefined) return
  const replaced = await replacePrompt($, lead + withoutLead(draft.trimStart()).trimStart(), 0)
  if (!replaced.isFilled) $.ui.toast(`The prompt did not take ${lead.trim()}${refusalText(replaced)}`)
}

const fillNote = async ($: EngineInterface, feature: TrialFeature, target: string | null) => {
  const lead = noteLead(target)
  const typed = await readDraft($, lead.trim())
  if (typed === undefined) return
  const replaced = await replacePrompt($, lead + afterLead(feature, typed), lead.trimEnd().length)
  $.ui.toast(replaced.isFilled ? `Write after ${lead.trim()} in the prompt: Enter keeps it, -<n> instead of a text removes note n, erasing the command cancels` : `The prompt did not take ${lead.trim()}${refusalText(replaced)}`)
}

const refuseNote = async ($: EngineInterface, args: string, reason: string) => {
  const typed = `/prismantis ${args}`
  const replaced = await replacePrompt($, typed, 0)
  const text = replaced.isFilled ? `✗ ${reason}; your text is back in the prompt` : `✗ ${reason}; the prompt did not take your text back${refusalText(replaced)}, so here it is:\n${typed}`
  return { text, isTextDisplayOnly: true as const }
}

const trialNote = async ($: EngineInterface, args: string) => {
  const { run, feature } = await bandOf($)
  if (!run || !feature) return refuseNote($, args, NO_BAND)
  const note = readNote(feature, args.slice(NOTE_WORD.length))
  if (!note.ok) return refuseNote($, args, note.problem)
  const problem = noteProblem(run, note.change)
  if (problem !== undefined) return refuseNote($, args, problem)
  const state = await changeTrials($, latest => noteInRun(latest, run.run, note.change))
  const after = state.runs.find(r => r.run === run.run)!
  return { text: noteReply(feature, note.change, keptNotes(after, note.change.target), run.run), isTextDisplayOnly: true as const }
}

const bandActions = ($: EngineInterface, feature: TrialFeature, run: TrialRun): BandActions => {
  const change = (next: (state: TrialState) => TrialState) => void changeTrials($, next)
  return {
    choose: (variable, n) => change(state => pickInRun(state, feature, run.run, variable, n)),
    mark: (id, mark) => change(state => markInRun(state, run.run, id, mark)),
    cycle: id => change(state => checkInRun(state, run.run, id)),
    edit: target => void fillNote($, feature, target),
    note: () => void fillNote($, feature, null),
    legend: () => change(state => legendInRun(state, run.run)),
    select: variable => change(state => selectInRun(state, feature, run.run, variable)),
    tab: tab => change(state => tabInRun(state, run.run, feature.variables.length ? tab : 'checks')),
    pane: () => void movePlace($, feature, run),
    send: () => sendResults($, feature, run),
  }
}

type Shown = { el: ReturnType<EngineInterface['ui']['resolve']>; style: Style; site: BandSite; columns: number; rows: number }

const trialView = async ($: EngineInterface, shown: Shown, feature: TrialFeature, run: TrialRun): Promise<BandView> => {
  const focus = await read($, bandFocus)
  return { ...shown, feature, run, focus: focus?.site === shown.site ? focus.key : null, act: bandActions($, feature, run) }
}

type BandShown = Shown & { fullscreen: boolean | undefined; working: boolean }

const jumpTo = async ($: EngineInterface, row: ItemRow, fullscreen: boolean | undefined): Promise<void> => {
  if (row.noun === 'question') return leadPrompt($, reminderPrompt(row.label))
  if (fullscreen === false) return $.ui.toast(`Jump to the ${row.noun}: fullscreen only, as the transcript scrolls only in the fullscreen layout`)
  await scrollTo($, row.target, `the ${row.noun}`)
}

const changeMarks = ($: EngineInterface, change: (marks: OpenMarks) => OpenMarks) => void update($, openMarks, change)

const noteCopied = ($: EngineInterface, key: string) => changeMarks($, marks => withCopied(marks, key))

const unpinRows = async ($: EngineInterface, style: Style, rows: readonly ItemRow[]): Promise<void> => {
  const ids = pinIds(rows)
  if (!ids.length) return
  const at = await $.clock.now()
  for (const pin of (await readPins($)).filter(pin => ids.includes(pin.id))) await appendPin($, pinOffOf(pin, at))
  await notePins($, await readPins($))
  await findOpen($, style)
}

const bringBackLast = async ($: EngineInterface, style: Style): Promise<void> => {
  const last = (await read($, openMarks)).undo.at(-1)
  await update($, openMarks, broughtBack)
  if (last === undefined) return
  const again = pinnedAgain(await readPinRows($), last.ids, await $.clock.now())
  if (!again.length) return
  for (const pin of again) await appendPin($, pin)
  await notePins($, await readPins($))
  await findOpen($, style)
}

const pinIds = (rows: readonly ItemRow[]): string[] => rows.flatMap(row => (row.pin === undefined ? [] : [row.pin]))

const closeRows = ($: EngineInterface, style: Style, rows: readonly ItemRow[], change: (marks: OpenMarks) => OpenMarks) => {
  changeMarks($, change)
  void unpinRows($, style, rows).catch((err: unknown) => $.ui.toast(`Could not unpin the closed replies: ${reasonOf(err)}`))
}

const openActs = ($: EngineInterface, style: Style, fullscreen: boolean | undefined): ItemActs => ({
  jump: row => void jumpTo($, row, fullscreen),
  dismiss: row => closeRows($, style, [row], marks => withRowClosed(marks, row.ids, pinIds([row]), row.label)),
  closeAll: rows => closeRows($, style, rows, marks => withClosedAll(marks, rows.flatMap(row => row.ids), pinIds(rows))),
  more: () => changeMarks($, toggledMore),
  bringBack: () => void bringBackLast($, style).catch((err: unknown) => $.ui.toast(`Could not bring back the last removal: ${reasonOf(err)}`)),
})

const bandClock = (style: Style, now: number) => (at: number) => clockText(at, now, style.clock === 'off' ? '24h' : style.clock)

const appendStamps = async ($: EngineInterface, stamps: readonly ItemStamp[]): Promise<void> => {
  for (const stamp of stamps) {
    const kept = await $.session.append({ message: { type: 'system', name: 'prismantis.itemat', content: [], data: stamp } })
    if (kept.deny !== undefined) throw new Error(`prismantis: the time of the open item ${stamp.key} was not kept in the session: ${kept.deny}`)
  }
}

const stampItem = async ($: EngineInterface, key: string | undefined): Promise<void> => {
  if (key === undefined) throw new Error('prismantis: a tool call reached the open-items band without a tool_use_id, so its time cannot be kept')
  await appendStamps($, [{ key, at: await $.clock.now() }])
}

const stampQuestions = async ($: EngineInterface, questions: readonly string[], at: number): Promise<string[]> => {
  await appendStamps($, questions.map(question => ({ key: unansweredKey(question), at })))
  return [questionNote(questions)]
}

const noticedOrigins = new Set<string>()

const noticeOnce = ($: EngineInterface, what: string): void => {
  if (noticedOrigins.has(what)) return
  noticedOrigins.add(what)
  $.ui.toast(undeclaredOriginNotice(what))
}

const isUsersWords = ($: EngineInterface, origin: PromptOrigin): boolean => {
  const read = readOrigin(origin)
  switch (read.kind) {
    case 'typed':
      return true
    case 'not-typed':
      return false
    case 'undeclared':
      noticeOnce($, read.what)
      return false
  }
}

const noteAsked = async ($: EngineInterface, e: PromptSubmitInput): Promise<string[]> => {
  const questions = isUsersWords($, e.origin) && e.command === undefined ? questionsIn(e.text) : []
  if (!questions.length) return []
  await update($, openMarks, marks => withAsked(marks, questions))
  return stampQuestions($, questions, await $.clock.now())
}

const keepReceived = async ($: EngineInterface, questions: readonly string[], at: number): Promise<void> => {
  for (const question of questions) {
    const kept = await $.session.append({ message: { ...receivedRow(question, at), name: 'prismantis.received' satisfies typeof RECEIVED_ROW } })
    if (kept.deny !== undefined) throw new Error(`prismantis: the ?? question "${question}" sent to this session was not kept in it: ${kept.deny}`)
  }
  await stampQuestions($, questions, at)
}

const withContext = (e: PromptSubmitInput, extra: readonly string[]): PromptSubmitInput => (extra.length ? { ...e, context: [...(e.context ?? []), ...extra] } : e)

const readRows = async ($: EngineInterface, name: string, what: string) => {
  const rows = await $.session.messages({ name })
  if (!Array.isArray(rows)) throw new Error(`prismantis: ${what} could not be read from the session: ${rows.deny}`)
  return rows
}

const readStamps = async ($: EngineInterface): Promise<Record<string, number>> => stampsFrom(await readRows($, ITEM_AT_ROW, "the open items' times"))

const readPinRows = ($: EngineInterface) => readRows($, PIN_ROW, 'the pins')

const readPins = async ($: EngineInterface) => pinsFrom(await readPinRows($))

const notePins = async ($: EngineInterface, pins: readonly PinItem[]): Promise<void> => {
  const ids = pinnedSubjects(pins)
  if (JSON.stringify(ids) !== JSON.stringify(await read($, pinnedIds))) await update($, pinnedIds, () => ids)
}

const appendPin = async ($: EngineInterface, data: PinEvent): Promise<void> => {
  const kept = await $.session.append({ message: { type: 'system', name: 'prismantis.pin' satisfies typeof PIN_ROW, content: [], data } })
  if (kept.deny !== undefined) throw new Error(`prismantis: the ${data.on ? 'pin' : 'unpin'} of ${'reply' in data ? `reply ${data.reply}` : `command ${data.command}`} was not kept in the session: ${kept.deny}`)
}

const writePin = async ($: EngineInterface, style: Style, data: PinEvent): Promise<void> => {
  await appendPin($, data)
  await notePins($, await readPins($))
  await findOpen($, style)
}

const pressPin = async ($: EngineInterface, style: Style, reply: string, text: string): Promise<void> => {
  const open = isPinOpen(await readPins($), reply)
  const at = await $.clock.now()
  await writePin($, style, open ? pinOff(reply, at) : pinOf(reply, text, at))
}

const pressCommandPin = async ($: EngineInterface, style: Style, item: CommandItem): Promise<void> => {
  const open = isPinOpen(await readPins($), item.id)
  const at = await $.clock.now()
  await writePin($, style, open ? commandPinOff(item.id, at) : commandPinOf(item, at))
}

const readRuns = async ($: EngineInterface): Promise<Pick<OpenFound, 'ran' | 'failed'>> => {
  const ran = await readRows($, RAN_ROW, 'the commands run from their card')
  const failed = await readRows($, FAILED_ROW, 'the failed runs')
  return { ran: ranFrom(ran), failed: failuresFrom(ran, failed) }
}

const keepRan = async ($: EngineInterface, mark: string): Promise<void> => {
  const found = await read($, openFound)
  const item = ranItem(found.commands, mark)
  if (item === undefined || (found.ran.includes(item.id) && found.failed[item.id] === undefined)) return
  const kept = await $.session.append({ message: { ...ranRow(item.id, await $.clock.now()), name: 'prismantis.ran' satisfies typeof RAN_ROW } })
  if (kept.deny !== undefined) throw new Error(`the run of ${item.command.split('\n')[0]} was not kept in the session, so its band row stays: ${kept.deny}`)
  await update($, openFound, latest => {
    const { [item.id]: _cleared, ...failed } = latest.failed
    return { ...latest, ran: latest.ran.includes(item.id) ? latest.ran : [...latest.ran, item.id], failed }
  })
}

const noteRan = ($: EngineInterface, mark: string): Promise<void> => keepRan($, mark).catch((err: unknown) => $.ui.toast(`Could not close the band row of this command: ${reasonOf(err)}`))

const commandPin = async ($: EngineInterface, style: Style, use: WaitingUse): Promise<EntryPin> => {
  const items = commandItems(use)
  const pinned = await read($, pinnedIds)
  const itemAt = (i: number): CommandItem => {
    const item = items[i]
    if (item === undefined) throw new Error(`prismantis: hand-off card ${use.id} has no command ${i} to pin`)
    return item
  }
  return {
    glyph: PIN_GLYPH,
    ink: pinInk(style),
    pinned: i => pinned.includes(itemAt(i).id),
    press: i => void pressCommandPin($, style, itemAt(i)).catch((err: unknown) => $.ui.toast(`Could not pin or unpin this command: ${reasonOf(err)}`)),
    label: commandPinLabel,
  }
}

const readAsks = async ($: EngineInterface, stamps: Readonly<Record<string, number>>): Promise<Asks> => {
  const rows = await readRows($, RECEIVED_ROW, 'the ?? questions sent to this session')
  return { asked: (await read($, openMarks)).asked, received: receivedFrom(rows), stamps }
}

const findOpen = async ($: EngineInterface, style: Style): Promise<void> => {
  const messages = await $.session.messages()
  const stamps = await readStamps($)
  const found: OpenFound = {
    ...answersFrom(messages, await readAsks($, stamps)),
    tests: style.steps ? openTests(messages, STEPS_TOOL, TRIAL_SPECS.map(t => ({ name: t.name, title: t.title }))) : [],
    commands: style.handoff ? allWaiting(messages, HANDOFF_TOOL).flatMap(commandItems) : [],
    ...(await readRuns($)),
    pins: await readPins($),
    stamps,
  }
  await update($, openFound, () => found)
  await notePins($, found.pins)
}

type EndedTurn = Pick<TurnCompleteInput, 'turnId' | 'answer' | 'reason' | 'agentId'>

const noteHanded = async ($: EngineInterface, turnId: string, uses: readonly TurnStepToolUse[]): Promise<void> => {
  const names = handedCommands(uses)
  if (names.length) await update($, handedOver, kept => withHanded(kept, turnId, names))
}

const withoutOne = (list: readonly string[], item: string): string[] => {
  const at = list.indexOf(item)
  return at < 0 ? [...list] : [...list.slice(0, at), ...list.slice(at + 1)]
}

const markReminded = async ($: EngineInterface, turnId: string): Promise<void> => {
  await update($, reminderTurns, ids => [...ids, turnId])
}

const openTurnMarks = async ($: EngineInterface, style: Style, turn: { turnId: string; text: string; agentId?: string | undefined }): Promise<void> => {
  if (!style.handoff || turn.agentId !== undefined) return
  const stale = Object.keys(await read($, handedOver)).filter(id => id !== turn.turnId)
  if (stale.length) await update($, handedOver, kept => Object.fromEntries(Object.entries(kept).filter(([id]) => id === turn.turnId)))
  if ((await read($, carryingPrompt)) === turn.text) {
    await update($, carryingPrompt, () => null)
    return markReminded($, turn.turnId)
  }
  const sent = (await read($, reminderPrompts)).find(reminder => turn.text.includes(reminder))
  if (sent === undefined) return
  await update($, reminderPrompts, prompts => withoutOne(prompts, sent))
  await markReminded($, turn.turnId)
}

const appendReminderRow = async ($: EngineInterface, words: ReminderWords): Promise<void> => {
  const kept = await $.session.append({ message: { type: 'system', name: 'prismantis.reminder', content: [{ type: 'text', text: words.words }], data: { topic: words.topic } } })
  if (kept.deny !== undefined) throw new Error(`prismantis: the reminder to Claude was not kept in the session: ${kept.deny}`)
}

const carriesReminder = (e: PromptSubmitInput): boolean => e.origin.kind === 'composer' && e.command === undefined && e.turnId === undefined

const submitCarrying = async ($: EngineInterface, e: PromptSubmitInput, submit: (words: readonly string[]) => Promise<PromptSubmitResult>): Promise<PromptSubmitResult> => {
  const waiting = carriesReminder(e) ? await read($, reminderContext) : []
  if (!waiting.length) return submit([])
  await update($, carryingPrompt, () => e.text)
  const submitted = await submit(waiting).finally(() => update($, carryingPrompt, () => null))
  if (submitted.drop === undefined) await update($, reminderContext, list => list.slice(waiting.length))
  return submitted
}

const sendReminder = async ($: EngineInterface, style: Style, reminder: Reminder): Promise<void> => {
  const words = reminderWords(reminder)
  if (style.handoffReminder === 'inline') {
    $.ui.toast(`prismantis: the reminder to ${words.topic} goes inside Claude's reply with handoffReminder inline, and that reply ended without it, so it was not sent`)
    return
  }
  if (style.handoffReminder === 'next') {
    await appendReminderRow($, words)
    await update($, reminderContext, list => [...list, words.words])
    return
  }
  await update($, reminderPrompts, prompts => [...prompts, words.words])
  const failed = async (reason: string) => {
    await update($, reminderPrompts, prompts => withoutOne(prompts, words.words))
    $.ui.toast(`prismantis: could not remind Claude to ${words.topic}: ${reason}`)
  }
  void $.prompt.submit({ text: words.words }).then(
    result => (result.drop === undefined ? undefined : failed(result.drop)),
    (err: unknown) => failed(reasonOf(err)),
  )
}

const replyReminder = async ($: EngineInterface, text: string, handed: readonly string[]): Promise<Reminder | undefined> => {
  const reply = scanReply(text)
  const missed = reply.named.length ? unhanded(reply.named, await $.command.list(), [...handed, ...reply.handed]) : []
  return reminderOf(missed, reply.problems)
}

const stepReminder = async ($: EngineInterface, turnId: string, text: string): Promise<Reminder | undefined> => {
  if ((await read($, reminderTurns)).includes(turnId)) return undefined
  return replyReminder($, text, (await read($, handedOver))[turnId] ?? [])
}

const withCall = (result: TurnStepResult, called: TurnStepToolUse | undefined): TurnStepResult => (called === undefined ? result : { ...result, toolUses: [...result.toolUses, called], stopReason: 'tool_use' })

const chunkIndex = (chunk: TurnStepChunk): number => ('index' in chunk && typeof chunk.index === 'number' ? chunk.index : -1)

const endingStop = (chunk: TurnStepChunk): Extract<TurnStepChunk, { kind: 'stop' }> | undefined => (chunk.kind === 'stop' && chunk.stopReason === 'end_turn' ? chunk : undefined)

async function* remindStep($: EngineInterface, style: Style, e: TurnStepInput, next: (e: TurnStepInput) => HookStream<TurnStepChunk, TurnStepResult>): AsyncGenerator<TurnStepChunk, TurnStepResult> {
  if (!style.handoff || e.agentId !== undefined || style.handoffReminder !== 'inline') return yield* next(e)
  const stream = next(e)
  let text = ''
  let top = -1
  let called: TurnStepToolUse | undefined
  for (;;) {
    const pulled = await stream.next()
    if (pulled.done) return withCall(pulled.value, called)
    const chunk = pulled.value
    top = Math.max(top, chunkIndex(chunk))
    if (chunk.kind === 'text') text += chunk.text
    const stop = endingStop(chunk)
    const reminder = stop === undefined ? undefined : await stepReminder($, e.turnId, text)
    if (stop === undefined || reminder === undefined) {
      yield chunk
      continue
    }
    const input = reminderWords(reminder)
    called = { name: REMIND_TOOL, input }
    await markReminded($, e.turnId)
    yield { kind: 'tool', index: top + 1, id: remindCallId(e.turnId, e.index), name: REMIND_TOOL }
    yield { kind: 'input', index: top + 1, json: JSON.stringify(input) }
    yield { ...stop, stopReason: 'tool_use' }
  }
}

const takeTurnMarks = async ($: EngineInterface, turnId: string): Promise<{ handed: string[]; reminded: boolean }> => {
  const handed = (await read($, handedOver))[turnId]
  const reminded = (await read($, reminderTurns)).includes(turnId)
  if (handed !== undefined) await update($, handedOver, kept => without(kept, turnId))
  if (reminded) await update($, reminderTurns, ids => ids.filter(id => id !== turnId))
  return { handed: handed ?? [], reminded }
}

const checkHandedOver = async ($: EngineInterface, style: Style, turn: EndedTurn): Promise<void> => {
  if (!style.handoff || turn.agentId !== undefined) return
  const { handed, reminded } = await takeTurnMarks($, turn.turnId)
  if (reminded || turn.reason !== 'answer') return
  const reminder = await replyReminder($, turn.answer, handed)
  if (reminder) await sendReminder($, style, reminder)
}

const settleTurn = async ($: EngineInterface, style: Style, markOnly: Map<string, boolean>, turn: { turnId: string; agentId?: string | undefined }): Promise<void> => {
  await settleFlow($, style, markOnly, turn)
  if (turn.agentId === undefined) await findOpen($, style)
}

const questionWaits = async ($: EngineInterface, ignoreCall: string | undefined): Promise<boolean> =>
  answersFrom(await $.session.messages(), await readAsks($, await readStamps($)), ignoreCall).unanswered.length > 0

const openItemsOf = async ($: EngineInterface, style: Style, found: OpenFound, working: boolean): Promise<OpenItem[]> => {
  const marks = await read($, openMarks)
  return [...found.answers, ...(working ? [] : found.unanswered), ...found.tests, ...commandsWithPins(found.commands, found.pins, marks, found.ran, style.handoffRun.failed === 'keep' ? found.failed : {})]
}

const resolveItem = async ($: EngineInterface, style: Style, input: Record<string, unknown>) => {
  const parsed = toolResolve(input)
  if (!parsed.ok) return { deny: refusal('resolve', parsed.problems) }
  const closed = closedIds(await read($, openMarks))
  const open = (await openItemsOf($, style, await read($, openFound), false)).filter((item): item is BandItem => item.kind !== 'pin' && !closed.includes(item.id))
  const found = matchedItems(open, parsed.resolve.item)
  if (!found.length) return { deny: refusal('resolve', [unknownItem(parsed.resolve.item, open)]) }
  await update($, openMarks, marks => withRetired(marks, found.map(item => item.id), parsed.resolve.item))
  return { result: RESOLVE_RESULT }
}

const trialForm = async ($: EngineInterface, shown: Shown, run: TrialRun | undefined, feature: TrialFeature | undefined): Promise<RenderElement | null> => {
  if (!run) return null
  if (!feature) return missingTrial(shown.el, shown.style, run)
  return drawTrialForm(await trialView($, shown, feature, run))
}

type OpenBand = { view: ItemsView; form: RenderElement | null }

const openBand = async ($: EngineInterface, shown: BandShown): Promise<OpenBand> => {
  const { run, feature } = await bandOf($)
  const form = await trialForm($, shown, run, feature)
  const formRows: FormRows = form === null ? 0 : run?.view.inPane ? HEAD_ONLY_ROWS : 'unknown'
  const now = await $.clock.now()
  const focus = await read($, bandFocus)
  const marks = await read($, openMarks)
  const found = await read($, openFound)
  const items = await openItemsOf($, shown.style, found, shown.working)
  const open = { closed: closedIds(marks), undo: marks.undo, more: marks.more }
  const act = openActs($, shown.style, shown.fullscreen)
  return { view: { el: shown.el, style: shown.style, items, times: timesOfItems(items, found.stamps), clock: bandClock(shown.style, now), now, open, formRows, columns: shown.columns, rows: shown.rows, act, focus: focus?.site === 'band' ? focus.key : null }, form }
}

const trialPane = async ($: EngineInterface, shown: Shown): Promise<RenderElement> => {
  const { run, feature } = await bandOf($)
  if (!run || !feature) return <shown.el.Text color={shown.style.theme.diffRemoved} wrap="wrap">{`✗ ${NO_BAND}`}</shown.el.Text>
  if (!run.view.inPane) return <shown.el.Text color={shown.style.theme.diffRemoved} wrap="wrap">{`✗ Trial run ${run.run} sits in the band, not in this pane: p (or ⇱ pane in the band) moves it here.`}</shown.el.Text>
  return drawTrialForm(await trialView($, shown, feature, run))
}

const runBandCommand = async ($: EngineInterface, act: BandActions, run: TrialRun, command: BandCommand): Promise<void> => {
  switch (command.do) {
    case 'pass':
    case 'move':
      return
    case 'refuse':
      return $.ui.toast(command.why)
    case 'choose':
      return act.choose(command.variable, command.n)
    case 'mark':
      return act.mark(command.id, command.mark)
    case 'edit':
      return act.edit(command.target)
    case 'select':
      return act.select(command.variable)
    case 'legend':
      return act.legend()
    case 'note':
      return act.note()
    case 'tab':
      return act.tab(run.view.tab === 'looks' ? 'checks' : 'looks')
    case 'pane':
      return act.pane()
    case 'send':
      return act.send()
  }
}

const moveRing = async ($: EngineInterface, requestId: string, target: string | undefined) => {
  if (target === undefined) return
  const moved = await $.ui.focus({ requestId, key: target }).catch((err: unknown) => ({ deny: reasonOf(err) }))
  if (moved.deny !== undefined) $.ui.toast(`Could not move the ring: ${moved.deny}`)
}

const trialKey = async ($: EngineInterface, site: BandSite, press: BandPress & { plugin?: string | undefined; requestId: string }): Promise<boolean> => {
  if (press.plugin !== 'prismantis') return false
  const { run, feature } = await bandOf($)
  if (!run || !feature) return false
  const focus = await read($, bandFocus)
  const at = focus?.site === site ? focus.key : ''
  const command = bandKey(feature, at, press)
  if (command.do === 'pass') return false
  if (command.do === 'move') void moveRing($, press.requestId, stepRing(feature, run.picks, at, command.by, run.view.tab))
  else void runBandCommand($, bandActions($, feature, run), run, command)
  return true
}

type ToolUse = { tool: string; tool_use_id: string; input: unknown }

const openingsOf = (use: ToolUse, places: Places): Opening[] => {
  if (use.tool === STEPS_TOOL) {
    const found = toolSteps(use.input, places)
    return found.ok ? stepsOpenings(found.set) : []
  }
  if (use.tool !== HANDOFF_TOOL) return []
  const found = toolHandoff(use.input, places)
  return found.ok ? handoffOpenings(found) : []
}

const earlierPlaces = async ($: EngineInterface, id: string | undefined): Promise<Places> => {
  const places = new Map<string, PlaceKind>()
  for (const message of await $.session.messages()) {
    for (const use of message.toolUses) if (use.tool_use_id !== id) for (const opening of openingsOf(use, places)) places.set(opening.name, opening.is)
  }
  return places
}

const readPlaces = async ($: EngineInterface, style: Style): Promise<void> => {
  if (!style.handoff && !style.steps) return
  const names = [...(await earlierPlaces($, undefined)).keys()]
  await update($, placeOrder, () => names)
}

const notePlaces = ($: EngineInterface, openings: readonly Opening[]) => update($, placeOrder, list => [...new Set([...list, ...openings.map(opening => opening.name)])])

const drawMarkdown = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, blocks: ReturnType<typeof parse>, columns: number, math: Map<number, Typeset> = new Map(), pictures: Map<number, Picture> = new Map(), reply?: string, open?: string[], notes?: ReplyNotes): RenderElement[] => {
  const buttons = cardButtons($, el, style)
  const { copy, icon } = buttons
  const drawn = drawDiagrams(el, style, blocks, columns - markerRoom(style))
  if (style.handoff) {
    const card = handoffCard(buttons, detailsFold($, el, open), notes?.runs ?? {}, `${notes?.id ?? ''}:`, [], replyShell(notes), null)
    for (const [i, block] of blocks.entries()) {
      if (block.kind === 'code' && isHandoffLang(block.lang) && !block.isOpen) drawn.set(i, handoffDrawn($, el, style, block, card, { i, columns: columns - markerRoom(style), open, notes, copy }))
    }
  }
  if (style.drafts) {
    const body = (text: string, width: number) => drawMarkdown($, el, { ...style, inside: 'quote', proseWidth: null }, parse(text, { numbers: style.highlightNumbers, paths: style.highlightPaths }), width)
    for (const [i, block] of blocks.entries()) {
      if (block.kind === 'code' && isDraftLang(block.lang) && !block.isOpen) drawn.set(i, { element: drawDraft(el, style, block.lines, icon, `b${i}`, columns - markerRoom(style), body) })
    }
  }
  const Image = 'Image' in el ? el.Image : null
  if (Image) {
    for (const [i, formula] of math) {
      const picked = pickFormula(formula, columns)
      if (picked) drawn.set(i, { element: <Image key={`b${i}`} source={{ png: picked.picture.png }} columns={picked.fit.columns} rows={picked.fit.rows} alt={formula.tex} /> })
    }
    for (const [i, picture] of pictures) {
      const fit = fitImage(picture, columns)
      drawn.set(i, { element: <Image key={`b${i}`} source={{ png: picture.png }} columns={fit.columns} rows={fit.rows} alt={picture.alt} /> })
    }
  }
  const tip = notes?.press ? noteTip(notes.wholeReply, text => void $.ui.toast(text)) : undefined
  const elements = renderBlocks(el, notes ? { ...style, noteKey: instanceKey(notes.id) } : style, blocks, columns, drawMath(el, style, blocks, drawn), copy, folder($, el, open), tip)
  const button = reply === undefined ? null : copy(reply, 'reply', '⧉ copy reply')
  if (!button) return elements
  return [...elements, style.copyButtonStyle === 'inline' ? <el.Box key="reply" alignSelf="flex-end">{button}</el.Box> : replyMarker(el, style, button, notes?.id)]
}

const replyMarker = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, button: RenderElement, id?: string) => {
  if (style.copyButtonStyle === 'icon') return <el.Box key="reply" position="absolute" bottom={0} right={-MARK}>{iconButton(el, style, button, 'reply.icon')}</el.Box>
  const scope = `copy:${id === undefined ? '' : instanceKey(id)}:reply`
  return (
    <el.Box key="reply" position="absolute" bottom={0} right={-MARK} hover={{ scope }}>
      <el.Text dimColor>{style.copyIcon}</el.Text>
      <el.Box position="absolute" top={0} right={0} display="none" hover={{ scope, display: 'flex' }}>{button}</el.Box>
    </el.Box>
  )
}

const THEME_ARGS = [...PRESET_NAMES, 'random']

type Picked = { theme: string; options: PluginOptions; latex: LatexSession }

const setTheme = async ($: EngineInterface, picked: Picked, name: string): Promise<string> => {
  const result = await $.config.set({ key: `${$.plugin.name}.theme`, value: name })
  if (result.deny) return `Could not switch theme: ${result.deny}`
  if (name !== 'random' || picked.options.theme !== 'random') return `Theme set to ${name}.`
  const others = RANDOM_THEMES.filter(t => t !== picked.theme)
  picked.theme = others[Math.floor(Math.random() * others.length)]!
  const style = picked.latex.style
  style.theme = resolveStyle({ ...picked.options, theme: picked.theme }).theme
  picked.latex.color = ratexColor(style.theme.diagramText ?? style.theme.codeText ?? '#808080')
  $.ui.invalidate('ui.render')
  return `Theme set to random: ${picked.theme} for now.\nkeep it: /prismantis theme ${picked.theme}`
}

const saveSetupPick = async ($: EngineInterface, picked: Picked, step: SetupStep, value: string): Promise<string> => {
  const saving = step.key === 'theme' ? setTheme($, picked, value) : $.config.set({ key: `${$.plugin.name}.${step.key}`, value }).then(r => (r.deny ? `Could not save ${step.key}: ${r.deny}` : `${step.title} set to ${value}.`))
  return saving.catch((err: unknown) => `Could not save ${step.key}: ${reasonOf(err)}`)
}

const SETUP_PANE = 'prismantis-setup'

const SETUP_PICK = 'pick:'
const SETUP_LIST_COLUMNS = 30
const SETUP_HEAD_ROWS = 8

const openPane = ($: EngineInterface) => $.ui.open({ id: SETUP_PANE, title: 'prismantis setup', focus: true, closeOnEscape: true, rows: 40, columns: 90 })

const openSetupPane = async ($: EngineInterface): Promise<string | undefined> => {
  await update($, setupAt, () => 0)
  await update($, setupFocus, () => '')
  await update($, setupLand, () => '')
  const opened = await openPane($)
  if (opened.isPlaced) return SETUP_PANE_OPENED
  await $.ui.close({ id: SETUP_PANE })
  return undefined
}

const pickKey = (step: SetupStep, value: string) => `${SETUP_PICK}${step.name}:${value}`

const showSetupStep = async ($: EngineInterface, at: number, step: SetupStep, value: string): Promise<string> => {
  const key = pickKey(step, value)
  await update($, setupFocus, () => value)
  await update($, setupLand, () => key)
  await update($, setupAt, () => at)
  return key
}

const pickInPane = async ($: EngineInterface, picked: Picked, at: number, value: string, currentOf: (step: SetupStep) => string): Promise<void> => {
  const steps = setupSteps(PRESET_NAMES)
  const step = steps[at]!
  const nextStep = steps[at + 1]
  const done = `${step.title} set to ${value}.`
  if (nextStep) {
    const key = await showSetupStep($, at + 1, nextStep, currentOf(nextStep))
    $.ui.toast(done)
    await landSetupFocus($, key)
  } else {
    await $.ui.close({ id: SETUP_PANE })
    $.ui.toast(`${done} Setup done.`)
  }
  const saved = await saveSetupPick($, picked, step, value)
  if (saved === done) return
  $.ui.toast(saved)
  if (!saved.startsWith('Could not')) return
  const key = await showSetupStep($, at, step, value)
  if (!nextStep) await openPane($)
  await landSetupFocus($, key)
}

const landSetupFocus = async ($: EngineInterface, key: string): Promise<void> => {
  const moved = await $.ui.focus({ requestId: SETUP_PANE, key }).catch((err: unknown) => ({ deny: reasonOf(err) }))
  if (moved.deny !== undefined) $.ui.toast(`Setup could not move the ring to ${key.slice(SETUP_PICK.length)}: ${moved.deny}`)
}

const landSetupAgain = async ($: EngineInterface): Promise<void> => {
  const land = await read($, setupLand)
  if (!land) return
  const pane = (await $.ui.panes()).find(open => open.id === SETUP_PANE)
  if (pane === undefined) await update($, setupLand, () => '')
  else if (pane.isFocused) await landSetupFocus($, land)
}

const setup = async ($: EngineInterface, picked: Picked, byPerson: boolean, stepName?: string, pick?: string): Promise<string> => {
  const inTerminal = !stepName && byPerson && (await $.session.surfaces()).includes('terminal')
  const opened = inTerminal ? await openSetupPane($) : undefined
  if (opened) return opened
  const steps = setupSteps(PRESET_NAMES)
  const at = stepName ? steps.findIndex(s => s.name === stepName) : 0
  const step = steps[at]
  if (!step) return `Unknown setup step "${stepName}". Steps: ${steps.map(s => s.name).join(', ')}`
  if (!pick) return setupText(setupParts(PRESET_NAMES, at))
  const choices = step.key === 'theme' ? THEME_ARGS : step.options
  const value = /^\d+$/.test(pick) ? step.options[Number(pick) - 1] : pick
  if (!value || !choices.includes(value)) return `Unknown ${step.name} pick "${pick}". Pick 1-${step.options.length} or one of: ${choices.join(', ')}`
  const saved = await saveSetupPick($, picked, step, value)
  if (saved.startsWith('Could not')) return saved
  return `${saved}\n\n${at + 1 < steps.length ? setupText(setupParts(PRESET_NAMES, at + 1)) : SETUP_DONE}`
}

type OwnContext = { style: Style; picked: Picked; probes: Probes; parse: (text: string) => Block[]; setTerminal: (found: Terminal | null) => void }

const copyText = async ($: EngineInterface, context: OwnContext, what: string | undefined): Promise<string> => {
  const reply = (await $.session.messages()).findLast(m => m.role === 'assistant' && m.text.trim())
  if (!reply) return 'Nothing to copy yet.'
  const code = what === 'code' ? nestedBlocks(context.parse(reply.text)).findLast(b => b.kind === 'code') : undefined
  if (what === 'code' && code?.kind !== 'code') return 'The last reply has no code block.'
  const result = await $.ui.copy({ text: code?.kind === 'code' ? code.lines.join('\n') : reply.text })
  return result.isCopied ? `Copied the last ${code ? 'code block' : 'reply'}.` : `Copy failed: ${result.reason}`
}

const themeText = async ($: EngineInterface, picked: Picked, name: string | undefined): Promise<string> => {
  if (!name) return picked.options.theme === 'random' ? `current: ${picked.theme} (random)\nkeep it: /prismantis theme ${picked.theme}` : `current: ${picked.theme}`
  if (!THEME_ARGS.includes(name)) return `Unknown theme "${name}". Themes: ${PRESET_NAMES.join(', ')}, random`
  return setTheme($, picked, name)
}

const prismantisText = async ($: EngineInterface, context: OwnContext, [first, second, third]: readonly (string | undefined)[], byPerson: boolean): Promise<string> => {
  const [sub, name] = THEME_ARGS.includes(first ?? '') ? ['theme', first] : [first, second]
  if (sub === 'demo') return showcaseText(PRESET_NAMES) + languageShowcase(await localeOf($, name))
  if (sub === 'diffs') return DIFFS_TEXT
  if (sub === 'setup') return setup($, context.picked, byPerson, name, third)
  if (sub === 'copy') return copyText($, context, name)
  if (sub === 'demo-rtl') {
    context.setTerminal(await probe($, context.style, context.probes))
    return rtlShowcaseText()
  }
  if (sub !== 'theme') return helpText(PRESET_NAMES)
  return themeText($, context.picked, name)
}

const tryText = async ($: EngineInterface, what: string | undefined, words: string[]): Promise<string> => {
  const trials = trialsOf($)
  if (what === LAST) return reopenTrial($, trials)
  if (what === CLOSE) return closeTrial($)
  const feature = trials.find(f => f.name === what)
  return feature ? runTrial($, feature, words) : noTrial(trials, lastRun(await read($, trialState)))
}

const answerPrismantis = async ($: EngineInterface, context: OwnContext, args: string, byPerson: boolean): Promise<CommandRunResult> => {
  const words = args.trim().split(/\s+/)
  const [sub, what, ...rest] = words
  if (sub === NOTE_WORD) return trialNote($, args.trim())
  if (sub === 'try') return { text: await tryText($, what, rest) }
  return { text: await prismantisText($, context, words, byPerson) }
}

const typedByPerson = (e: CommandRunInput): boolean => e.origin.kind === 'composer'

const answerOwn = ($: EngineInterface, context: OwnContext, command: OwnCommand, e: CommandRunInput): Promise<CommandRunResult> => {
  switch (command) {
    case 'prismantis':
      return answerPrismantis($, context, e.args, typedByPerson(e))
    case NOTES_RUN_ID:
      return releaseNotes($, e.args)
  }
}

const answerTyped = async ($: EngineInterface, e: CommandRunInput, answer: () => Promise<CommandRunResult>): Promise<CommandRunResult> => {
  const mark = typedByPerson(e) ? filledMark(await read($, pendingFills), e.command, e.args) : undefined
  if (mark === undefined) return answer()
  await update($, pendingFills, ({ [mark]: _ran, ...rest }) => rest)
  await noteRan($, mark)
  const done = await answer().catch(async (err: unknown) => {
    await markRun($, mark, 'failed')
    throw err
  })
  await markRun($, mark, 'ran')
  return done
}

const SETUP_GIT_STATUS = [
  'On branch main',
  'Changes not staged for commit:',
  '  (use "git add <file>..." to update what will be committed)',
  '        modified:   src/app.ts',
  '',
  'no changes added to commit (use "git add" and/or "git commit -a")',
]
const SETUP_BUILD_ERROR = [
  '> app@1.4.0 build',
  '> tsc',
  ...[3, 7, 12, 18, 25, 31, 40, 44, 52, 60].map(line => `src/app.ts(${line},5): error TS2322: Type 'string' is not assignable to type 'number'.`),
  'Found 10 errors in the same file, starting at: src/app.ts:3',
]

const toolOutputSample = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, value: string, id: string, columns: number): RenderElement[] => {
  const status = { tool: 'Bash', input: { command: 'git status' }, isRunning: false, isErrored: false, isInterrupted: false }
  const build = { tool: 'Bash', input: { command: 'npm run build', description: 'Build the app' }, isRunning: false, isErrored: true, isInterrupted: false }
  const statusRow = <el.Box key={`${id}s`}>{renderToolRow(el, style, status, columns)}</el.Box>
  const buildRow = <el.Box key={`${id}r`}>{renderToolRow(el, style, build, columns)}</el.Box>
  if (value === 'quiet') return [statusRow, buildRow, renderFailure(el, style, SETUP_BUILD_ERROR.join('\n'), `${id}e`) ?? <el.Box key={`${id}e`} />]
  const folded = (lines: readonly string[], keep: number, color?: string) => [
    ...lines.slice(0, keep).map((line, i) => <el.Text key={`l${i}`} color={color}>{`${i === 0 ? '  ⎿  ' : '     '}${line}`}</el.Text>),
    <el.Text key="more" dimColor>{`     … +${lines.length - keep} lines (ctrl+o to expand)`}</el.Text>,
  ]
  return [
    statusRow,
    <el.Box key={`${id}so`} flexDirection="column">
      {folded(SETUP_GIT_STATUS, 3)}
      <el.Text key="allowed" dimColor>{'  ⎿  Allowed by auto mode classifier'}</el.Text>
    </el.Box>,
    buildRow,
    <el.Box key={`${id}e`} flexDirection="column">{folded(['Error: Exit code 2', ...SETUP_BUILD_ERROR], 10, style.theme.codeFlag)}</el.Box>,
  ]
}

const SETUP_TABLE = '| Item | Qty |\n|:-----|----:|\n| Apples | 3 |\n| Pears | 5 |'
const SETUP_SENT = new Date(2026, 0, 15, 14, 32).getTime()

const copySample = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, value: string, id: string, columns: number): RenderElement[] => {
  const label: CopyButton = (_text, key, name = '⧉ copy', html) => (html && !style.htmlCopy ? null : <el.Text key={key} bold>{`[ ${name} ]`}</el.Text>)
  const table = renderBlocks(el, style, parse(SETUP_TABLE, { numbers: style.highlightNumbers, paths: style.highlightPaths }), columns, new Map(), label)
  return [
    <el.Box key={`${id}t`} flexDirection="column">{table}</el.Box>,
    ...(value === 'hover' ? [<el.Text key={`${id}h`} dimColor>{'Its buttons show only while the pointer is on its ⧉.'}</el.Text>] : []),
  ]
}

const clockSample = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, value: string, id: string, columns: number): RenderElement[] => {
  const time = value === '24h' || value === '12h' ? clockText(SETUP_SENT, SETUP_SENT, value) : undefined
  const prompt = style.promptStyle === 'off' ? <el.Text dimColor>{`> ${time === undefined ? '' : `[${time}] `}fix the failing test`}</el.Text> : renderUserPrompt(el, style, 'fix the failing test', columns, time)
  return [<el.Box key={`${id}p`}>{prompt}</el.Box>, <el.Box key={`${id}d`}>{renderTurnDuration(el, style, 'Baked', 115000, time)}</el.Box>]
}

const SETUP_EDIT = {
  filePath: 'src/config.ts',
  structuredPatch: [{ oldStart: 12, newStart: 12, lines: [' export const config = {', '-  retries: 3,', '-  timeout: 5000,', '+  retries: 5,', '+  timeout: 10_000,', '   verbose: false,', ' }'] }],
}

const diffSample = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, id: string, columns: number): RenderElement[] => [
  <el.Box key={`${id}r`}>{renderToolRow(el, style, { tool: 'Edit', input: { file_path: 'src/config.ts' }, isRunning: false, isErrored: false, isInterrupted: false }, columns)}</el.Box>,
  <el.Box key={`${id}d`} flexDirection="column">{renderDiffCard(el, style, SETUP_EDIT, () => null, id, columns)}</el.Box>,
]

const SETUP_AGENT: TalkHint = { kind: 'agent', type: 'code-reviewer', badgeColor: agentColor('green') }

const SETUP_SESSION: TalkHint = { kind: 'session', name: 'api-server' }

const talkSample = (el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, hints: readonly TalkHint[], id: string, columns: number): RenderElement[] => {
  const chat: Style = { ...style, toolStyle: 'chat' }
  return hints.flatMap((hint, i) => {
    const sent = { tool: 'SendMessage', input: { to: hint.kind === 'session' ? hint.name : 'reviewer', summary: 'Review the parser', message: 'Review the parser.' }, output: { success: true }, isRunning: false, isErrored: false, isInterrupted: false, hint: { kind: 'send' as const, send: hint } }
    const reply = { text: 'The parser looks right.', origin: { kind: 'peer' as const }, from: { name: 'reviewer' }, isExpanded: false }
    return [
      <el.Box key={`${id}t${i}`}>{renderToolRow(el, chat, sent, columns)}</el.Box>,
      <el.Box key={`${id}f${i}`}>{messageAside(el, chat, reply, columns, hint, new Map())}</el.Box>,
    ]
  })
}

type SetupView = { el: ReturnType<EngineInterface['ui']['resolve']>; base: Style; options: PluginOptions; at: number; step: SetupStep; current: string; columns: number; rows: number; cards: CardState; pick: (value: string) => void }

const setupKeyboardPane = ($: EngineInterface, v: SetupView, focused: string, randomTheme: string): RenderElement => {
  const { el, step } = v
  const choices = step.key === 'theme' ? THEME_ARGS : step.options
  const shown = choices.includes(focused) ? focused : v.current
  const sampled = shown === 'random' ? randomTheme : shown
  const parts = setupParts(PRESET_NAMES, v.at)
  const options = parts.options.filter(o => o.value === sampled).map(o => (step.key === 'theme' ? { ...o, text: `${o.text.split('\n\n')[0]}\n\n${THEME_PREVIEW}` } : o))
  const drawn = drawSetup($, el, v.base, v.options, { at: v.at, before: '', parts: { ...parts, options, tail: '' } }, Math.max(40, v.columns - SETUP_LIST_COLUMNS), v.cards)
  const buttons = choices.map(value => <el.Button key={pickKey(step, value)} label={value === v.current ? `${value} (now)` : value} variant={value === shown ? 'primary' : 'secondary'} autoFocus={value === v.current ? true : undefined} onPress={() => v.pick(value)} />)
  const fits = choices.length + SETUP_HEAD_ROWS <= v.rows
  return (
    <el.Box flexDirection="column" rowGap={1} {...(fits ? { height: v.rows, overflow: 'hidden' as const } : {})}>
      <el.Box flexDirection="column" flexShrink={0}>{drawn[0]}</el.Box>
      <el.Box flexShrink={0}><el.Text dimColor>{SETUP_PANE_KEYS}</el.Text></el.Box>
      <el.Box flexDirection="row" columnGap={4} flexShrink={1} overflow="hidden">
        <el.Box flexDirection="column" flexShrink={0}>{buttons}</el.Box>
        <el.Box flexDirection="column" flexGrow={1} overflow="hidden">
          <el.Box flexDirection="column" flexShrink={0}>{drawn.slice(1, -1)}</el.Box>
        </el.Box>
      </el.Box>
    </el.Box>
  )
}

type CardState = { open: string[]; runs: Readonly<Record<string, RunMark>> }

const SAMPLE_FAILED_STEP = 2

const stepsSample = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, cards: CardState, value: string, id: string, columns: number, failed: boolean): RenderElement[] => {
  const drawn: Style = { ...style, copyButtons: true }
  const card = handoffCard(cardButtons($, el, drawn), detailsFold($, el, cards.open), cards.runs, `setup:${value}:`, [], null, null)
  const statuses: Record<string, Verdict> = failed ? { [statusKey(card.scope, id, SAMPLE_FAILED_STEP)]: 'failed' } : {}
  return [stepsBox(el, drawn, STEPS_SAMPLE, { ...card, statuses, status: (_mark, key, face) => <el.Box key={key}>{face}</el.Box>, problem: (key, face) => <el.Box key={key}>{face}</el.Box> }, id, columns)]
}

const handoffSample = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, options: PluginOptions, cards: CardState, value: string, id: string, columns: number): RenderElement[] => {
  let layout: HandoffCardLayout = { layout: 'column' }
  if (value === 'stacked') {
    try {
      layout = { layout: 'stacked', indent: stackedIndent(options) }
    } catch (err) {
      return [<el.Text key={id} color={style.theme.codeFlag} wrap="wrap">{`✗ ${reasonOf(err)}`}</el.Text>]
    }
  }
  const drawnStyle: Style = { ...style, copyButtons: true, handoffCard: layout }
  const card = handoffCard(cardButtons($, el, drawnStyle), detailsFold($, el, cards.open), cards.runs, `setup:${value}:`, [], null, null)
  return [<el.Box key={id}>{drawHandoff(el, drawnStyle, HANDOFF_SAMPLE, card, `setup-${value}`, columns)}</el.Box>]
}

const refusedSample = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, cards: CardState, value: string, id: string, columns: number): RenderElement[] => {
  const blocks = parse(REFUSED_SAMPLE, { numbers: style.highlightNumbers, paths: style.highlightPaths })
  const notes: ReplyNotes = { id: `setup:${value}`, press: false, wholeReply: blocks, runs: cards.runs, shell: { runs: {} } }
  return [<el.Box key={id} flexDirection="column" rowGap={1}>{drawMarkdown($, el, { ...style, handoff: true }, blocks, columns, undefined, undefined, undefined, cards.open, notes)}</el.Box>]
}

const sampleReminder = (): ReminderWords => {
  const reminder = reminderOf([], scanReply(REFUSED_SAMPLE).problems)
  if (reminder === undefined) throw new Error('The setup sample of a refused hand-off block draws no reminder')
  return reminderWords(reminder)
}

const reminderSample = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, cards: CardState, id: string, columns: number): RenderElement[] => {
  const words = sampleReminder()
  if (style.handoffReminder === 'prompt') return [<el.Box key={id}>{drawPromptStandIn(el, words.words)}</el.Box>]
  const look = `${style.handoffReminder}-${style.handoffReminderFold}`
  const fold = drawReminderFold(el, style, words, reminderToggle($, el, cards.open, `setup:reminder:${look}`, `setup-reminder-${look}`), { key: 'fold', columns })
  return [<el.Box key={id} flexDirection="column">{fold}{style.handoffReminder === 'next' ? <el.Text key="next" dimColor>{NEXT_NOTE}</el.Text> : null}</el.Box>]
}

const drawSetup = ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, base: Style, options: PluginOptions, found: NonNullable<ReturnType<typeof findSetup>>, columns: number, cards: CardState): RenderElement[] => {
  const key = setupSteps(PRESET_NAMES)[found.at]!.key
  const md = (style: Style, text: string, id: string) => <el.Box key={id} flexDirection="column" rowGap={1}>{drawMarkdown($, el, style, parse(text, { numbers: style.highlightNumbers, paths: style.highlightPaths }), columns)}</el.Box>
  const samples: Partial<Record<SetupStep['key'], (style: Style, value: string, id: string) => RenderElement[]>> = {
    promptStyle: (style, value, id) => [value === 'off' ? <el.Text key={id} dimColor>{'> fix the failing test'}</el.Text> : <el.Box key={id}>{renderUserPrompt(el, style, 'fix the failing test', columns)}</el.Box>],
    toolStyle: (style, _, id) => [md({ ...style, narration: style.toolStyle === 'tree-bold' }, 'Reading the config.', `${id}s`), <el.Box key={id}>{renderToolRow(el, style, { tool: 'Read', input: { file_path: 'src/config.ts' }, isRunning: false, isErrored: false, isInterrupted: false }, columns)}</el.Box>],
    toolOutput: (style, value, id) => toolOutputSample(el, style, value, id, columns),
    diffStyle: (style, _, id) => diffSample(el, style, id, columns),
    copyButtonStyle: (style, value, id) => copySample(el, style, value, id, columns),
    clock: (style, value, id) => clockSample(el, style, value, id, columns),
    agentTint: (style, _, id) => talkSample(el, style, [SETUP_AGENT], id, columns),
    sessionTint: (style, _, id) => talkSample(el, style, [SETUP_SESSION], id, columns),
    talkMessageColor: (style, _, id) => talkSample(el, style, [SETUP_AGENT, SETUP_SESSION], id, columns),
    handoffLayout: (style, value, id) => handoffSample($, el, style, options, cards, value, id, columns),
    handoffRefused: (style, value, id) => refusedSample($, el, style, cards, value, id, columns),
    handoffReminder: (style, _, id) => reminderSample($, el, style, cards, id, columns),
    handoffReminderFold: (style, _, id) => reminderSample($, el, { ...style, handoffReminder: 'inline' }, cards, id, columns),
    stepsTitle: (style, value, id) => stepsSample($, el, style, cards, value, id, columns, false),
    stepsProblem: (style, value, id) => stepsSample($, el, style, cards, value, id, columns, true),
    stepsMarkerWidth: (style, value, id) => stepsSample($, el, style, cards, value, id, columns, true),
    placeStyle: (style, value, id) => stepsSample($, el, style, cards, value, id, columns, false),
  }
  const sample = (style: Style, value: string, id: string): RenderElement[] => samples[key]?.(style, value, id) ?? []
  const picks = found.parts.options.map(({ value, text }, i) => {
    const style = key === 'theme' ? { ...base, theme: resolveStyle({ ...options, theme: value }).theme } : { ...base, [key]: value }
    return <el.Box key={`o${i}`} flexDirection="column">{md(style, text, 'm')}{sample(style, value, 'x')}</el.Box>
  })
  return [...(found.before ? [md(base, found.before, 'before')] : []), md(base, found.parts.head, 'head'), ...picks, md(base, found.parts.tail, 'tail')]
}

const hintsFor = (style: Style, latex: LatexSession, nth: number): string[] => [
  ...(style.diagramHints ? [HINT, FIGURE_HINT, ...(latex.ready && !latex.stopped ? [LATEX_HINT] : [])] : []),
  ...(style.issueHint && nth % 10 === 0 ? [ISSUE_HINT] : []),
]

const localeOf = async ($: EngineInterface, asked?: string): Promise<string> => asked ?? (await $.env.get('LC_ALL').catch(() => undefined)) ?? (await $.env.get('LANG').catch(() => undefined)) ?? ''

type RenderLog = { lines: string[]; seen: Set<string>; flushing: boolean; failed: boolean }

const flushRenderLog = async ($: EngineInterface, log: RenderLog): Promise<void> => {
  log.flushing = false
  if (log.failed) return
  let path = '~/.claude/debug/prismantis-render-<session id>.log'
  try {
    const home = await $.env.get('HOME')
    if (!home) throw new Error('HOME is not set')
    path = `${home}/.claude/debug/prismantis-render-${await $.session.id()}.log`
    await $.fs.write(path, `${log.lines.join('\n')}\n`)
  } catch (err: unknown) {
    log.failed = true
    $.ui.toast(`prismantis renderLog could not write ${path}, so it stops: ${reasonOf(err)}`)
  }
}

const logRender = async ($: EngineInterface, log: RenderLog, line: string): Promise<void> => {
  if (log.failed || log.seen.has(line)) return
  rememberCall(log.seen, line, 20000)
  log.lines.push(`${new Date(await $.clock.now()).toISOString()} ${line}`)
  if (log.lines.length > 3000) log.lines.splice(0, log.lines.length - 3000)
  if (log.flushing) return
  log.flushing = true
  $.clock.after(500, () => void flushRenderLog($, log))
}

const readAgentFolder = async ($: EngineInterface, dir: string, prefix: string, into: Map<string, string>): Promise<void> => {
  if (!(await $.fs.exists(dir))) return
  for (const entry of await $.fs.list(dir)) {
    if (!(entry.kind === 'file' || entry.isLink) || !entry.name.endsWith('.md')) continue
    const found = agentDefinition(await $.fs.read(`${dir}/${entry.name}`), entry.name)
    if (found.color) into.set(`${prefix}${found.name}`, found.color)
  }
}

const installedPlugins = async ($: EngineInterface, home: string): Promise<[string, string][]> => {
  const path = `${home}/.claude/plugins/installed_plugins.json`
  if (!(await $.fs.exists(path))) return []
  const plugins = record(record(JSON.parse(await $.fs.read(path))).plugins)
  return Object.entries(plugins).flatMap(([key, installs]) => {
    const where = Array.isArray(installs) ? record(installs[0]).installPath : undefined
    return typeof where === 'string' ? [[key.split('@')[0]!, where] as [string, string]] : []
  })
}

const loadAgentColors = async ($: EngineInterface, project: string): Promise<AgentColors> => {
  const home = await $.env.get('HOME')
  if (!home) throw new Error('HOME is not set')
  const colors = new Map<string, string>()
  for (const [plugin, root] of await installedPlugins($, home)) await readAgentFolder($, `${root}/agents`, `${plugin}:`, colors)
  await readAgentFolder($, `${home}/.claude/agents`, '', colors)
  await readAgentFolder($, `${project}/.claude/agents`, '', colors)
  return colors
}

type AgentColorCache = { project?: string; loading?: Promise<AgentColors> }

const colorsOf = async ($: EngineInterface, cache: AgentColorCache): Promise<AgentColors> => {
  const project = await $.session.root()
  if (cache.loading === undefined || cache.project !== project) {
    cache.project = project
    cache.loading = loadAgentColors($, project).catch((err: unknown) => {
      $.ui.toast(`prismantis could not read the agent colors, so subagent types draw uncolored: ${reasonOf(err)}`)
      return new Map()
    })
  }
  return cache.loading
}

type LaunchCall = Pick<ToolRow, 'tool' | 'input' | 'output' | 'isRunning' | 'isErrored' | 'isInterrupted'> & { tool_use_id: string }

const continuesRun = async ($: EngineInterface, runs: Map<string, boolean>, id: string): Promise<boolean> => {
  if (!runs.has(id)) {
    const found = continuesLaunch(await $.session.messages(), id)
    if (found === undefined) return false
    rememberBounded(runs, id, found)
  }
  return runs.get(id) === true
}

type TalkState = { hints: Map<string, TalkHint>; sends: Map<string, TalkKind>; agents: Map<string, string>; scan: 'idle' | 'reading' | 'done'; warned: boolean }

type Settled<T> = { settled: false } | { settled: true; value: T }

const agentKeys = (type: string, ...keys: unknown[]): string[] => [type, ...keys].filter((key): key is string => typeof key === 'string' && key !== '')

const noteAgent = (talk: TalkState, type: string, ...keys: unknown[]): void => {
  for (const key of agentKeys(type, ...keys)) rememberBounded(talk.agents, key, type)
}

const typeAt = (keys: unknown[], typeOf: (key: string) => string | undefined): string | undefined => {
  for (const key of keys) {
    const type = typeof key === 'string' ? typeOf(key) : undefined
    if (type !== undefined) return type
  }
  return undefined
}

const agentCallsIn = (messages: readonly SessionMessage[]): Record<string, string> => {
  const found: Record<string, string> = {}
  for (const message of messages) {
    for (const call of message.toolUses) {
      const type = delegatedType(call)
      if (type !== undefined) for (const key of agentKeys(type, call.agentId)) found[key] = type
    }
  }
  return found
}

const scanAgentCalls = async ($: EngineInterface, talk: TalkState): Promise<void> => {
  const failure = await $.session.messages()
    .then(messages => update($, agentCalls, known => ({ ...known, ...agentCallsIn(messages) })))
    .then(() => null, reasonOf)
  if (failure === null) {
    talk.scan = 'done'
    return
  }
  talk.scan = 'idle'
  if (talk.warned) return
  talk.warned = true
  $.ui.toast(`prismantis could not read the transcript, so messages to and from subagents it does not know draw as Claude Code draws them until a read works: ${failure}`)
}

const askScan = ($: EngineInterface, chores: Chores, talk: TalkState): void => {
  if (talk.scan !== 'idle') return
  talk.scan = 'reading'
  askChore($, chores, 'agents')
}

const agentTypeOf = async ($: EngineInterface, chores: Chores, talk: TalkState, ...keys: unknown[]): Promise<Settled<string | undefined>> => {
  for (const agent of await $.agent.list()) noteAgent(talk, agent.type, agent.id, agent.name)
  const scanned = await read($, agentCalls)
  const type = typeAt(keys, key => talk.agents.get(key)) ?? typeAt(keys, key => (Object.hasOwn(scanned, key) ? scanned[key] : undefined))
  if (type !== undefined || talk.scan === 'done') return { settled: true, value: type }
  askScan($, chores, talk)
  return { settled: false }
}

const launchOf = async ($: EngineInterface, cache: AgentColorCache, runs: Map<string, boolean>, talk: TalkState, style: Style, call: LaunchCall): Promise<RowHint | undefined> => {
  const type = delegatedType(call)
  if (type !== undefined) noteAgent(talk, type, record(call.output).agentId)
  if (style.toolStyle !== 'chat' || !launchedInBackground(call)) return undefined
  const badgeColor = type === undefined ? undefined : (await colorsOf($, cache)).get(type)
  return { kind: 'launch', launch: { continues: await continuesRun($, runs, call.tool_use_id), ...(badgeColor ? { badgeColor } : {}) } }
}

const hintOf = async ($: EngineInterface, cache: AgentColorCache, runs: Map<string, boolean>, talk: TalkState, style: Style, call: LaunchCall, send: TalkHint | undefined): Promise<{ hint?: RowHint }> => {
  const launch = await launchOf($, cache, runs, talk, style, call)
  if (launch) return { hint: launch }
  return send ? { hint: { kind: 'send', send } } : {}
}

const talkHintOf = async ($: EngineInterface, cache: AgentColorCache, type: string | undefined, name: string): Promise<TalkHint> => {
  if (type === undefined) return { kind: 'session', name }
  const badgeColor = (await colorsOf($, cache)).get(type)
  return { kind: 'agent', type, ...(badgeColor ? { badgeColor } : {}) }
}

const peerOf = async ($: EngineInterface, cache: AgentColorCache, chores: Chores, talk: TalkState, style: Style, message: AsideMessage, key: string): Promise<TalkHint | undefined> => {
  const sender = peerSender(style, message)
  if (sender === undefined) return undefined
  const kept = talk.hints.get(`msg:${key}`)
  if (kept) return kept
  const lookup = await agentTypeOf($, chores, talk, sender)
  if (!lookup.settled) return undefined
  const hint = await talkHintOf($, cache, lookup.value, sender)
  rememberBounded(talk.hints, `msg:${key}`, hint)
  return hint
}

const sendOf = async ($: EngineInterface, cache: AgentColorCache, chores: Chores, talk: TalkState, style: Style, call: LaunchCall): Promise<Settled<TalkHint | undefined>> => {
  const to = record(call.input).to
  if (style.toolStyle !== 'chat' || call.tool !== 'SendMessage' || typeof to !== 'string' || to === '') return { settled: true, value: undefined }
  const kept = talk.hints.get(`card:${call.tool_use_id}`)
  if (kept) return { settled: true, value: kept }
  const resumed = record(call.output).resumedAgentId
  const lookup = await agentTypeOf($, chores, talk, to, resumed)
  if (!lookup.settled) return lookup
  const send = lookup.value === undefined && typeof resumed === 'string' ? unknownAgent : await talkHintOf($, cache, lookup.value, to)
  rememberBounded(talk.sends, call.tool_use_id, send.kind)
  if (call.output !== undefined) rememberBounded(talk.hints, `card:${call.tool_use_id}`, send)
  return { settled: true, value: send }
}

const talkToggle = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, id: string): Promise<RowToggle | undefined> => {
  const toggle = folder($, el, await read($, unfolded))(id, 0, 'msgfold', MESSAGE_LOOK)
  return toggle.around === undefined ? undefined : { around: toggle.around, lit: rowLit(id), open: !toggle.folded }
}

const rowLit = (id: string): RowToggle['lit'] => ({ scope: `row:${instanceKey(id)}`, dimColor: false })

const sendToggle = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, send: TalkHint | undefined, input: unknown, id: string): Promise<RowToggle | undefined> =>
  send !== undefined && sentMessage(input) !== undefined ? talkToggle($, el, `card:${id}`) : undefined

const callToggle = async ($: EngineInterface, el: ReturnType<EngineInterface['ui']['resolve']>, style: Style, call: ToolRow & { tool_use_id: string; isExpanded?: boolean }) => {
  const foldable = isEdit(call.tool) && (!call.isErrored || foldsError(style, call.tool))
  const folds = foldsResult(style, call.tool, callEnding(call) === 'failed') && !call.isExpanded && !call.isRunning && !readOnlyCalls.has(call.tool_use_id)
  const look = folds ? RESULT_LOOK : foldLook(style, call.isErrored ? ' error' : ' diff')
  return (foldable && rowToggles(style)) || folds ? folder($, el, await read($, unfolded))(`card:${call.tool_use_id}`, 0, 'rowfold', look) : null
}

type TalkAside = { tools: ReadonlyMap<string, string>; el: ReturnType<EngineInterface['ui']['resolve']>; style: Style; message: AsideMessage; columns: number | undefined; key: string }

const talkAside = async ($: EngineInterface, cache: AgentColorCache, chores: Chores, talk: TalkState, at: TalkAside): Promise<RenderElement | undefined> => {
  const peer = await peerOf($, cache, chores, talk, at.style, at.message, at.key)
  const toggle = peer === undefined ? undefined : await talkToggle($, at.el, `msg:${at.key}`)
  return messageAside(at.el, at.style, at.message, at.columns, peer, at.tools, toggle)
}

export const register: Register = (on, options) => {
  on('engine.create', async (_$, e, next) => ({ ...(await next(e)), prismantis: { markdown: async () => undefined } }))
  if (options.enabled === false) return
  const firstTheme = pickTheme(options.theme)
  const style = resolveStyle({ ...options, theme: firstTheme })
  if (style.renderLog) {
    const log: RenderLog = { lines: [], seen: new Set(), flushing: false, failed: false }
    on('ui.render', async ($, e, next) => {
      await logRender($, log, renderLine(e.component, e.surface, e.requestId, e.props))
      return next(e)
    })
  }
  const parsed = new Map<string, ReturnType<typeof parse>>()
  const parseCached = (text: string, cache = parsed, limit?: number) => remember(cache, text, () => {
    const blocks = parse(text, { numbers: style.highlightNumbers, paths: style.highlightPaths })
    return style.handoff ? handoffLast(blocks) : blocks
  }, limit)
  const shared = new Map<string, ReturnType<typeof parse>>()
  let terminal: Terminal | null = null
  const fit = (viewport?: { isFullscreen?: boolean }): Style => (terminal === 'apple-terminal' && viewport?.isFullscreen ? { ...style, shape: 'inverse' } : style)
  const chores = makeChores()
  const agentColors: AgentColorCache = {}
  const launchRuns = new Map<string, boolean>()
  const talk: TalkState = { hints: new Map(), sends: new Map(), agents: new Map(), scan: 'idle', warned: false }
  let prompts = 0
  const latex: LatexSession = { style, color: ratexColor(style.theme.diagramText ?? style.theme.codeText ?? '#808080'), pending: new Set(), wanted: new Set(), batch: [], queue: Promise.resolve() }
  const picked: Picked = { theme: firstTheme, options, latex }
  const probes: Probes = {}
  const context: OwnContext = { style, picked, probes, parse: text => parseCached(text), setTerminal: found => { terminal = found } }
  const pathChecks: PathChecks = { asked: new Set(), batch: [], found: new Set(), warned: false }
  const forSurface = (base: Style, surface: RenderSurface, links: LinkReach): Style => {
    const drawn = surface === 'terminal' ? (links.http || links.editor ? { ...base, httpLinks: links.http, editorLinks: links.editor, fileLinks: links.files, pathLinks: links.paths } : base) : { ...base, htmlCopy: null, nativeCode: true, gridFace: surface === 'desktop' }
    return surface === 'mobile' && drawn.copyButtonStyle !== 'inline' ? { ...drawn, copyButtonStyle: 'inline' } : drawn
  }
  const fullWidth = (text: string) => (style.reorder && hasRtl(text) ? { width: '100%' as const } : {})

  const quiet = style.toolOutput === 'quiet'
  const shellCommands = new Map<string, string>()
  const noteCommand = (id: string | undefined, tool: string, input: unknown) => {
    const command = tool === 'Bash' && input !== null && typeof input === 'object' ? (input as { command?: unknown }).command : undefined
    if (typeof command === 'string') rememberBounded(shellCommands, id, command)
  }
  const callTools = new Map<string, string>()
  const markOnly = new Map<string, boolean>()
  let footers: FooterPair = { kind: 'idle' }
  const pairFooter = (side: FooterSide): FooterMark | undefined => {
    const next = paired(footers, side)
    footers = next.pair
    return next.mark
  }
  const noteTool = (id: string | undefined, tool: string) => rememberBounded(callTools, id, tool)
  let firstEdit: string | undefined
  const hideResult = (tool: string): void => {
    on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
      if (e.props.tool !== tool || e.props.isErrored) return next(e)
      const { Box } = $.ui.resolve(e)
      return <Box />
    })
  }
  if (style.handoff) {
    on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
      if (e.props.tool !== HANDOFF_TOOL || e.props.isErrored) return next(e)
      const handoff = toolHandoff(e.props.input, 'drawn')
      if (!handoff.ok) return next(e)
      const el = $.ui.resolve(e)
      const pin = await commandPin($, fit(e.viewport), { id: e.props.tool_use_id, input: e.props.input })
      const card = handoffCard(cardButtons($, el, style, key => noteCopied($, key)), detailsFold($, el, await read($, unfolded)), await read($, handoffRuns), '', await read($, placeOrder), await readShell($), pin)
      return placedCard(el, fit(e.viewport), handoff, card, `h${e.props.tool_use_id}`, columnsOf(e.viewport))
    })
    hideResult(HANDOFF_TOOL)
    on('tool.call', { tool: HANDOFF_TOOL }, async ($, e, next) => {
      const handoff = toolHandoff(e, await earlierPlaces($, e.tool_use_id))
      return handoff.ok ? next(e) : { deny: refusal('handoff', handoff.problems) }
    })
    on('tool.run', { tool: HANDOFF_TOOL }, async ($, e) => {
      const handoff = toolHandoff(e, await earlierPlaces($, e.tool_use_id))
      if (!handoff.ok) return { deny: refusal('handoff', handoff.problems) }
      await notePlaces($, handoffOpenings(handoff))
      await stampItem($, e.tool_use_id)
      await findOpen($, style)
      return { result: 'Shown to the user as a card at this point of your reply, with a copy button, a button that asks you to explain it, and a run button for a Claude Code input whose where is "here". Do not repeat the command.' }
    })
  }
  if (style.steps) {
    on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
      if (e.props.tool !== STEPS_TOOL || e.props.isErrored) return next(e)
      const found = toolSteps(e.props.input, 'drawn')
      if (!found.ok) return next(e)
      const el = $.ui.resolve(e)
      const drawn = fit(e.viewport)
      const card = await stepTools($, el, handoffCard(cardButtons($, el, drawn, key => noteCopied($, key)), detailsFold($, el, await read($, unfolded)), await read($, handoffRuns), '', await read($, placeOrder), await readShell($), null))
      return stepsBox(el, drawn, found.set, card, `s${e.props.tool_use_id}`, columnsOf(e.viewport))
    })
    hideResult(STEPS_TOOL)
    on('tool.call', { tool: STEPS_TOOL }, async ($, e, next) => {
      const found = toolSteps(e, await earlierPlaces($, e.tool_use_id))
      return found.ok ? next(e) : { deny: refusal('steps', found.problems) }
    })
    on('tool.run', { tool: STEPS_TOOL }, async ($, e) => {
      const found = toolSteps(e, await earlierPlaces($, e.tool_use_id))
      if (!found.ok) return { deny: refusal('steps', found.problems) }
      await notePlaces($, stepsOpenings(found.set))
      await stampItem($, e.tool_use_id)
      await findOpen($, style)
      return { result: stepsResult(found.set) }
    })
  }
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== ANSWER_TOOL || e.props.isErrored) return next(e)
    const parsed = toolAnswer(e.props.input)
    if (!parsed.ok) return next(e)
    const el = $.ui.resolve(e)
    const { question, summary } = parsed.answer
    const ask = () => void leadPrompt($, answerPrompt(question, summary))
    return drawAnswerMark({ el, style: fit(e.viewport), question, key: `a${e.props.tool_use_id}`, columns: columnsOf(e.viewport), ask })
  })
  hideResult(ANSWER_TOOL)
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== RESOLVE_TOOL || e.props.isErrored) return next(e)
    const parsed = toolResolve(e.props.input)
    if (!parsed.ok) return next(e)
    const el = $.ui.resolve(e)
    return <el.Box paddingLeft={CARD_INDENT}><el.Text dimColor wrap="wrap">{`✓ retired from the band: ${parsed.resolve.item} · ${parsed.resolve.reason}`}</el.Text></el.Box>
  })
  hideResult(RESOLVE_TOOL)
  hideResult(REMIND_TOOL)
  on('tool.call', { tool: REMIND_TOOL }, async () => ({ result: REMIND_RESULT }))
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.tool !== REMIND_TOOL) return next(e)
    const el = $.ui.resolve(e)
    const words = readRemindInput(e.props.input)
    if (words === undefined) return <el.Text color={style.theme.accent}>{REMINDER_MARK}</el.Text>
    return reminderLine($, el, style, words, e)
  })
  on('tool.call', { tool: RESOLVE_TOOL }, async ($, e) => resolveItem($, style, toolArgs(e)))
  on('tool.call', { tool: ANSWER_TOOL }, async ($, e) => {
    const parsed = toolAnswer(toolArgs(e))
    if (!parsed.ok) return { deny: refusal('answer', parsed.problems) }
    if (!(await questionWaits($, e.tool_use_id))) return { deny: NO_QUESTION_WAITING }
    await stampItem($, e.tool_use_id)
    await findOpen($, style)
    return { result: ANSWER_RESULT }
  })
  if (style.compaction) {
    on('session.compact', async ($, e, next) => {
      if (e.messages.length === 0) return { skip: NOTHING_TO_COMPACT }
      if (e.agentId !== undefined) return next(e)
      const steps = COMPACT_STEPS[e.trigger]
      const result = await next({ ...e, instructions: withGuidance(e.instructions) })
      if (result.skip !== undefined) return result
      const pinned = steps.pin ? pinnedOutside(e.messages, result.messages) : undefined
      if (steps.resume) void $.prompt.submit({ text: RESUME_PROMPT }).catch((err: unknown) => $.ui.toast(`prismantis: could not ask how to continue after compacting: ${reasonOf(err)}`))
      return pinned === undefined ? result : { ...result, messages: [...result.messages, { role: 'user' as const, text: pinned, toolUses: [] }] }
    })
  }
  if (options.toolRows !== false) {
    on('ui.render', { component: 'ToolProgress' }, async ($, e, next) => {
      const tool = callTools.get(e.props.tool_use_id)
      const send = talk.sends.get(e.props.tool_use_id)
      if (tool === undefined || !hintAside(style, e.props, tool, send)) return next(e)
      return renderHintAside($.ui.resolve(e), fit(e.viewport), e.viewport?.columns, tool, send, e.props.hint)
    })
    on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
      await locate($, style)
      for (const call of e.props.calls) {
        noteTool(call.tool_use_id, call.tool)
        noteCommand(call.tool_use_id, call.tool, call.input)
      }
      if (quiet) for (const call of e.props.calls) if (call.tool_use_id && isReadOnlyCall(call.tool, call.input)) rememberCall(readOnlyCalls, call.tool_use_id)
      if (e.props.isExpanded) {
        for (const call of e.props.calls) if (call.tool_use_id) rememberCall(expandedCalls, call.tool_use_id, 500)
        return next(e)
      }
      return renderToolGroup($.ui.resolve(e), forSurface(fit(e.viewport), e.surface, await linkReach($, probes, style)), e.props.calls, e.props.isActive, e.viewport?.columns)
    })
    on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
      if (isAsk(e.props.tool)) rememberBounded(askInputs, e.props.tool_use_id, e.props.input, 200)
      noteTool(e.props.tool_use_id, e.props.tool)
      if (e.props.isInterrupted) rememberCall(interruptedCalls, e.props.tool_use_id)
      await locate($, style)
      noteCommand(e.props.tool_use_id, e.props.tool, e.props.input)
      if (quiet && isReadOnlyCall(e.props.tool, e.props.input)) rememberCall(readOnlyCalls, e.props.tool_use_id)
      if (!expandedCalls.has(e.props.tool_use_id)) {
        const el = $.ui.resolve(e)
        const send = await sendOf($, agentColors, chores, talk, style, e.props)
        if (!send.settled) return next(e)
        const stats = isEdit(e.props.tool) && !e.props.isErrored && style.editRow === 'file' ? fileStats(e.props.output) : undefined
        const toggle = await callToggle($, el, style, e.props)
        const lit = rowLit(e.props.tool_use_id)
        const row = (await sendToggle($, el, send.value, e.props.input, e.props.tool_use_id)) ?? (toggle?.around ? { around: toggle.around, lit } : undefined)
        return renderToolRow(el, forSurface(fit(e.viewport), e.surface, await linkReach($, probes, style)), { ...e.props, ...(stats ? { stats } : {}), ...(await hintOf($, agentColors, launchRuns, talk, style, e.props, send.value)) }, e.viewport?.columns, row)
      }
      const shell = e.props.tool === 'Bash' || e.props.tool === 'PowerShell'
      return shell && typeof e.props.output !== 'string' ? renderExpandedShell($.ui.resolve(e), fit(e.viewport), e.props, e.viewport?.columns) : next(e)
    })
    on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
      const cards = (): Style => ({ ...fit(e.viewport), pressPreview: e.surface === 'terminal' })
      if (isEdit(e.props.tool) && !e.props.isErrored) return (await fileCard($, $.ui.resolve(e), e.props.output, e.props.tool_use_id, style, probes, cards, e.viewport?.columns)) ?? next(e)
      if (e.props.isErrored && foldsError(style, e.props.tool)) {
        const el = $.ui.resolve(e)
        const toggle = folder($, el, await read($, unfolded))(`card:${e.props.tool_use_id}`, 0, 'errorfold', foldLook(style, ' error'))
        const open = toggle !== null && foldOpen(style, toggle.folded)
        if (!open) return <el.Box />
      }
      const edits = e.props.tool === 'Bash' && !e.props.isErrored ? bashEdits(e.props.output) : undefined
      if (edits) {
        await locate($, style)
        const el = $.ui.resolve(e)
        const output = withoutBashEdits(e.props.output)
        const above = !hasShellOutput(output) ? null : quiet ? renderShellResult(el, fit(e.viewport), output) : await next({ ...e, props: { ...e.props, output } })
        firstEdit ??= e.props.tool_use_id
        const notes = editNotes(edits, firstEdit === e.props.tool_use_id, shellCommands.get(e.props.tool_use_id))
        const drawn = renderBashEdits(el, forSurface(cards(), e.surface, await linkReach($, probes, style)), edits, folder($, el, await read($, unfolded), (await linkReach($, probes, style)).marks), e.props.tool_use_id, above !== null, notes, e.viewport?.columns)
        return above === null ? drawn : <el.Box flexDirection="column">{above}{drawn}</el.Box>
      }
      if (resultAside(style, e.props.tool) && !readOnlyCalls.has(e.props.tool_use_id)) {
        const el = $.ui.resolve(e)
        const call = { ...e.props, isInterrupted: interruptedCalls.has(e.props.tool_use_id) }
        const ending = callEnding(call)
        const declined = ending === 'declined'
        const folded = foldsResult(style, e.props.tool, ending === 'failed') && !e.props.isExpanded && !expandedCalls.has(e.props.tool_use_id) && !(await read($, unfolded)).includes(`card:${e.props.tool_use_id}`)
        if (folded) return <el.Box />
        const asked = isAsk(e.props.tool) && ending !== 'failed' ? renderAnswers(el, fit(e.viewport), askInputs.get(e.props.tool_use_id), e.props.output, declined, e.viewport?.columns) : undefined
        if (asked) return asked
        return asideResult(el, fit(e.viewport), e.viewport?.columns, call, talk.sends.get(e.props.tool_use_id), quiet && e.props.isErrored) ?? next(e)
      }
      if (!quiet) return next(e)
      await locate($, style)
      const el = $.ui.resolve(e)
      const shell = e.props.tool === 'Bash' || e.props.tool === 'PowerShell'
      const out = (e.props.output ?? {}) as Record<string, unknown>
      if (shell && (out.backgroundTaskId || out.isImage || out.interrupted)) return next(e)
      if (e.props.isErrored) return renderFailure(el, fit(e.viewport), e.props.output) ?? next(e)
      if (readOnlyCalls.has(e.props.tool_use_id)) return <el.Box />
      return shell ? renderShellResult(el, fit(e.viewport), e.props.output) : next(e)
    })
  }

  on('tool.call', async ($, e, next) => {
    if (style.stepMark && e.agentId === undefined) await update($, turnWindow, toolSeen)
    const done = await next(e)
    pathChecks.asked = new Set(pathChecks.found)
    return done
  })

  on('session.end', async ($, e, next) => {
    const ended = await next(e)
    if (e.reason !== 'unload') await dropRunsDir($, e.sessionId)
    return ended
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) return yield* next(e)
    await findOpen($, style)
    const continues = markOnly.get(e.turnId) === true
    const key = stepKey(e.turnId, e.index)
    if (continues) await update($, openSteps, list => [...list, key])
    const step = yield* remindStep($, style, e, next)
    if (style.handoff && e.agentId === undefined) await noteHanded($, e.turnId, step.toolUses)
    const text = step.answer.trim()
    if (continues) await update($, openSteps, list => list.filter(open => open !== key))
    if (continues && text) await noteContinued($, text)
    markOnly.set(e.turnId, nextMarkOnly(continues, step.toolUses.map(use => use.name), text, flowTools(style)))
    return step
  })

  on('session.start', async ($, e, next) => {
    startChores($, chores, { checks: pathChecks, latex, talk })
    if (style.toolStyle === 'chat') askScan($, chores, talk)
    void landSetupAgain($).catch((err: unknown) => $.ui.toast(`Setup could not move the ring back after a reload: ${reasonOf(err)}`))
    await seatPane($)
    terminal = await probe($, style, probes)
    void latexEngine($, latex)
    if (style.handoff) await registerTool($, handoffToolSpec(style), HANDOFF_TOOL, 'cards')
    if (style.steps) await registerTool($, STEPS_TOOL_SPEC, STEPS_TOOL, 'step cards')
    await settleOrphans($, style)
    await registerTool($, ANSWER_TOOL_SPEC, ANSWER_TOOL, 'answer marks')
    await registerTool($, RESOLVE_TOOL_SPEC, RESOLVE_TOOL, 'retired band items')
    if (style.handoff && style.handoffReminder === 'inline') await registerTool($, REMIND_TOOL_SPEC, REMIND_TOOL, 'reminders')
    const started = await next(e)
    await readFlow($, style)
    await readPlaces($, style)
    await findOpen($, style)
    if (style.stepMark) await readTurnSteps($)
    await $.command
      .register({ name: 'prismantis', description: 'Switch the prismantis theme, pick styles from samples, copy the last reply, or show the demo', argumentHint: '[theme [<name> | random] | setup [<step> [<pick>]] | copy [code] | demo]' })
      .catch(() => undefined)
    return started
  })

  for (const command of ownCommands(style.releaseNotes)) on('command.run', { command }, async ($, e) => answerTyped($, e, () => answerOwn($, context, command, e)))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.plugin !== 'prismantis' || e.props.hasSurvey) return next(e)
    const el = $.ui.resolve(e)
    const live = latestIn(await read($, shellRuns), 'band')
    const band = await openBand($, { el, style, site: 'band', columns: e.props.bodyColumns, rows: e.props.maxRows, fullscreen: e.viewport?.isFullscreen, working: e.props.isWorking })
    const run = live === undefined ? null : await runBand($, el, style, live)
    const open = drawOpenBand({ ...band.view, rows: live === undefined ? e.props.maxRows : FOLDED_ROWS + 1 }, band.form)
    const drawn = [
      ...(run === null ? [] : [<el.Box key="band.run" flexDirection="column">{run}</el.Box>]),
      ...(open === null ? [] : [<el.Box key="band.open" flexDirection="column">{open}</el.Box>]),
    ]
    if (!drawn.length) return next(e)
    return <el.Box flexDirection="column">{drawn}</el.Box>
  })

  on('ui.render', { component: 'Pane', requestId: RUN_PANE }, async ($, e) => {
    const el = $.ui.resolve(e)
    const run = latestIn(await read($, shellRuns), 'pane')
    if (run === undefined) return <el.Text dimColor>No background run here now.</el.Text>
    return drawLiveRun(el, style, run, await $.clock.now(), Math.max(1, e.props.scroll.bodyRows - liveChrome(style)), 'pane', moveButtons(style, cardButtons($, el, style).shell, run, 'pane', 'pane'))
  })

  on('ui.render', { component: 'Pane', requestId: TRIAL_PANE }, async ($, e) => trialPane($, { el: $.ui.resolve(e), style, site: 'pane', columns: e.props.bodyColumns, rows: e.props.scroll.bodyRows }))

  on('ui.close', { id: TRIAL_PANE }, async ($, e, next) => {
    const done = await next(e)
    const { run } = await bandOf($)
    if (e.origin.kind === 'person' && run?.view.inPane) await changeTrials($, state => moveInRun(state, run.run))
    return done
  })

  on('ui.focus', { component: 'AbovePrompt', plugin: '*' }, async ($, e, next) => {
    const done = await next(e)
    if (done.deny === undefined) await update($, bandFocus, () => (e.plugin === 'prismantis' && e.element !== undefined ? { site: 'band', key: e.element } : null))
    return done
  })

  on('ui.focus', { component: 'Pane', requestId: TRIAL_PANE }, async ($, e, next) => {
    const done = await next(e)
    if (done.deny === undefined) await update($, bandFocus, () => (e.element === undefined ? null : { site: 'pane', key: e.element }))
    return done
  })

  on('ui.key', { component: 'AbovePrompt', key: BAND_KEYS }, async ($, e, next) => ((await trialKey($, 'band', e)) ? {} : next(e)))

  on('ui.key', { component: 'Pane', requestId: TRIAL_PANE, key: BAND_KEYS }, async ($, e, next) => ((await trialKey($, 'pane', e)) ? {} : next(e)))

  on('ui.render', { component: 'CommandOutput' }, async ($, e, next) => {
    const head = e.props.command === 'prismantis' && !e.props.isErrored ? e.props.text.trim() : ''
    const shown = readHead(trialsOf($), head)
    if (!shown) return next(e)
    return drawTrial($, $.ui.resolve(e), forSurface(fit(e.viewport), e.surface, await linkReach($, probes, style)), shown, columnsOf(e.viewport))
  })

  on('ui.render', { component: 'TurnDuration' }, async ($, e) => {
    const { time, answer } = await footerParts($, style, e.requestId)
    const el = $.ui.resolve(e)
    const footer = renderTurnDuration(el, style, e.props.word, e.props.durationMs, time)
    if (!answer) return footer
    const copy = async (press: { surface: RenderSurface }) => {
      const result = await $.ui.copy({ text: answer, surface: press.surface })
      $.ui.toast(result.isCopied ? 'Copied the reply' : `Copy failed: ${result.reason}`)
    }
    const button = <el.Button key="turn.copy" variant="primary" label="copy reply" onPress={copy} />
    return <el.Box flexDirection="row" columnGap={2}>{footer}{iconButton(el, style, button, 'turn.copy')}</el.Box>
  })

  on('session.append', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    if (e.message.type === 'system' && e.message.name === TURN_FOOTER) await markFooter($, pairFooter({ kind: 'row', row: e.uuid }))
    if (drawsAsMessage(e.door, e.message)) await markStored($, e.uuid)
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      footers = { kind: 'idle' }
      await update($, openSteps, () => [])
      if (style.stepMark) await update($, turnWindow, () => ({ turnId: e.turnId, hasTool: false }))
    }
    await openTurnMarks($, style, e)
    const started = await next(e)
    if (e.agentId === undefined) await findOpen($, style)
    return started
  })

  on('turn.complete', async ($, e, next) => {
    const keep = style.copyButtons && style.replyCopy === 'footer' && e.answer !== ''
    if (e.agentId === undefined && (style.clock !== 'off' || keep)) {
      const at = await $.clock.now()
      if (keep) await update($, replies, list => withReply(list, { durationMs: e.durationMs, at, text: e.answer }))
      await markFooter($, pairFooter({ kind: 'ended', at }))
    }
    const done = await next(e)
    if (style.stepMark && e.agentId === undefined) await update($, turnWindow, window => windowClosed(window, e.turnId))
    await settleTurn($, style, markOnly, e)
    await checkHandedOver($, style, e)
    return done
  })

  on('prompt.submit', async ($, e, next) => {
    if (style.clock !== 'off' && isKeyedByUser(e.origin)) {
      const at = await $.clock.now()
      await update($, sent, list => withRecord(list, { text: promptKey(e.text), at }))
    }
    const notes = await noteAsked($, e)
    terminal = await probe($, style, probes)
    const hinted = takesHint(e.origin)
    if (hinted && style.diagramHints) void latexEngine($, latex)
    const own = hinted ? [...hintsFor(style, latex, prompts++), ...notes] : notes
    const submitted = await submitCarrying($, e, words => next(withContext(e, [...own, ...words])))
    await findOpen($, style)
    return submitted
  })

  on('ui.render', { plugin: 'prismantis', component: 'reminder' }, async ($, e) => {
    return reminderLine($, $.ui.resolve(e), style, readReminderRow(e.props), e)
  })

  on('session.receive', async ($, e, next) => {
    if (!isSentForUser(e)) return next(e)
    const questions = questionsIn(e.text)
    if (!questions.length) return next(e)
    const at = await $.clock.now()
    const queued = await next({ ...e, text: withQuestionNote(e.text, [questionNote(questions)]) })
    if (queued.consumed === undefined) await keepReceived($, questions, at)
    return queued
  })

  const currentOf = (step: SetupStep): string => (step.key === 'theme' ? (options.theme === 'random' ? 'random' : picked.theme) : setupValueOf(style, step.key))

  on('ui.focus', async ($, e, next) => {
    if (e.component === 'Pane' && e.requestId === SETUP_PANE && e.element?.startsWith(SETUP_PICK)) {
      const element = e.element
      await update($, setupFocus, () => element.slice(element.indexOf(':', SETUP_PICK.length) + 1))
      await update($, setupLand, () => element)
    }
    return next(e)
  })

  on('ui.scroll', { component: 'Pane', requestId: SETUP_PANE }, async ($, e, next) => {
    if (e.origin.kind !== 'person' || e.pointer || Math.abs(e.by) !== 1) return next(e)
    const steps = setupSteps(PRESET_NAMES)
    const step = steps[Math.min(await read($, setupAt), steps.length - 1)]!
    const choices = step.key === 'theme' ? THEME_ARGS : step.options
    const focused = await read($, setupFocus)
    const at = choices.indexOf(choices.includes(focused) ? focused : currentOf(step))
    const target = choices[at + e.by]
    if (target === undefined) return next(e)
    await $.ui.focus({ requestId: SETUP_PANE, key: pickKey(step, target) }).catch(() => undefined)
    return {}
  })

  on('ui.render', { component: 'Pane', requestId: SETUP_PANE }, async ($, e) => {
    const steps = setupSteps(PRESET_NAMES)
    const at = Math.min(await read($, setupAt), steps.length - 1)
    const step = steps[at]!
    const base = { ...forSurface(fit(e.viewport), e.surface, await linkReach($, probes, style)), copyButtons: false, pathLinks: false }
    const view: SetupView = { el: $.ui.resolve(e), base, options, at, step, current: currentOf(step), columns: e.props.bodyColumns, rows: e.props.scroll.bodyRows, cards: { open: await read($, unfolded), runs: await read($, handoffRuns) }, pick: value => void pickInPane($, picked, at, value, currentOf).catch((err: unknown) => $.ui.toast(`Setup could not finish the ${value} pick: ${reasonOf(err)}`)) }
    return setupKeyboardPane($, view, await read($, setupFocus), picked.theme)
  })

  on('ui.render', { component: 'InfoNotice' }, async (_$, e, next) =>
    mirrored(style) && hasRtl(e.props.text) && opensLatin(e.props.text) ? next({ ...e, props: { ...e.props, text: ROW_MARK_TEXT + e.props.text } }) : next(e))

  on('ui.render', { component: 'CommandOutput' }, async ($, e, next) => {
    const shown = e.props.command === NOTES_SHOWN && style.releaseNotes && !e.props.isErrored ? notesViewOf(e.props.text) : null
    if (!shown) return next(e)
    const el = $.ui.resolve(e)
    const drawn = fit(e.viewport)
    const { view, picker } = await notesPicker($, e.requestId, shown)
    const columns = columnsOf(e.viewport)
    const room = { width: drawn.notes.width, columns, reply: proseMeasure(drawn, columns) }
    return drawNotes(el, paintOf(drawn, askEntry($, view.versions), askSummary($, view.versions)), patternsOf(drawn.notes), view, await notesFoldsOf($), `notes:${e.requestId}`, room, picker)
  })

  on('ui.render', { component: 'CommandOutput' }, async ($, e, next) => {
    if (e.props.isErrored) return next(e)
    if (e.props.text.includes('\u001b')) return next(e)
    const found = e.props.command === 'prismantis' ? findSetup(PRESET_NAMES, e.props.text) : undefined
    if (found) {
      const el = $.ui.resolve(e)
      const base = { ...forSurface(fit(e.viewport), e.surface, await linkReach($, probes, style)), copyButtons: false, pathLinks: false }
      return <el.Box flexDirection="column" rowGap={1}>{drawSetup($, el, base, options, found, columnsOf(e.viewport), { open: await read($, unfolded), runs: await read($, handoffRuns) })}</el.Box>
    }
    if (e.props.command === 'prismantis' && e.props.text.trim().endsWith(DIFFS_TEXT)) {
      const el = $.ui.resolve(e)
      const base = { ...forSurface(fit(e.viewport), e.surface, await linkReach($, probes, style)), copyButtons: false, pathLinks: false, diffStyle: 'card' as const, diffWidth: 'full' as const, diffFold: 'none' as const, diffPath: true }
      const columns = columnsOf(e.viewport)
      const sample = (p: DiffPalette, i: number) => {
        const theme = { ...base.theme, diffBackground: p.diffBackground, ...(p.diffAdded ? { diffAdded: p.diffAdded } : {}), ...(p.diffRemoved ? { diffRemoved: p.diffRemoved } : {}) }
        const drawn: Style = { ...base, theme, ...(p.tint === undefined ? {} : { diffTint: p.tint / 100 }), ...(p.word === undefined ? {} : { diffWordTint: p.word / 100 }), ...(p.border === undefined ? {} : { diffBorder: p.border }) }
        return (
          <el.Box key={`p${i}`} flexDirection="column">
            <el.Text bold>{`${i + 1}. ${p.name}`}</el.Text>
            <el.Text dimColor>{paletteOptions(p)}</el.Text>
            {renderDiffCard(el, drawn, SETUP_EDIT, () => null, `palette${i}`, columns)}
          </el.Box>
        )
      }
      return <el.Box flexDirection="column" rowGap={1}><el.Text>{DIFFS_TEXT}</el.Text>{DIFF_PALETTES.map(sample)}</el.Box>
    }
    const blocks = parseCached(e.props.text)
    if (blocks.length === 0) return next(e)
    const el = $.ui.resolve(e)
    const { Box } = el
    const reach = await linkReach($, probes, style)
    const math = await mathOfBlocks($, chores, latex, e.surface, blocks)
    const pictures = await picturesOf($, style, probes, e.surface, blocks)
    const open = await read($, unfolded)
    const surfaceStyle = await withFoundPaths($, chores, pathChecks, forSurface(fit(e.viewport), e.surface, reach), blocks)
    return <Box flexDirection="column" rowGap={1} {...fullWidth(e.props.text)}>{drawMarkdown($, el, surfaceStyle, blocks, columnsOf(e.viewport), math, pictures, undefined, open, { id: e.requestId, press: reach.marks, wholeReply: blocks, runs: await read($, handoffRuns), shell: await readShell($) })}</Box>
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const kept = keptMessages(e.props.text)
    return kept ? drawKept($, $.ui.resolve(e), kept, `${e.requestId}:kept`) : next(e)
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const kind = e.props.origin.kind
    const own = isKeyedByUser(e.props.origin) || (kind === 'unclassified' && !e.props.from && !e.props.task)
    const aside = await talkAside($, agentColors, chores, talk, { tools: callTools, el: $.ui.resolve(e), style: fit(e.viewport), message: e.props, columns: e.viewport?.columns, key: e.requestId })
    if (aside) return aside
    if (!own) return next(e)
    const time = await promptTime($, style, e.requestId, e.props.text)
    if (style.promptStyle === 'off') {
      const stamp = time === undefined ? '' : `[${time}] `
      const whole = `${stamp}${e.props.text}`
      const draw = (text: string) => next({ ...e, props: { ...e.props, text } })
      const cut = e.props.isExpanded ? null : foldPlainPrompt(style, e.props.text, stamp, columnsOf(e.viewport))
      return cut === null ? draw(whole) : foldedRow($, $.ui.resolve(e), `${e.requestId}:prompt`, cut, whole, draw)
    }
    const el = $.ui.resolve(e)
    const drawn = forSurface(fit(e.viewport), e.surface, await linkReach($, probes, style))
    const columns = columnsOf(e.viewport)
    const open = await read($, unfolded)
    const paste: DrawPaste = (body, key) => {
      const lines = body.split('\n')
      const title = `pasted text · ${lines.length} lines`
      const toggle = folder($, el, open)(`${e.requestId}:${key}`, lines.length, key, { label: title })
      const opened = toggle?.folded === false
      return (
        <el.Box key={key} borderStyle="double" borderColor={drawn.theme.codeComment} paddingX={1} flexDirection="column" alignSelf="flex-start">
          {opened ? <el.Box key="head" flexDirection="row" justifyContent="space-between" columnGap={4}><el.Text color={drawn.theme.codeComment}>{title}</el.Text>{toggle.element}</el.Box> : toggle?.element ?? null}
          {opened ? drawMarkdown($, el, drawn, [{ kind: 'code', lang: pasteLang(body), lines, raw: body }], columns - 8, undefined, undefined, undefined, open) : null}
        </el.Box>
      )
    }
    const fold: DrawFold | undefined = e.props.isExpanded ? undefined : hidden => folder($, el, open)(`${e.requestId}:prompt`, hidden, 'promptfold')
    return renderUserPrompt(el, drawn, e.props.text, columns, time, paste, fold)
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const blocks = parseCached(e.props.text)
    if (blocks.length === 0) return next(e)
    const el = $.ui.resolve(e)
    const { Box } = el
    const narration = style.toolStyle === 'tree-bold' && blocks.length === 1 && blocks[0]!.kind === 'paragraph'
    const reach = await linkReach($, probes, style)
    const open = await read($, unfolded)
    const columns = columnsOf(e.viewport)
    const { body, rest, toggle } = replyParts($, el, style, blocks, e.requestId, columns, open)
    const math = await mathOfBlocks($, chores, latex, e.surface, body)
    const pictures = await picturesOf($, style, probes, e.surface, body)
    const surfaceStyle = await withFoundPaths($, chores, pathChecks, forSurface(fit(e.viewport), e.surface, reach), blocks)
    // With replyCopy: footer, the terminal copies the whole reply from its turn footer, so a message carries no button of its own.
    const fromFooter = style.replyCopy === 'footer' && e.surface === 'terminal'
    const reply = !fromFooter && (blocks.length > 1 || hasRtl(e.props.text)) ? e.props.text : undefined
    const corner = reply !== undefined && markerRoom(surfaceStyle) > 0
    const isSummary = e.props.isSummary === true
    const place = await rowPlace($, e.requestId)
    const continued = await continuesCard($, e.props.text, place)
    const isStepped = await isStepRow($, style, place, e.props.text, isSummary, continued)
    const drawn: Style = { ...surfaceStyle, ...(narration ? { narration } : {}), ...(isStepped && isSummary ? { dimProse: true } : {}) }
    const notes = { id: e.requestId, press: reach.marks, wholeReply: blocks, runs: await read($, handoffRuns), shell: await readShell($) }
    const tail = rest === null || rest.length === 0 ? null : await drawRest($, el, chores, latex, probes, drawn, e.surface, { blocks: rest, columns, reply, open, notes })
    const gutter = await replyGutter($, el, style, { requestId: e.requestId, text: e.props.text, first: e.props.isFirstOfReply, continued, isSummary })
    const message = (
      <Box key="msg" flexDirection="row">
        <Box width={2} flexShrink={0}>
          {gutter}
        </Box>
        <Box flexDirection="column" rowGap={1} flexGrow={1}>
          {[...drawMarkdown($, el, drawn, body, columns, math, pictures, tail === null ? reply : undefined, open, notes), toggle?.element ?? null, tail]}
        </Box>
        {corner ? <Box width={MARK} flexShrink={0} /> : null}
      </Box>
    )
    return withStepRule(el, isStepped, columns, message)
  })

  on('prismantis.markdown', async ($, e, next) => {
    const blocks = parseCached(e.text, shared, 20)
    if (blocks.length === 0) return next(e)
    const el = $.ui.resolve({ surface: e.surface, component: 'AssistantMessage' })
    const { Box } = el
    const surfaceStyle = forSurface(style, e.surface, await linkReach($, probes, style))
    return { value: <Box flexDirection="column" rowGap={1} {...fullWidth(e.text)}>{drawMarkdown($, el, { ...surfaceStyle, copyButtons: false }, blocks, Math.max(20, e.columns || 0))}</Box> }
  })
}
