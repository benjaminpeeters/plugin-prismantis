import { NOTES_SHOWN } from './notes'
import type { Style } from './theme'
import { RANDOM_THEMES } from './theme'

export const HINT = [
  'Replies in this session are drawn by the prismantis mod, which runs inside Claude Code and is not a command or tool to call: when the user asks to show something with prismantis, write it as markdown in the reply.',
  'Markdown tables, GitHub alerts (> [!WARNING], > [!NOTE]), fenced code with a language tag, and ```mermaid blocks render as colored terminal graphics:',
  'flowcharts, sequence diagrams, xychart-beta bar or line charts (name each series for the legend: line "east" [..]), pie charts and gantt schedules.',
  'When a reply carries a numeric series or a flow that is easier to see than read, add a small diagram or chart with short labels, not a second picture of what a figure already shows.',
  'Skip diagrams and pictures for short or simple answers.',
  'Put any command or snippet the user may run or copy in a fenced block with a language tag, never inline code: fenced blocks get a copy button, inline code does not.',
  'Write file paths in full, as ~/… or absolute paths and outside inline code, so they open on click.',
].join(' ')

export const showcaseText = (themes: readonly string[]): string => `
# prismantis

Colored markdown for Claude Code replies: **bold**, *italic*, ~~struck~~, \`inline code\`, a [link](https://github.com/NahumLitvin/prismantis) and a bare URL https://github.com/NahumLitvin/prismantis/issues, both clickable, numbers like 99.9% and 250ms, paths like ~/src/app.ts.

Paths like ~/src/app.ts, ./README.md and /tmp/app.ts open on click in a terminal that draws hyperlinks, and so does a local link that shows its own path, like [/tmp/notes.md](file:///tmp/notes.md), while slash commands like /config stay text. A local link with any other name, like [notes](file:///tmp/notes.md), draws as its name and target, so it cannot hide where a click goes.

Paths written without ./, like docs/guide/ or src/app.ts:42, and Windows paths like C:\\work\\plan.md link too, once a check finds them on disk; prose like and/or stays text.

Programs and launchers stay plain text, so a click never runs one: ./install.sh, ~/Desktop/setup.command and /Applications/Calculator.app keep the path color without a link.

Code-shaped prose stays as written: f(*args, **kwargs), a link with parentheses [Foo_(bar)](https://en.wikipedia.org/wiki/Foo_(bar)), a file link [\`render.tsx\`](https://github.com/NahumLitvin/prismantis/blob/main/hooks/render.tsx) and **bold with *italic* inside**.

## Commands

| Command | Does |
|---------|------|
| \`/prismantis\` | This screen |
| \`/prismantis theme <name>\` | Switch theme on the spot (\`/prismantis <name>\` works too), \`random\` for a new dark one now and each time the mod loads |
| \`/prismantis copy\` | Copy the last reply, or \`copy code\` for its last code block |
| \`/prismantis setup\` | Pick a theme and how tables, tasks, headings, copy buttons, prompts, times, tool rows, tool output, diffs, subagent and session rows, message text, pie charts, refused hand-off blocks, hand-off reminders, step titles and place names look, from drawn samples |
| \`/${NOTES_SHOWN} [version]\` | Claude Code's release notes grouped by subject, what matters to you first: Added entries and those naming your \`notesTerms\` or \`notesPlatforms\` lead each group and stay shown when a group shows only its key entries, a [?] asks Claude to explain an entry, the magnifier at the right of both navigation lines asks Claude what in the versions shown matters for your setup, unused platforms fold at the bottom |
| \`/config\` | Edit any option |

> [!NOTE]
> ${themes.length} themes ship with it. \`mono\` uses no color, only bold and dim.

### Pick a theme

\`\`\`bash
/prismantis theme nord
/prismantis theme github-light
/prismantis theme random
\`\`\`

1. Dark: ${themes.filter(t => RANDOM_THEMES.includes(t)).join(', ')}
2. Light: ${themes.filter(t => /latte|light|dawn/.test(t)).join(', ')}
3. Plain
   - mono

> [!TIP]
> Any color slot beats the theme. Set \`headingColor\` or \`numberColor\` to a hex value in \`/config\`.

## Everything it draws

### Copy tables

Use \`⧉ md\` for Markdown, \`⧉ art\` for chat, or \`⧉ html\` for a formatted table. \`⧉ html\` shows in a local macOS, Linux or Windows terminal and writes HTML and tab-separated plain text together; Linux needs CopyQ running. Pasted into Slack it makes a native table; Slack keeps cell text but drops bold, links and alignment. If that fails, it copies the plain text alone. Set \`copyButtonStyle\` to \`hover\` in \`/config\` and each block shows a dim ⧉ instead: point at it for its buttons.

| Item | Quantity[^count] | Status |
|:-----|---------:|:------:|
| **Apples** | 3 | *Ready* |
| Oranges | 5 | Pending |

### Alerts

> [!IMPORTANT]
> After updating the plugin, open sessions need \`/reload\`.

> [!WARNING]
> Terminals that copy on select (Warp) can turn a click on a copy button into a selection. Use the keyboard shortcut.
> Selecting a typeset formula copies blank cells. Its copy button copies the LaTeX.

> [!CAUTION]
> Claude Code refuses trees over 20000 nodes. A code block past about 500 highlighted lines falls back to plain text.

### Task lists

- [x] Parse the reply
- [x] Draw it
  - [x] Tables and code
  - [ ] Diagrams on the desktop app
- [ ] Ship the next release

### Your prompts

Scroll up: what you typed draws in a bubble. \`promptStyle\` switches to \`wide\`, \`bar\`, \`chevron\` or \`off\` in \`/config\`. Set \`clock\` to \`24h\` or \`12h\` and each prompt shows when you sent it, and each turn's last line when it finished. A paste of 4 lines or more draws in a double frame of its own, folded to one button that opens it as highlighted code. A prompt past \`promptFold\` screen lines shows its first lines and a \`+N more lines\` button, and Claude's texts fold the whole blocks between their first \`replyFold\` and last \`replyFoldTail\` lines behind the same button, so a text that is one long block stays whole. Neither fold hides fewer than 10 lines: a text just past the limit draws whole.

### Tool rows

Tool calls draw as one line, dimmed on the right by default, and the file each one read or edited opens on click in a terminal that draws hyperlinks. Set \`toolStyle\` in \`/config\` to \`chat\`, \`tree-dim\`, \`tree-bold\` or \`classic\`. \`toolOutput: quiet\` in \`/config\` hides what Claude only read and says in plain words what each call did: \`Read src/app.ts lines 1–40\`, \`Searched src/ for "TODO"\`.

With \`toolStyle: chat\`, messages between Claude and its subagents draw as \`to subagent: <type>\` and \`from subagent: <type>\` rows in \`agentColor\`, the type as a badge in the color its agent definition sets, and messages to and from another Claude session as \`to session: <name>\` and \`from session: <name>\` rows in \`sessionColor\`. Click a row to read the whole message under it; \`agentTint\` and \`sessionTint\` set how much of a row is colored, \`talkMessageColor\` the message's own text, \`talkPreview\` whether its first line shows after the name.

Each edit draws as a diff card headed \`+N −M\`: code highlighted in the file's language, added and removed lines on a tint of the theme's own green and red with the changed words in a deeper tint, kept readable in every theme, long lines wrapped, the first 20 lines and a \`+K more lines\` button that opens the rest, as does a click anywhere on the card; a diff under 30 lines shows whole. Files a shell command changes (\`sed -i\`, a script) get the same card, one per file, headed by its path. Set \`diffStyle\` in \`/config\` for the look: \`card\`, \`full\`, \`marks\` or \`bar\`.

A file Write creates shows its first 10 lines as numbered code in the theme's colors with no diff marks, and a click on it or on \`+K more lines\` opens the rest. A file an Edit or a shell command creates shows its first 10 lines as added lines under \`Created\`. A new file under 20 lines shows whole. A file a shell command removes is one \`Deleted\` line that opens to its removed lines on a click, and a file moved unchanged is one \`Renamed old → new\` line.

### Compaction

On every compaction of the main session (\`/compact\` with or without instructions, an automatic one, or one a plugin starts), prismantis tells the summarizer what the next session needs: the goal, each step's status, the next step and whether you agreed to it, decisions and failed approaches. Your own typed messages stay word for word after the summary, newest first, up to about 2000 tokens, with pasted blocks cut and replies under three words skipped; a dim \`⚲ prismantis keeps N of your messages across this compaction\` line with a \`show\` button marks them. After a \`/compact\` you typed, Claude checks the summary against git and the plan file, then asks you how to continue. Set \`compaction\` to \`false\` in \`/config\` to leave compaction to Claude Code.

### Hand-off cards

What Claude hands you to run draws as a card: Claude calls the \`handoff\` tool for a Claude Code input or a terminal command, and a \`handoff\` block (\`CLAUDE:\` for the Claude Code prompt, \`CMD:\` for a terminal) draws the same way. Each command sits under its badge after a dim ❯ or $, highlighted; a tool's card adds why, expect, error and warn lines, while a block's notes draw as written, \`# expect:\` labelled. Longer details fold under show details, and a command past \`handoffFold\` screen lines folds under show full command. Each entry has a copy icon and ? (asks Claude to explain it), and a slash command for this session also gets a ▷ that runs it, a ✓ or ✗ to its left saying whether it ran (a command prismantis answers, such as /prismantis demo, goes into an empty prompt box instead, marked once you send it); a card of several commands has ⧉ all. The badge and the frame take the kind's colour: a Claude Code input the Claude orange, a terminal command the heading 1 colour; a card of one kind has its frame in that colour, a card mixing kinds keeps the dim frame, and a one-command card that opens a place has a bold frame. Entries keep the order written; a reply's blocks gather into one card at its end, a tool's card draws where Claude called it, in the reply text's column and as wide as that text, and a block with a problem is not drawn as a card (a \`CLAUDE:\` entry must be one line starting with /: \`CLAUDE: ! xdg-open x.pdf\` is a shell command, which goes in a \`CMD:\` entry). Every hand-off command you have not yet run from its card (▷, ▷ pane, tab, window, bg or a custom run: the press closes it, except for a command prismantis answers, whose row closes once you send it from the prompt box, unless a terminal run fails, see below, and a resumed session keeps it closed) or copied waits in the band above the prompt, with the answers Claude marked for the paragraphs you ended with ?? (why?? or ？？, the whole paragraph is the question and the band shows its first sentence; a plain ? or a ?? mid-paragraph is not tracked; a prompt a plugin such as nod sends as your own words counts as typed, and a trial band's note or comment sent here or to another session is tracked there too; the ? before an answer in the transcript puts a line about it in the prompt) and each test set you have not answered, as one row (its steps get no rows of their own): its glyph in its card's colour, with a jump to it in the transcript (fullscreen only), a press on an unanswered question's row putting a reminder and the question again with ?? at the head of your prompt, so the next answer is tracked, a × to dismiss it (a jump keeps the row), and close all to dismiss every row at once, which one ↺ brings back together; rows come newest first, each with the time since Claude handed it at its right end (\`openItemsTime\` puts it before the text, or shows the time of day or both), and what does not fit folds under one [ +N older ] chip at the bottom that shows the older items on a press; Claude retires an item that no longer applies. A reply that names a slash command of this session outside a card (/compact in its text or in inline code, or at the start of a line in a code block) gets one prismantis reminder when it ends: hand it over with the handoff tool now, or, if it was only mentioned, ignore the reminder (for /compact it adds: write after the command what the summary must keep); a command the same reply handed over counts as given (through the handoff tool, a claude step of the steps tool or a \`CLAUDE:\` entry of a handoff block), and a path such as /tmp/x and the reply to the reminder are never checked. A reply whose handoff block has a problem gets the reminder too, in that same reminder: it names each problem and asks Claude to hand those entries over again, fixed. The reminder shows as one folded line under the reply, ◈ ▸ prismantis reminder: fix its handoff block, and a click on it opens the exact words Claude got; Claude reads them inside the same reply and fixes it there, with no prompt row. \`handoffReminder\` gives Claude the words beside your next message instead, or sends them as a prompt in prismantis's name, \`handoffReminderFold\` changes the folded line, and \`/prismantis setup reminders\` draws each. Turn it off with \`handoff\` in \`/config\`; \`handoffLayout\`, \`handoffIndent\`, \`handoffPrompt\`, \`handoffHighlight\`, \`handoffBand\` and \`handoffRefused\` change the look. A click on the reply icon left of any reply pins it: the icon turns into a 󰐃 pin in the heading 4 colour, and the band gets a 󰐃 row reading the reply's first line that jumps back to it; a second click on the icon, or the row's ×, unpins it. A command on a card Claude draws with the handoff tool pins the same way (a handoff block, such as the card below, has no pin), from the 󰐃 after its copy icon: its band row then ends with a 󰐃 and stays when you run or copy the command and jumps back to its card; the pin again unpins it, and the row's × unpins it and closes it.

A block with a problem folds to one red line counting its problems, with a show button that opens the red lines saying what's wrong and the block as code, and hide closes it again; \`handoffRefused\` puts the first problem or the entries not drawn on that line instead, or always draws it whole, and \`/prismantis setup refused\` draws each.

A terminal command has a run button for each runner switched on: ▷ pane types it into an idle WezTerm shell on the left of Claude Code or splits a new pane (\`handoffRunPane\`), ▷ tab (\`handoffRunTab\`), ▷ window opens your default terminal (\`handoffRunWindow\`), ▷ bg runs it with no terminal, so a command that asks for input, such as sudo's password, fails in the card and needs ▷ pane (\`handoffRunBackground\`), and \`handoffRunCommand\` adds a button of your own, named by \`handoffRunName\`. A press runs the command as if you had pasted it, outside Claude Code's sandbox. The button pressed last turns purple, which says where the run ran (\`handoffRunPlaceMark\`), and a ✓ or ✗ to its left says how it ended. While it runs, ↗ goes to its pane or tab and ■ stops a bg run. Under the command a status line reads \`✓ exit 0 · 0.4 s · ended at 18:28\` (\`handoffRunLine\`, \`handoffRunStatus\`). A bg run's last 3 output lines draw on a background of their own, numbered (\`handoffRunLook\`, \`handoffRunFill\`, \`handoffRunNumbers\`); a dim \`⋯ N more\` at the end, or a click in the box, shows its kept output, the last 200 lines (\`handoffRunMore\`, \`handoffRunClick\`). ↧ band moves the output above the prompt, at most 10 rows, with the open items under it, ↦ pane into a side pane and ↥ card, or the × at the end of the run's line in the band, back (\`handoffRunMoves\`, \`handoffRunMoveGlyphs\`, \`handoffRunMoveWords\`, \`handoffRunPaneClose\`). A terminal command that fails keeps its row in the band above the prompt with a failure mark in place of its $, and Claude gets a report with the command, its exit code and the last lines of a bg run's output, sent when Claude is idle; a later run that succeeds closes the row (\`handoffRunFailed\` close closes it at the press, however the run ends). Press ▷ bg on the echo below to see it.

Every card says where it happens, in its badge line: this session, or a place by the name a card gave it when it opened it (Shell #1, Session #2), each place in a color of its own, never a color a kind uses; \`placeStyle\` underlines the name, puts it on a chip or a tinted chip, or draws it in bold, and \`/prismantis setup places\` draws each. When you have more than one thing to do yourself, or anything in another place, such as a test to run by hand, Claude calls the \`steps\` tool: numbered step cards under the set's title (2.1, 2.2), each a Claude Code input, a terminal command, text to type, an action, a check or a question back to Claude. Each step has a ○ under its number: a click marks it ✓ done, again ✗ failed, again not done; a + beside it, in its card's color, marks a step that opens a new place. A check is a card in the added color; an action that opens a place is an Open card, one row reading Open, the action and the place, in a bold frame in the code flag color. The ✎ at the card's top-right, or marking the step ✗, puts \`Problem with step 2.3 of Test #2 (Claude Command in Session #2): \` at the head of your prompt to describe the problem, your draft kept after it; \`stepsProblem\` moves the ✎ and \`stepsMarkerWidth\` sets how many cells both marks take; \`/prismantis setup problems\` and \`/prismantis setup marks\` draw each. A command step is the same card as a hand-off. The tools refuse a place nothing opened, a vague name such as another session, and a terminal command in this session. A question's answers put \`2.7: folder present\` in your prompt on a click. \`stepsTitle\` draws the title as a strip in the color of a ## heading, a softer tinted strip, or a rule; \`/prismantis setup steps\` draws each.

\`\`\`handoff
CMD: echo "hello from prismantis"
  # a safe command to try the run buttons on

CMD: sudo apt install gum
  # installs gum system-wide
  # expect: gum --version prints a version

CLAUDE: /reload-plugins
  # loads the plugins changed on disk
\`\`\`

### Draft cards

Text you send on yourself goes in a \`draft\` block, titled by its kind: \`prompt\` (for another session), \`email\`, \`message\` or \`comment\`. The body draws as markdown; the copy icon at the top right copies it exactly as written, and an email's subject has its own icon. Turn it off with \`drafts\` in \`/config\`.

\`\`\`draft
kind: email
to: Alice
subject: Thursday's meeting
---
Hi Alice,

The meeting moves to **Thursday at 10**. The agenda is unchanged.
\`\`\`

### Quotes and rules

> A quote keeps its text when you copy it, without the \`> \` markers.
>
> It keeps its paragraphs and lists too:
> - **bold** and \`inline code\` stay styled
> - each item gets its own row
>
> > A nested quote draws inside the bar.

<summary>
A line that holds only a tag draws dim, so wrapper tags show the reply's structure.
</summary>

---

### Code

\`\`\`json
{ "theme": "dracula", "headingStyle": "banner", "mermaid": true }
\`\`\`

Blocks of 10 lines or more get line numbers. Past 30 lines they fold to the first 20 and a \`+M more lines\` button, \`show less\` folds them back; \`⧉ copy\` still copies the whole block.

\`\`\`ts
type Item = { name: string; price: number; qty: number }

const basket: Item[] = [
  { name: 'apples', price: 1.2, qty: 3 },
  { name: 'oranges', price: 0.8, qty: 5 },
  { name: 'pears', price: 1.5, qty: 2 },
  { name: 'plums', price: 2.1, qty: 4 },
  { name: 'grapes', price: 3.4, qty: 1 },
  { name: 'lemons', price: 0.6, qty: 6 },
  { name: 'melons', price: 4.0, qty: 1 },
  { name: 'cherries', price: 5.5, qty: 2 },
  { name: 'figs', price: 2.8, qty: 3 },
  { name: 'limes', price: 0.5, qty: 8 },
  { name: 'peaches', price: 1.9, qty: 4 },
  { name: 'kiwis', price: 0.9, qty: 6 },
]

const total = (items: Item[]): number =>
  items.reduce((sum, item) => sum + item.price * item.qty, 0)

const cheapest = (items: Item[]): Item | undefined =>
  [...items].sort((a, b) => a.price - b.price)[0]

const byName = (items: Item[]): Item[] =>
  [...items].sort((a, b) => a.name.localeCompare(b.name))

const receipt = (items: Item[]): string[] =>
  byName(items).map(item => \`\${item.name.padEnd(10)} \${item.qty} x \${item.price.toFixed(2)}\`)

console.log(receipt(basket).join('\\n'))
console.log('total', total(basket).toFixed(2))
console.log('cheapest', cheapest(basket)?.name)
\`\`\`

#### Math

$$
\\int_0^\\infty e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}
$$

#### Images

In kitty and Ghostty a PNG on a line of its own draws as a picture: a local path, \`~/\`, \`file://\` or a \`data:\` URL. Web images stay links, prismantis downloads nothing. Other terminals show the alt text in link color.

![prism band](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAUAAAAAoCAIAAAAAIrR+AAACdElEQVR42u3TewcQBgAA8ZNkkkySJEmSJJOWrW3t/cyWJJlMkmQmSZIkSSaTJEmSJEmStLS0trX3smVLkiRJkiTJZCZJdrNvsP0xNu73Fc4hOBAfwyH4OA7HkTgax+J4nIiTcQpOw+k4A1/EV/FNfBtn41x8F9/DhbgY38eluBxX4mpci+vxQ/wIN+NW3I47cTfuxf14EA/jUTyOJ/EUfo3f44/4M57DC3gJr+A1vIG38A7+ir/hfXyIf/BIHsjvck/uym25KdflqlyWi3JezsoZOS3fyVfyuZyQY3JEDskB2Sd7ZJfskG2yRTbJRtkg62SNrJIVskw+kCWySBbIfJknc2SWzJQ35BV5QZ6Vp2SqPCGTZIKMkzEySkbIMBkqg2WQDPgrwAAchINxKA7DETgKx+A4nICT8Amcik/hM/g8voyv40ychXNwHs7HBbgIl+AHuAxX4Cpcg+twA27ETbgFt+EO3IV7cB8ewEN4BI/hCfwMv8Rv8TSewbN4Hi/iZbyK1/Em3sa7eA9/xwf4iD/kodyX3+RXuSO35IZckytySS7IOflFfpIf5Bs5JSfluByVw3JQ9ste2S07Zbtslc3ykXwo62WtrJaVslyWyvuyWBbKe/KuzJXZ8o68Ja/JSzJDpss0mSKTZaKMl7EyWkbKcHlchshjMvDvHvAkPo3P/TsHfIyf4Kf4xT88YABJ/rcaOGngJA2cpIGTBk7SwEkaOEkDJw2cpIGTNHDSwEkaOEkDJ2ngpIGTNHCSBk7SwEkDJ2ngJA2cNHCSBk7SwEkaOGngJA2cpIGTNHDSwEkaOEkDJw2cpIGTNHCSBk4aOMl/yZ8SRd1gPq93WQAAAABJRU5ErkJggg==)

#### Footnotes

Latency fell to 120ms[^lat] after the cache change[^cache].

Click a mark to see its note. Point at a note to light the marks that cite it. Both need Claude Code 2.1.295 or later.

[^count]: Counted at close.
[^lat]: Median of 50 runs.
[^cache]: Entries expire after 10m.

#### Diagrams

\`\`\`mermaid
flowchart LR
    R["<i>Reply</i>"] --> P["<b>Parse</b>"]
    P --> D["<u>Draw</u>"]
    D --> S["<s>Screen</s>"]
\`\`\`

\`\`\`mermaid
sequenceDiagram
    participant U as You
    participant C as Claude
    participant P as prismantis
    U->>C: prompt
    C->>P: markdown
    P-->>U: colored reply
\`\`\`

\`\`\`mermaid
xychart-beta
    title "Color options per group"
    x-axis [text, head, num, code, diag]
    y-axis "options" 0 --> 8
    bar [7, 3, 2, 6, 2]
\`\`\`

Name each series and the legend says which line is which:

\`\`\`mermaid
xychart-beta
    title "Replies per hour"
    x-axis [09, 10, 11, 12, 13]
    y-axis 0 --> 40
    line "east" [30, 34, 22, 26, 31]
    line "west" [12, 18, 25, 20, 14]
\`\`\`

A pie draws round with a legend. Set \`pieStyle\` to \`bars\` in \`/config\` for one bar per slice:

\`\`\`mermaid
pie showData title Time per reply stage
    "Parse" : 3
    "Draw" : 9
    "Paint" : 5
\`\`\`

\`\`\`mermaid
gantt
    title Release week
    dateFormat YYYY-MM-DD
    section Build
    Parser   :p, 2026-10-05, 2d
    Renderer :r, after p, 3d
    section Ship
    Review   :after r, 2d
    Release  :milestone, 2026-10-12, 0d
\`\`\`

A diagram wider than the terminal stays source, with a dim line saying why:

\`\`\`mermaid
flowchart TD
    Q[Queue] --> W1[Worker 1] & W2[Worker 2] & W3[Worker 3] & W4[Worker 4] & W5[Worker 5] & W6[Worker 6] & W7[Worker 7] & W8[Worker 8] & W9[Worker 9] & W10[Worker 10] & W11[Worker 11] & W12[Worker 12] & W13[Worker 13] & W14[Worker 14] & W15[Worker 15] & W16[Worker 16]
\`\`\`

A figure draws as written, its markup colored by role:

\`\`\`figure
{dim:timeout at 10 s, handler books at 12 s, retry books again}
          {note:0 s}           {note:10 s}  {note:12 s}              {note:later}
          {accent:▏─────────────▏─────▏─────────────────▏}
Provider  {accent:██████████████}{warn:✗} timeout               {accent:█} retry
Handler   {ok:████████████████████} 200, nobody waits
Bookings  0                   {ok:1}                 {warn:2 twice}
\`\`\`

A box whose rows slip off its frame is lined up with its corner:

\`\`\`figure
{accent:┌─ queue ──────────┐}
{accent:│} {ok:● worker 1} {accent:│}
{accent:│} {warn:▲ worker 2 slow}      {accent:│}
{accent:└──────────────────┘}
\`\`\`
`

export const helpText = (themes: readonly string[]): string => `
## Commands

| Command | Does |
|---------|------|
| \`/prismantis theme <name>\` | Switch theme on the spot (\`/prismantis <name>\` works too), \`random\` for a new dark one now and each time the mod loads |
| \`/prismantis copy\` | Copy the last reply, or \`copy code\` for its last code block |
| \`/prismantis setup\` | Pick a theme and how tables, tasks, headings, copy buttons, prompts, times, tool rows, tool output, diffs, subagent and session rows, message text, pie charts, refused hand-off blocks, hand-off reminders, step titles and place names look, from drawn samples |
| \`/prismantis demo\` | Full showcase, every element and diagram, plus a section in your language (Korean so far, or \`demo ko\`) |
| \`/prismantis demo-rtl\` | Hebrew right-to-left showcase |
| \`/prismantis diffs\` | Ten diff card looks one under the other, each with the options that give it |
| \`/${NOTES_SHOWN} [version]\` | Claude Code's release notes grouped by subject, with no version, the ones since the newest it has shown you; \`pick\` to choose one; the magnifier at the right of both navigation lines asks Claude what in the versions shown matters for your setup |

### ${themes.length} themes

- Dark: ${themes.filter(t => RANDOM_THEMES.includes(t)).join(', ')}
- Light: ${themes.filter(t => /latte|light|dawn/.test(t)).join(', ')}
- Plain: mono, no color, only bold and dim

Docs and issues: https://github.com/NahumLitvin/prismantis

> [!TIP]
> Any color slot beats the theme. Set \`headingColor\` or \`numberColor\` to a hex value in \`/config\`.

End a paragraph with ?? (in a prompt or a trial band's note) and the band above the prompt keeps Claude's answer to it; the commands Claude hands you and each test set wait there too, one row each. A click on the reply icon left of a reply, or on the pin of a command card, pins it to that band, to jump back to it later.

### Task lists

- [x] Tables, diagrams and charts drawn in the terminal
- [x] Copy tables as Markdown, art or HTML (macOS/Linux)
- [ ] Pick a \`taskStyle\` in \`/config\`: checks, ticks, box or progress

\`\`\`mermaid
flowchart LR
    R[Reply] --> P[Parse]
    P --> D[Draw]
    D --> S[Screen]
\`\`\`

\`\`\`mermaid
xychart-beta
    title "Color options per group"
    x-axis [text, head, num, code, diag]
    y-axis "options" 0 --> 8
    bar [7, 3, 2, 6, 2]
\`\`\`

> [!CAUTION]
> Claude Code refuses trees over 20000 nodes. A code block past about 500 highlighted lines falls back to plain text.
`

export const rtlShowcaseText = (): string => `
# עברית מימין לשמאל

**שלום חברים**, זו הדגמה של עברית עם מונחים באנגלית כמו \`kubectl\`, מספרים כמו 99.9% ו-250ms, נתיב כמו ~/src/app.ts וגם [קישור](https://github.com/NahumLitvin/prismantis).

## רשימות

- פרוסים בשני אזורים (us-east ו-eu-west)
- Python מתאים גם לסקריפטים קצרים
- מחליפים ערכת נושא עם \`/prismantis theme nord\`

1. מתקינים את התוסף
2. שואלים שאלה בעברית

> עברית נקראת מימין לשמאל, גם בטרמינל בלי תמיכה בכיווניות

> [!TIP]
> כל ערכת נושא עובדת גם בעברית

| שירות | אזור | גרסה |
| :--- | :--- | ---: |
| שער | us-east | 2.14.0 |
| חיוב | eu-west | 1.8.3 |

\`\`\`bash
ls -la # רשימת הקבצים בתיקייה
\`\`\`

\`\`\`text
טיוטה להודעה: הגרסה עלתה ב-14:20
\`\`\`

\`\`\`mermaid
flowchart LR
  A[בקשה חדשה] --> B{האם יש cache?}
  B -->|כן| C[מחזירים מה-cache]
  B -->|לא| D[פונים לשרת]
\`\`\`
`

export const ISSUE_HINT = 'If the user says prismantis drew something wrong, offer (ask first) a minimal repro issue at https://github.com/NahumLitvin/prismantis/issues.'
const KOREAN_SHOWCASE = `
## 한국어

**안녕하세요**, prismantis는 한국어 답변도 그대로 보여 줍니다. \`kubectl\` 같은 영문 명령어, 숫자 99.9%와 250ms, 경로 ~/src/app.ts도 함께 표시됩니다.

- 서울 리전과 도쿄 리전에 배포
- \`/prismantis theme nord\`로 테마 변경

| 서비스 | 리전 | 버전 |
| :--- | :--- | ---: |
| 게이트웨이 | ap-northeast-2 | 2.14.0 |
| 결제 | ap-northeast-1 | 1.8.3 |

\`\`\`figure
{accent:┌─ 빌드 ─────────────┐}
{accent:│} 이미지 생성 완료   {accent:│}
{accent:│} {ok:✓ 테스트 통과}      {accent:│}
{accent:│} {warn:▲ 배포 대기}        {accent:│}
{accent:└────────────────────┘}
\`\`\`

\`\`\`mermaid
flowchart LR
  A[새 요청] --> B{캐시 있음?}
  B -->|예| C[캐시에서 반환]
  B -->|아니오| D[서버 호출]
\`\`\`
`

export const languageShowcase = (lang: string): string => (/^ko/i.test(lang) ? KOREAN_SHOWCASE : '')

export type SetupStep = { name: string; key: 'theme' | 'tableStyle' | 'taskStyle' | 'headingStyle' | 'copyButtonStyle' | 'promptStyle' | 'clock' | 'toolStyle' | 'toolOutput' | 'diffStyle' | 'agentTint' | 'sessionTint' | 'talkMessageColor' | 'pieStyle' | 'handoffLayout' | 'handoffRefused' | 'handoffReminder' | 'handoffReminderFold' | 'stepsTitle' | 'stepsProblem' | 'stepsMarkerWidth' | 'placeStyle'; title: string; note: string; options: readonly string[]; sample: string }

export const setupValueOf = (style: Style, key: Exclude<SetupStep['key'], 'theme'>): string => (key === 'handoffLayout' ? style.handoffCard.layout : String(style[key]))

export const REFUSED_SAMPLE = ['```handoff', 'CLAUDE: ! xdg-open ~/papers/notes.pdf', '  # opens the notes', '```'].join('\n')

export const setupSteps = (themes: readonly string[]): SetupStep[] => [
  { name: 'theme', key: 'theme', title: 'Theme', note: 'Each theme draws the same line. `random` picks a new dark one each time the mod loads.', options: themes, sample: '**Bold**, `inline code`, 250ms and ~/src/app.ts.' },
  { name: 'tables', key: 'tableStyle', title: 'Tables', note: 'How markdown tables draw.', options: ['box', 'rules', 'grid', 'minimal'], sample: '| Item | Qty |\n|:-----|----:|\n| Apples | 3 |\n| Pears | 5 |' },
  { name: 'tasks', key: 'taskStyle', title: 'Tasks', note: 'How `- [ ]` and `- [x]` items draw.', options: ['checks', 'ticks', 'box', 'progress'], sample: '- [x] Parse the reply\n- [x] Draw it\n- [ ] Ship it' },
  { name: 'headings', key: 'headingStyle', title: 'Headings', note: 'How `#` and `##` headings draw. Terminals have one font size, so headings stand out through style and color.', options: ['banner', 'bold', 'underline', 'uppercase'], sample: '# Release notes\n\n## Fixes\n\nTables keep their width.' },
  { name: 'copy', key: 'copyButtonStyle', title: 'Copy buttons', note: 'Where the copy buttons on tables, code, diagrams and replies sit. `inline` shows them beside or above each block. `hover` puts a dim ⧉ beside each block instead and shows its buttons only while the pointer is on that ⧉, so they take no line; ctrl+x tab does not reach a hidden one, and the mobile app draws them inline. Needs `copyButtons` on.', options: ['inline', 'hover'], sample: '' },
  { name: 'prompts', key: 'promptStyle', title: 'Your prompts', note: 'How what you type draws in the transcript. `off` keeps Claude Code\'s own look.', options: ['bubble', 'wide', 'bar', 'chevron', 'off'], sample: '' },
  { name: 'clock', key: 'clock', title: 'Times', note: 'Whether your prompts show when you sent them and the line that closes each turn when it finished. A time from another day gets its date.', options: ['off', '24h', '12h'], sample: '' },
  { name: 'tools', key: 'toolStyle', title: 'Tool rows', note: 'How tool rows sit next to Claude\'s sentences. Sharing sessions as screenshots? `chat` and `tree-dim` draw tool rows in dim gray, the first thing to blur when an image gets resized, so pick `tree-bold` or `classic`.', options: ['chat', 'tree-dim', 'tree-bold', 'classic'], sample: '' },
  { name: 'output', key: 'toolOutput', title: 'Tool output', note: 'How much of a tool call shows. `full` keeps Claude Code\'s own results under each row. `quiet` names a shell call by what it does and shows a failure\'s last real line instead of its whole output; it also shows reads, searches and listings as their row only and drops approval lines. Edits keep their diff either way. Needs `toolRows` on.', options: ['full', 'quiet'], sample: '' },
  { name: 'diffs', key: 'diffStyle', title: 'Diffs', note: 'How an edit or a new file draws under its row. `card` frames the lines in a rounded box, `full` drops the box and tints each changed line across the width, `marks` drops the tint and colors only the `+` and `−` marks, `bar` puts a colored `▌` before each changed line. Every look highlights the code and the words that changed. Needs `toolRows` on.', options: ['card', 'full', 'marks', 'bar'], sample: '' },
  { name: 'agents', key: 'agentTint', title: 'Subagent rows', note: 'How much of a subagent row draws in `agentColor`: an Agent call, a message to or from one of this session\'s subagents (`to subagent:`, `from subagent:`), its finished notice. `row` colors the glyph and the text, `icon` the glyph alone, `none` neither. Needs `toolStyle` chat.', options: ['row', 'icon', 'none'], sample: '' },
  { name: 'sessions', key: 'sessionTint', title: 'Session rows', note: 'How much of a row of a message to or from another Claude session (`to session:`, `from session:`) draws in `sessionColor`. `row` colors the glyph and the text, `icon` the glyph alone, `none` neither. Needs `toolStyle` chat.', options: ['row', 'icon', 'none'], sample: '' },
  { name: 'messages', key: 'talkMessageColor', title: 'Message text', note: 'The color of a message\'s own text on those rows, and of the whole message a click opens under them. `row` draws it in the row\'s color, `plain` in the code text color, the head and the name keeping the row\'s color. Needs `toolStyle` chat.', options: ['row', 'plain'], sample: '' },
  { name: 'pies', key: 'pieStyle', title: 'Pie charts', note: 'How mermaid `pie` charts draw. `round` falls back to bars in ascii mode, with more slices than the theme has distinct colors (mono always) or in a narrow terminal.', options: ['round', 'bars'], sample: '```mermaid\npie title Time per reply stage\n    "Draw" : 9\n    "Paint" : 5\n    "Parse" : 3\n```' },
  { name: 'handoffs', key: 'handoffLayout', title: 'Hand-off cards', note: 'Where the Claude Command or Terminal badge sits in the card Claude draws when you must run something yourself. `stacked` puts it on its own line, each command indented `handoffIndent` columns under it; `column` puts it beside each command.', options: ['stacked', 'column'], sample: '' },
  { name: 'refused', key: 'handoffRefused', title: 'Refused hand-off blocks', note: 'How a `handoff` block with a problem draws in a reply, since it is not drawn as a card. `count` is one red line with the number of problems, `problem` one red line holding the first problem, `entries` one red line naming the `CLAUDE:` and `CMD:` lines of the block, or the count when it has none; each has a show button that opens the full drawing under it. `full` always draws it whole: a red line per problem, one naming where the format is, then the block as code.', options: ['count', 'full', 'problem', 'entries'], sample: '' },
  { name: 'reminders', key: 'handoffReminder', title: 'Hand-off reminders', note: 'Where the prismantis reminder goes when a reply ends with a `handoff` block it could not draw as a card, or names a slash command instead of handing it over. `inline` is one folded ◈ line under the reply: prismantis adds a call to its own `remind` tool at the end of the reply, so Claude reads the instructions and fixes its reply in the same turn, with no prompt row. `next` is the same line with no extra turn: Claude reads the instructions beside your next message. `prompt` sends the whole reminder as a prompt in prismantis\'s name, which Claude Code draws as its own row, never folded. The ◈ line opens to the exact words Claude got.', options: ['inline', 'next', 'prompt'], sample: '' },
  { name: 'reminder-fold', key: 'handoffReminderFold', title: 'Hand-off reminder fold', note: 'How the folded ◈ reminder line looks with `handoffReminder` `inline` or `next`. `disclosure` names what to fix and opens on a click anywhere on it, `button` has a show button, `preview` starts the instructions themselves, cut at the edge.', options: ['disclosure', 'button', 'preview'], sample: '' },
  { name: 'steps', key: 'stepsTitle', title: 'Step titles', note: 'How the title of a set of steps draws above its numbered cards, when Claude hands you things to do in order, such as a test to run by hand. `strip` is a full-width band in the color of a ## heading with the title on it; `tint` a softer band, the heading color tinted into the background, the title in that color; `rule` the title followed by a thin rule.', options: ['strip', 'tint', 'rule'], sample: '' },
  { name: 'problems', key: 'stepsProblem', title: 'Step problem button', note: 'Where the ✎ of a step card goes. A click on it, or marking the step ✗, puts a line naming the step, its set, kind and place at the head of your prompt, so you can say what went wrong with it. `corner` puts it at the card\'s top-right, beside its ? and copy icons; `beside` right of the step\'s ○; `under` on the line under the ○; `onFail` right of the ○, only once the step is marked ✗.', options: ['corner', 'beside', 'under', 'onFail'], sample: '' },
  { name: 'marks', key: 'stepsMarkerWidth', title: 'Step marks', note: 'How many cells the click target of a step\'s ○ and ✎ takes. `two` is the glyph and one clickable cell after it, `three` the glyph with a clickable cell on each side, `one` the glyph alone. The step number column is as narrow as the marks allow.', options: ['two', 'three', 'one'], sample: '' },
  { name: 'places', key: 'placeStyle', title: 'Place names', note: 'How hand-off and step cards draw the name of the place where something happens, such as this session, Shell #1 or Session #2, each place in a color of its own. `underline` is the name in its color, underlined; `chip` the name on its color, in readable ink; `tint` the name in its color, on that color tinted into the background; `text` the name in bold, in its color.', options: ['underline', 'chip', 'tint', 'text'], sample: '' },
]

export type SetupParts = { head: string; options: { value: string; text: string }[]; tail: string }

export const setupParts = (themes: readonly string[], at: number): SetupParts => {
  const steps = setupSteps(themes)
  const step = steps[at]!
  const next = steps[at + 1]
  return {
    head: `## Setup ${at + 1}/${steps.length}: ${step.title}\n\n${step.note}`,
    options: step.options.map((value, i) => ({ value, text: `### ${i + 1}. ${value}${step.key === 'theme' && value !== 'mono' && !RANDOM_THEMES.includes(value) ? ' (for a light terminal)' : ''}${step.sample ? `\n\n${step.sample}` : ''}` })),
    tail: `Pick with \`/prismantis setup ${step.name} <number or name>\`${step.key === 'theme' ? ' or `random`' : ''}.${next ? ` Skip with \`/prismantis setup ${next.name}\`.` : ''} Stop any time, \`/prismantis setup\` starts over.`,
  }
}

export const setupText = (parts: SetupParts): string => [parts.head, ...parts.options.map(o => o.text), parts.tail].join('\n\n')

export const THEME_PREVIEW = [
  '#### Release notes',
  '',
  '**Bold**, `inline code`, 250ms and ~/src/app.ts.',
  '',
  '| Service | Status | p95 |',
  '|:--|:--|--:|',
  '| api | healthy | 120ms |',
  '| billing | degraded | 840ms |',
  '',
  '```ts',
  'const total = items.reduce((sum, item) => sum + item.qty, 0)',
  '```',
].join('\n')

export const SETUP_PANE_OPENED = 'Setup opened in a pane: ↑↓ or Tab moves through the styles with a preview, Enter saves it and shows the next step, Esc closes the pane. `/prismantis setup theme` walks the steps here instead.'

export const SETUP_PANE_KEYS = '↑↓ or Tab moves, Enter saves and shows the next step, Esc closes.'

export const SETUP_DONE = 'Setup done. Run `/prismantis setup` again any time, and `/config` has every other option.'

export const findSetup = (themes: readonly string[], text: string): { at: number; before: string; parts: SetupParts } | undefined => {
  for (let at = 0; at < setupSteps(themes).length; at++) {
    const parts = setupParts(themes, at)
    const whole = setupText(parts)
    if (text.endsWith(whole)) return { at, before: text.slice(0, -whole.length).trim(), parts }
  }
  return undefined
}
