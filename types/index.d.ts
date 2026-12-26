export type PrismantisMarkdownArgs<Surface> = {
  surface: Surface
  text: string
  columns: number
}

export type Prismantis<Surface, Drawing> = {
  markdown: (args: PrismantisMarkdownArgs<Surface>) => Promise<Drawing | undefined>
}

export type TurnWindow = { turnId: string; hasTool: boolean }

export type RunMark = 'ran' | 'failed'

export type FoldState = 'folded' | 'important' | 'open'

export type Verdict = 'passed' | 'failed'

export type TrialDelivery = { delivered: true } | { delivered: false; reason: string }

export type TrialMark = 'passed' | 'failed' | 'likely' | 'partly' | 'unclear' | 'unassessed'

export type TrialTab = 'looks' | 'checks'

export type BandSite = 'band' | 'pane'

export type TrialFocus = { site: BandSite; key: string } | null

export type TrialRunView = { legend: boolean; tab: TrialTab; inPane: boolean }

export type TrialRun = {
  run: number
  feature: string
  picks: Record<string, number>
  checks: Record<string, TrialMark>
  comments: Record<string, string[]>
  note: string[]
  chosen: string[]
  view: TrialRunView
  to: string | null
  delivery: TrialDelivery | null
}

export type TrialState = { runs: TrialRun[]; band: number | null }
export type StoredPlace = 'continuing' | 'after-tool' | 'before-tool' | 'outside'

export type RowPlace = StoredPlace | 'earlier'

export type RowMark = { kind: 'stored'; place: StoredPlace; at: number } | { kind: 'footer'; endedAt: number }

export type MarkFlow = { continued: Record<string, true>; mixed: Record<string, true> }

export type Removal = { kind: 'one'; ids: string[]; label: string } | { kind: 'all'; ids: string[] }

export type OpenMarks = { copied: string[]; dismissed: string[]; retired: string[]; undo: Removal[]; asked: string[]; more: boolean }

export type AnswerItem = { kind: 'answer'; id: string; question: string; summary: string; target: string }

export type UnansweredItem = { kind: 'unanswered'; id: string; question: string }

export type CommandShell = 'claude' | 'terminal'

export type CommandItem = { kind: 'command'; id: string; shell: CommandShell; command: string; target: string; copyKey: string; allKey: string | undefined; runKey: string }

export type TestItem = { kind: 'test'; id: string; name: string; label: string | undefined; title: string | undefined; target: string }

export type ReplyPin = { kind: 'pin'; what: 'reply'; id: string; at: number; line: string; subject: string }

export type CommandPin = { kind: 'pin'; what: 'command'; shell: CommandShell; id: string; at: number; line: string; subject: string; target: string }

export type PinItem = ReplyPin | CommandPin

export type Failing = { failed: number | null }

export type BandCommand = CommandItem & Failing

export type BandCommandPin = CommandPin & Failing

export type OpenItem = AnswerItem | UnansweredItem | TestItem | BandCommand | ReplyPin | BandCommandPin

export type OpenFound = { answers: AnswerItem[]; unanswered: UnansweredItem[]; tests: TestItem[]; commands: CommandItem[]; ran: string[]; failed: Record<string, number>; pins: PinItem[]; stamps: Record<string, number> }

export type ShellRunner = 'pane' | 'tab' | 'window' | 'background' | 'custom'

export type RunView = 'card' | 'band' | 'pane'

export type ShellLine = { stream: 'stdout' | 'stderr'; text: string }

export type RunFiles = { status: string; err: string; script: string }

export type LostEnding = { ending: 'lost'; error: string } | { ending: 'unstarted'; error: string }

export type BackgroundEnding = { ending: 'exit'; code: number } | { ending: 'stopped' } | LostEnding

export type TerminalEnding = { ending: 'exit'; code: number } | { ending: 'closed' } | LostEnding

export type ShellEnding = BackgroundEnding | TerminalEnding

export type RunCommon = { id: string; command: string; startedAt: number }

export type BackgroundRun = RunCommon & { runner: 'background'; view: RunView; output: ShellLine[]; lineCount: number }

export type TerminalRun = RunCommon & { runner: Exclude<ShellRunner, 'background'>; files: RunFiles; pane?: number }

export type RunningRun = (BackgroundRun | TerminalRun) & { state: 'running' }

export type EndedRun = (BackgroundRun & { state: 'done'; endedAt: number } & BackgroundEnding) | (TerminalRun & { state: 'done'; endedAt: number } & TerminalEnding)

export type ShellRun = RunningRun | EndedRun

export type CanonicalFill = { readonly command: string; readonly args: string; readonly __brand: 'CanonicalFill' }

declare module 'claude-code' {
  interface EngineInterface {
    prismantis: Prismantis<RenderSurface, RenderElement>
  }
  interface PluginState {
    prismantis: {
      formulas: Record<string, unknown>
      dir: string
      unfolded: string[]
      agentCalls: Record<string, string>
      handoffRuns: Record<string, RunMark>
      pendingFills: Record<string, CanonicalFill>
      stepsStatus: Record<string, Verdict>
      trialState: Shaped<TrialState>
      bandFocus: TrialFocus
      trialPicks: Shaped<Record<string, Record<string, number>>>
      notesPicked: Record<string, string>
      notesFolds: Record<string, FoldState>
      shellRuns: Record<string, ShellRun[]>
      openMarks: Shaped<OpenMarks>
      openFound: Shaped<OpenFound>
      pinnedIds: string[]
      sent: { text: string; at: number }[]
      replies: { durationMs: number; at: number; text: string }[]
      turnSteps: Record<string, true>
      handedOver: Record<string, string[]>
      reminderPrompts: string[]
      reminderTurns: string[]
      reminderContext: string[]
      carryingPrompt: string | null
      turnWindow: TurnWindow | null
      markFlow: MarkFlow
      openSteps: string[]
      placeOrder: string[]
      setupAt: number
      setupFocus: string
      setupLand: string
      foundPaths: string[]
      markedRows: string[]
      rowMark: StateFamily<RowMark | null>
    }
  }
}
