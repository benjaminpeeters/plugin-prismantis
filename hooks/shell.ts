import type { RunFiles, ShellLine, ShellRunner } from '../types'

export type CustomRunner = { kind: 'custom'; template: readonly [string, ...string[]]; name: string }

export type Runner = { kind: Exclude<ShellRunner, 'custom'> } | CustomRunner

export type TerminalRunner = { kind: Exclude<ShellRunner, 'custom' | 'background'> } | CustomRunner

export const runnerWord = (runner: Runner): string => {
  switch (runner.kind) {
    case 'background':
      return 'bg'
    case 'custom':
      return runner.name
    default:
      return runner.kind
  }
}

export const runnerPlace = (runner: Runner): string => {
  switch (runner.kind) {
    case 'pane':
      return 'in a left pane'
    case 'tab':
      return 'in a new tab'
    case 'window':
      return 'in a new terminal window'
    case 'background':
      return 'in the background'
    case 'custom':
      return `by ${runner.name}`
  }
}

const POSIX_SHELLS = ['bash', 'zsh', 'sh', 'dash', 'ksh']

export type RunShell = { shell: string; problem: null } | { shell: null; problem: string }

export const posixShell = (shell: string | undefined): RunShell => {
  if (!shell) return { shell: null, problem: 'SHELL is not set, so there is no shell to run the command in' }
  const name = shell.split('/').pop() ?? ''
  return POSIX_SHELLS.includes(name) ? { shell, problem: null } : { shell: null, problem: `SHELL is ${shell}; a run needs one of ${POSIX_SHELLS.join(', ')}` }
}

export const TERMINAL_WRAPPER = [
  '__prismantis_command=$1 __prismantis_status=$2 __prismantis_id=$3 __prismantis_dir=$4 __prismantis_then=$5',
  'set --',
  'set +m',
  '__prismantis_open() { [ -f "$__prismantis_status" ] && [ ! -s "$__prismantis_status" ]; }',
  '__prismantis_report() { if __prismantis_open; then printf "%s %s\\n" "$__prismantis_id" "$1" >> "$__prismantis_status"; fi; }',
  "trap '__prismantis_report \"$?\"' EXIT",
  "trap '__prismantis_report closed; exit' HUP",
  '__prismantis_shell=$$',
  '( (',
  "  trap '' HUP INT TERM",
  '  while kill -0 "$__prismantis_shell" 2>/dev/null && __prismantis_open; do sleep 1; done',
  '  __prismantis_report closed',
  ') </dev/null >/dev/null 2>&1 & )',
  'cd -- "$__prismantis_dir" || exit 126',
  "printf '\\033[2m$ %s\\033[0m\\n' \"$__prismantis_command\"",
  'eval "$__prismantis_command"',
  '__prismantis_code=$?',
  'trap - EXIT HUP',
  '__prismantis_report "$__prismantis_code"',
  "printf '\\033[2m[exit %s]\\033[0m\\n' \"$__prismantis_code\"",
  'if [ "$__prismantis_then" = stay ]; then exec "${SHELL:-sh}"; fi',
].join('\n')

export const BACKGROUND_WRAPPER = [
  '__prismantis_command=$1',
  'set --',
  "trap 'trap - TERM; kill -TERM 0' TERM",
  'eval "$__prismantis_command" &',
  'wait "$!"',
].join('\n')

export const DETACH_WRAPPER = [
  '__prismantis_err=$1',
  'shift',
  '"$@" </dev/null >/dev/null 2>"$__prismantis_err" &',
  '__prismantis_pid=$!',
  'sleep 1',
  'kill -0 "$__prismantis_pid" 2>/dev/null && exit 0',
  'wait "$__prismantis_pid"',
  '__prismantis_code=$?',
  'cat "$__prismantis_err" >&2',
  'exit "$__prismantis_code"',
].join('\n')

export type Afterwards = 'stay' | 'return'

export const terminalArgv = (shell: string, command: string, statusFile: string, id: string, dir: string, then: Afterwards): string[] => [shell, '-ic', TERMINAL_WRAPPER, 'prismantis', command, statusFile, id, dir, then]

const PERL_SETSID = 'POSIX::setsid() // die "setsid: $!\\n"; exec { $ARGV[0] } @ARGV or die "exec $ARGV[0]: $!\\n"'

export const DETACHERS = ['setsid', 'perl'] as const

export const NO_DETACHER = '▷ bg needs setsid or perl on PATH to start it without a terminal'

export const NO_TERMINAL_WRAPPER = [
  'command -v setsid >/dev/null 2>&1 && exec setsid -w "$@"',
  `command -v perl >/dev/null 2>&1 && exec perl -MPOSIX -e '${PERL_SETSID}' -- "$@"`,
  'exit 127',
].join('\n')

export const backgroundArgv = (shell: string, command: string): string[] => ['/bin/sh', '-c', NO_TERMINAL_WRAPPER, 'prismantis', shell, '-c', BACKGROUND_WRAPPER, 'prismantis', command]

const WEZTERM = ['wezterm', 'cli', '--no-auto-start']

export type PanePlan = { kind: 'self'; pane: number } | { kind: 'left'; pane: number; tty: string | null }

type PaneRow = { pane_id: number; tab_id: number; left_col: number; top_row: number; cols: number; tty: string | null }

const paneRows = (stdout: string): PaneRow[] => {
  const parsed: unknown = JSON.parse(stdout)
  if (!Array.isArray(parsed)) throw new Error('wezterm cli list did not answer a list of panes')
  return parsed.map(row => {
    const r = row as { pane_id?: unknown; tab_id?: unknown; left_col?: unknown; top_row?: unknown; size?: { cols?: unknown }; tty_name?: unknown }
    const fields = [r.pane_id, r.tab_id, r.left_col, r.top_row, r.size?.cols]
    if (!fields.every(f => typeof f === 'number')) throw new Error('wezterm cli list gave a pane without pane_id, tab_id, left_col, top_row and size.cols; this WezTerm is too old')
    return { pane_id: r.pane_id as number, tab_id: r.tab_id as number, left_col: r.left_col as number, top_row: r.top_row as number, cols: r.size!.cols as number, tty: typeof r.tty_name === 'string' ? r.tty_name : null }
  })
}

export const panePlan = (stdout: string, me: number): PanePlan => {
  const rows = paneRows(stdout)
  const mine = rows.find(r => r.pane_id === me)
  if (mine === undefined) throw new Error(`WEZTERM_PANE is ${me}, but wezterm cli list has no such pane`)
  const left = rows.filter(r => r.tab_id === mine.tab_id && r.left_col + r.cols <= mine.left_col)
  if (!left.length) return { kind: 'self', pane: me }
  const lowest = left.reduce((a, b) => (b.top_row > a.top_row || (b.top_row === a.top_row && b.left_col > a.left_col) ? b : a))
  return { kind: 'left', pane: lowest.pane_id, tty: lowest.tty }
}

export const psArgv = (tty: string): string[] => ['ps', '-t', tty.replace(/^\/dev\//, ''), '-o', 'pid=', '-o', 'tpgid=', '-o', 'stat=', '-o', 'comm=']

export const isIdleShell = (stdout: string): boolean => {
  const rows = stdout.split('\n').map(line => line.trim().split(/\s+/)).filter(row => row.length >= 4)
  const leaders = rows.filter(row => row[2]!.includes('s'))
  if (leaders.length !== 1) return false
  const [pid, tpgid, , ...comm] = leaders[0]!
  const name = comm.join(' ').replace(/^-/, '').split('/').pop() ?? ''
  return pid === tpgid && POSIX_SHELLS.includes(name)
}

export const runScript = (run: readonly string[]): string => `rm -f -- "$0"\nexec ${shellLine(run)}\n`

export const reuseLine = (script: string): string => `\u0015 /bin/sh ${shellLine([script])}\r`

export const sendTextArgv = (pane: number, text: string): string[] => [...WEZTERM, 'send-text', '--pane-id', String(pane), '--no-paste', text]

export const paneArgv = (plan: PanePlan, cwd: string, run: readonly string[]): string[] => [...WEZTERM, 'split-pane', '--pane-id', String(plan.pane), plan.kind === 'self' ? '--left' : '--bottom', '--cwd', cwd, '--', ...run]

export const tabArgv = (cwd: string, run: readonly string[]): string[] => [...WEZTERM, 'spawn', '--cwd', cwd, '--', ...run]

export const customArgv = (template: readonly string[], cwd: string, errFile: string, run: readonly string[]): string[] => ['/bin/sh', '-c', DETACH_WRAPPER, 'prismantis', errFile, ...template.map(word => word.replaceAll('{cwd}', cwd)), ...run]

export type Launcher = { kind: 'macos' } | { kind: 'xdg' | 'debian'; path: string }

export const LAUNCHER_NAMES = ['xdg-terminal-exec', 'x-terminal-emulator'] as const

export const MACOS_LAUNCHER = '/usr/bin/osascript'

export const shellLine = (argv: readonly string[]): string => argv.map(word => `'${word.replaceAll("'", "'\\''")}'`).join(' ')

export const launcherArgv = (launcher: Launcher, run: readonly string[]): string[] => {
  switch (launcher.kind) {
    case 'macos':
      return [MACOS_LAUNCHER, '-e', 'on run argv', '-e', 'tell application "Terminal"', '-e', 'activate', '-e', 'do script (item 1 of argv)', '-e', 'end tell', '-e', 'end run', shellLine(run)]
    case 'xdg':
      return [launcher.path, ...run]
    case 'debian':
      return [launcher.path, '-e', ...run]
  }
}

export const windowArgv = (launcher: Launcher, errFile: string, run: readonly string[]): string[] => ['/bin/sh', '-c', DETACH_WRAPPER, 'prismantis', errFile, ...launcherArgv(launcher, run)]

export const pathDirs = (path: string | undefined): string[] => (path ?? '').split(':').filter(Boolean)

export const templateOf = (value: string): string[] => value.split(/\s+/).filter(Boolean)

export const gotoArgv = (pane: number): string[] => [...WEZTERM, 'activate-pane', '--pane-id', String(pane)]

export const LIST_ARGV = [...WEZTERM, 'list', '--format', 'json']

export const paneIdOf = (stdout: string): number | undefined => (/^\d+$/.test(stdout.trim()) ? Number(stdout.trim()) : undefined)

const RUNS_FOLDER = 'prismantis-runs'

const runsRoot = (tmp: string): string => `${tmp.replace(/\/+$/, '')}/${RUNS_FOLDER}`

export const runsDir = (tmp: string, session: string): string => `${runsRoot(tmp)}/${session}`

export const runFiles = (dir: string, id: string): RunFiles => ({ status: `${dir}/${id}.status`, err: `${dir}/${id}.err`, script: `${dir}/${id}.sh` })

export type StatusEnd = number | 'closed'

export const statusEnds = (text: string): Map<string, StatusEnd> => {
  const ends = new Map<string, StatusEnd>()
  for (const line of text.split('\n')) {
    const match = /^(\S+) (\d+|closed)$/.exec(line.trim())
    if (match) ends.set(match[1]!, match[2] === 'closed' ? 'closed' : Number(match[2]))
  }
  return ends
}

export const OUTPUT_KEPT = 200

export type PartialLines = Readonly<Record<ShellLine['stream'], string>>

export const NO_PARTIAL: PartialLines = { stdout: '', stderr: '' }

type Output = { output: ShellLine[]; lineCount: number }

const ESCAPES = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\|$)|\x1b[PX^_][^\x1b]*(?:\x1b\\|$)|\x1b[ -/]*[0-~]|\x1b/g

const CONTROLS = /[\x00-\x08\x0a-\x1f\x7f-\x9f]/g

const TAB_STOP = 8

const expandTabs = (text: string): string =>
  text.split('\t').reduce((line, part, n) => (n === 0 ? part : `${line}${' '.repeat(TAB_STOP - ([...line].length % TAB_STOP))}${part}`), '')

export const cleanLine = (text: string): string => {
  const plain = text.replace(ESCAPES, '').replace(/\r+$/, '')
  return expandTabs((plain.split('\r').at(-1) ?? '').replace(CONTROLS, ''))
}

export const appended = <R extends Output>(run: R, lines: readonly ShellLine[]): R =>
  lines.length ? { ...run, output: [...run.output, ...lines.map(line => ({ ...line, text: cleanLine(line.text) }))].slice(-OUTPUT_KEPT), lineCount: run.lineCount + lines.length } : run

export const withPiece = <R extends Output>(run: R, partial: PartialLines, piece: ShellLine): { run: R; partial: PartialLines } => {
  const parts = (partial[piece.stream] + piece.text).split('\n')
  const rest = parts.pop() ?? ''
  return { run: appended(run, parts.map(text => ({ stream: piece.stream, text }))), partial: { ...partial, [piece.stream]: rest } }
}

export const withRest = <R extends Output>(run: R, partial: PartialLines): R =>
  appended(run, (['stdout', 'stderr'] as const).filter(stream => partial[stream] !== '').map(stream => ({ stream, text: partial[stream] })))
