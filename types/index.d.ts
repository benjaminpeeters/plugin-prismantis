export type PrismantisMarkdownArgs<Surface> = {
  surface: Surface
  text: string
  columns: number
}

export type Prismantis<Surface, Drawing> = {
  markdown: (args: PrismantisMarkdownArgs<Surface>) => Promise<Drawing | undefined>
}

export type TurnWindow = { turnId: string; start: number; tool?: number; end?: number }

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

export type ContinuingStep = { turnId: string; index: number; at: number; end?: number }

export type HandoffFlow = { continued: Record<string, true>; ends: Record<string, { id: string; input: unknown }[]>; mixed: Record<string, true> }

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

declare module 'claude-code' {
  interface EngineInterface {
    prismantis: Prismantis<RenderSurface, RenderElement>
  }
  interface PluginState {
    prismantis: {
      formulas: Record<string, unknown>
      dir: string
      unfolded: string[]
      handoffRuns: Record<string, RunMark>
      stepsStatus: Record<string, Verdict>
      trialState: Shaped<TrialState>
      bandFocus: TrialFocus
      trialPicks: Shaped<Record<string, Record<string, number>>>
      notesPicked: Record<string, string>
      notesFolds: Record<string, FoldState>
      shellRuns: Record<string, ShellRun[]>
      sent: { text: string; at: number }[]
      turnEnds: { durationMs: number; at: number }[]
      replies: { durationMs: number; at: number; text: string }[]
      turnSteps: Record<string, true>
      turnWindows: TurnWindow[]
      handoffFlow: HandoffFlow
      continuingSteps: ContinuingStep[]
      placeOrder: string[]
      setupAt: number
      setupFocus: string
      setupLand: string
      foundPaths: string[]
      drawn: StateFamily<number>
    }
  }
}
