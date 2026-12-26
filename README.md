<h1 align="center"><img src="docs/brand/banner.png" alt="prismantis" width="640"></h1>

<p align="center"><em>Sees 16 colors. Your terminal only had 8.</em></p>

<p align="center">
  <a href="https://github.com/NahumLitvin/prismantis/releases"><img src="https://img.shields.io/github/v/release/NahumLitvin/prismantis?style=flat-square&color=cba6f7" alt="Release"></a>
  <a href="https://github.com/NahumLitvin/prismantis/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/NahumLitvin/prismantis/ci.yml?branch=main&style=flat-square&label=ci" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/NahumLitvin/prismantis?style=flat-square&color=cba6f7" alt="License"></a>
  <img src="https://img.shields.io/badge/Claude%20Code-2.1.287%2B-cba6f7?style=flat-square" alt="Claude Code 2.1.287 or later">
  <a href="https://github.com/hesreallyhim/awesome-claude-code"><img src="https://awesome.re/mentioned-badge.svg" alt="Mentioned in Awesome Claude Code"></a>
  <a href="https://statuslin.es/mods/prismantis"><img src="https://img.shields.io/badge/listed%20on-statuslin.es-c96442?style=flat-square" alt="Listed on statuslin.es"></a>
</p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> ·
  <a href="#themes">Themes</a> ·
  <a href="#features">Features</a> ·
  <a href="#configure">Configure</a> ·
  <a href="docs/CHANGELOG.md">Changelog</a>
</p>

![Plain Claude Code replies wiping into prismantis: a table, a bar chart and a mermaid flowchart](docs/tour.gif)

<sub>Same prompt, same model: plain Claude Code, then with prismantis. <a href="https://github.com/user-attachments/assets/7f4744fc-ca52-4ea3-adb3-43467190dc62">▶ Watch the full 44-second tour</a> (tables, charts, diagrams, diffs, callouts, right-to-left text).</sub>

## TL;DR

- Claude Code prints mermaid as source and tool calls as walls of text. prismantis draws them: real charts and flowcharts, typeset LaTeX math in kitty and Ghostty, colored tables and code, and quiet tool rows.
- 16 palettes plus `mono`, and copy buttons on everything.
- Two commands to install, `/plugin` to turn it off. Claude Code's own renderer comes back the moment you do.
- No network calls. It runs a program only when you click `⧉ html` (the clipboard helper) or turn on LaTeX (RaTeX's renderer).

```
/plugin marketplace add NahumLitvin/prismantis
```

```
/plugin install prismantis@prismantis
```

Then run `/prismantis setup` to pick a theme and styles from drawn samples, and `/prismantis demo` for a tour of the main features. In a terminal, setup opens a pane: the arrows or Tab move through the styles of a step with a preview of the one in focus, Enter saves it and shows the next step. Where the session has no terminal, as in the desktop app, it walks the same steps in the transcript.

## Install

Requires Claude Code **2.1.287** or later. Run the two commands above.

To update, run this, then `/reload` in every open session. A session keeps the version it loaded until it reloads.

```bash
claude plugin marketplace update prismantis && claude plugin update prismantis@prismantis
```

To uninstall:

```bash
claude plugin uninstall prismantis@prismantis
```

For LaTeX math, install RaTeX's renderer and set `latex` to `true`; see [LaTeX math](#latex-math). Until then formulas draw as text.

### Codex

prismantis also runs in Codex, with themes for code, tables and diagrams and the same session note. Install, what works today, and the two Codex issues it waits on for parity: [codex/README.md](codex/README.md).

## Features

| Feature | What you get |
| --- | --- |
| [Themes](#themes) | `/prismantis theme <name>` switches on the spot. 17 themes and 20 color slots you can override |
| [Tables](#tables) | colored headers, rules, column alignment, colored numbers, sized to the terminal |
| [Code](#code) | a language header and copy button, Prism highlighting in two dozen languages, shell lines colored like a prompt |
| [Diagrams and charts](#diagrams-and-charts) | flowcharts, sequence, state, class and ER diagrams, bar and line charts, one color per box, participant and bar |
| [Figures](#figures) | ` ```figure ` text pictures drawn as written in the theme's colors, for timelines, layouts and before and after; glyphs and markup checked before they are drawn |
| [LaTeX math](#latex-math) | `$$` and ` ```math ` formulas typeset as images in kitty and Ghostty by [RaTeX](https://github.com/erweixin/RaTeX), text everywhere else |
| [Layout](#layout) | back-to-back tables and diagrams sit side by side and wrap on narrow terminals |
| [Copy buttons](#copy-buttons) | `⧉ md`, `⧉ art` and `⧉ html` on tables, `[ ⧉ copy ]` on code, lists and quotes, `/prismantis copy` without a mouse |
| [Tool rows](#tool-rows) | `Ran gh pr view 12`, `Read ~/src/app.ts`, groups summed up as `Ran 3 commands, read 2 files`, with status dots; `toolOutput: quiet` hides what Claude only read and says in plain words what each call did |
| [Turn footer](#turn-footer) | `✻ Baked for 6m 20s` with the duration in the number color |
| [Release notes](#release-notes) | `/changelog` grouped by subject, your terms and platforms marked, Added entries first, a [?] to ask Claude about an entry, a magnifier to ask what matters for your setup |
| [Slash commands](#slash-commands) | command output (`/cost`, `/context`, plugin commands) gets the same tables and code styling |
| [Diagram hints](#diagram-hints) | a short model-only note on each prompt so Claude reaches for diagrams, charts and figures when they help, and builds explaining replies around the pictures |
| [Text](#text) | bold, italic, strikethrough, inline code, links, versions, durations, percentages and clickable paths in their own colors |
| [Headings, lists, quotes](#headings-lists-quotes) | 4 heading styles, nested lists, task lists, quotes with an accent bar |
| [Your prompts](#your-prompts) | what you type draws in a bubble, an accent bar or a chevron, so you find your turns when you scroll back, and `clock` adds when you sent it and when the turn finished |
| [Right to left](#right-to-left) | Hebrew and Arabic read right to left, with bullets, quote bars and table columns mirrored |
| [Other mods](#other-mods) | `$.prismantis.markdown` draws any markdown the way replies are drawn, for mod authors |

### Themes

![The same reply in all 16 color themes, eleven dark and five light: a tip box, a task list, a flowchart and a bar chart](docs/themes.png)

![Random theme: plain Claude Code on the left, prismantis with theme random on the right](docs/compare/random-theme.png)

Dark: `catppuccin-mocha` (default), `dracula`, `nord`, `tokyo-night`, `gruvbox-dark`, `rose-pine`, `everforest`, `github-dark`, `one-dark`, `solarized-dark`, `neon`.

Light: `catppuccin-latte`, `gruvbox-light`, `rose-pine-dawn`, `github-light`, `solarized-light`.

`mono` drops the palette for bold and dim; alerts keep their colors. Switch with `/prismantis theme nord`, or run `/prismantis` for the help screen with every theme. Every palette is MIT licensed and credited in [THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md).

### Tables

![Tables: plain Claude Code on the left, prismantis on the right](docs/compare/tables.png)

Header cells take the `tableHeader` color, and the default `box` style puts a double line under the header. `tableStyle` picks `box` (the default, every cell boxed), `rules`, `grid` or `minimal`. `:---:` and `---:` alignment is honored, numbers in cells get the number color, and columns shrink to fit the terminal.

### Code

![Code: plain Claude Code on the left, prismantis on the right](docs/compare/code.png)

![Code fold: plain Claude Code on the left, prismantis numbering and folding a 45 line block on the right](docs/compare/code-fold.png)

Each code block gets a header row: the language on the left, a copy button on the right. The code sits indented below with no frame, so selecting it with the mouse copies only the code.

- **Prism** highlights JavaScript, TypeScript, JSX/TSX, Python, Go, Rust, Java, Kotlin, Swift, C, C++, C#, Ruby, JSON, YAML, TOML, SQL, HTML, CSS, Dockerfile, HCL, Lua and diff.
- **Shell** blocks (`bash`, `sh`, `zsh`, `fish`, `powershell`, unlabeled) color the command word, `--flags`, quoted strings and `# comments`, and restart after `|`, `&&` and `;`.

### Diagrams and charts

![Diagrams and charts: plain Claude Code on the left, prismantis on the right](docs/compare/diagrams.png)

![Diagrams and charts: plain Claude Code on the left, prismantis on the right](docs/compare/charts.png)

![Diagram too wide: plain Claude Code on the left, prismantis falling back to the source with a note on the right](docs/compare/fallback-note.png)

Code blocks tagged `mermaid` draw as colored text art:

- flowcharts (`graph LR`, `graph TD`, decisions), sequence, state, class and ER diagrams
- bar and line charts with `xychart-beta`, sized to the terminal width
- `pie` charts as a circle with a colored legend, largest slice first, and `gantt` schedules as bars on a shared date or time axis, starting on a half cell and ending on an eighth so close durations draw apart
- each box and participant gets its own theme color, the same at both ends of a sequence diagram
- bars in a multi-series chart get their own colors; a single-series chart prints each value above its bar and colors the tallest one
- gridlines stay dim, axis numbers use the number color

`pieStyle` picks how a pie draws. `round` falls back to bars in ascii mode, with more slices than the theme has distinct colors (mono always) or in a narrow terminal:

| `round` (default) | `bars` |
|---|---|
| a circle, each slice in its own color, with a legend | one bar per slice, largest first, with its share |
| ![round](docs/pies/round.png) | ![bars](docs/pies/bars.png) |

![A round pie of visitors by referrer with a colored legend, beside a gantt chart of a week of releases on a shared date axis](docs/pies/pie-and-gantt.png)

Diagrams too wide for the window, or over 80 lines, stay as code. `mermaidAscii` swaps box-drawing characters for `+ - |`.

### Figures

Some things read better as a picture than as a diagram: a timeout racing a retry, the layout of a screen, a system before and after a change. Code blocks tagged `figure` draw line by line as written, in the theme's colors:

![A figure drawn by prismantis: a time axis with ticks at 0, 10 and 12 s, the provider bar timing out at 10 s, the handler bar finishing at 12 s, and bookings going from 0 to 1 to 2](docs/figure.png)

<details>
<summary>The markdown Claude wrote for it</summary>

````markdown
```figure
{dim:timeout at 10 s, handler books at 12 s, retry books again}
          {note:0 s}           {note:10 s}  {note:12 s}              {note:later}
          {accent:▏─────────────▏─────▏─────────────────▏}
Provider  {accent:██████████████}{warn:✗} timeout               {accent:█} retry
Handler   {ok:████████████████████} 200, nobody waits
Bookings  0                   {ok:1}                 {warn:2 twice}
```
````

</details>

- `{role:text}` colors a run: `accent` for frames, lines and arrows (diagram color), `warn` for the break or the risk, `ok` for what is healthy or done, `note` for time and effort, `dim` for side notes (comment color), `strong` for the one thing that matters (strong color); the rest takes the diagram text color. `warn`, `ok` and `note` take the theme's reddest, greenest and most amber accent color, each a different one and none the diagram color, so a risk never looks like a frame line in any theme; hex and `rgb()` colors you set take part in that pick, and a role whose own slot (flag, string or heading color) you set to a color name or `ansi256()` keeps that color
- ▶ and ◀ draw as ► and ◄, as in diagrams, so no glyph turns into an emoji; in `mono`, `warn` draws bold
- a figure stays a code block while it streams (so a reply that opens with a figure shows its markup until the block closes), when it has more than 80 lines, when a line is wider than the window or than 100 columns, and when a line would not draw as written: a glyph that may draw as an emoji or takes two columns, a tab, a control character, a direction mark or another character that draws no column (a zero-width space, a soft hyphen), or role markup in the wrong case, misspelled, nested or left open; once the block is closed, a dim line above it says why, such as `figure line 4: "⚠" may draw as an emoji, use a text glyph`
- frames are not checked: a box that does not close or a side, corner or divider out of its column draws as written, as Claude typed it, so a frame that is slightly off still draws
- `⧉ source` copies the block as Claude wrote it, `⧉ art` the drawn text
- figures draw whether `mermaid` is on or off; only the [diagram hints](#diagram-hints) note follows `mermaid`
- Claude learns about figures from the [diagram hints](#diagram-hints) note: prefer a figure over mermaid when position carries meaning (durations racing on a time axis, a screen layout, phases, before and after); when you ask to explain, compare or plan something and pictures would make it easier to grasp, build the reply around them, with the core on the first screen; the prose does not retell the picture; then the roles, the width and the glyphs that draw cleanly; plain flows and charts stay mermaid

### LaTeX math

![LaTeX math: plain Claude Code on the left, prismantis on the right](docs/compare/latex.png)

Display math, `$$…$$` on lines of its own or a ` ```math ` block, draws as a typeset image in the theme's diagram text color, one formula per line. With copy buttons on, its `⧉ copy` button copies the formula's LaTeX, since selecting an image copies blank cells. It needs [RaTeX](https://github.com/erweixin/RaTeX)'s PNG renderer, a single binary that typesets KaTeX syntax in a few milliseconds without TeX, a browser or Node:

```bash
gh release download -R erweixin/RaTeX -p 'ratex-cli-*-aarch64-apple-darwin.tar.gz'
tar -xzf ratex-cli-*.tar.gz
mkdir -p ~/.local/bin
install ratex-cli-*/render ~/.local/bin/ratex-render
```

Pick the archive for your platform (`x86_64-apple-darwin`, `x86_64-unknown-linux-musl`, ...). Any directory on your `PATH` works, but the file must be named `ratex-render`.

LaTeX is off until you set `latex` to `true`. Then prismantis runs `ratex-render` once in kitty and Ghostty, outside tmux, or wherever `CLAUDE_CODE_FORCE_TERMINAL_IMAGES` makes Claude Code draw images, such as a background session viewed in one of them, and keeps LaTeX on only if that test formula comes back. If a later run fails, formulas already drawn stay and new ones stay text until you `/reload`. A reply shown before the test finishes draws its formulas as text, then redraws them as images. Anywhere else, without the renderer, or with `latex` off, formulas draw as text in a `math` code block. So does a formula the renderer rejects, or one too wide for the terminal even at one row. While LaTeX is on, the [diagram hints](#diagram-hints) note also tells Claude that `$$` math renders. Inline `$…$` draws as italic text without its dollar signs, with common commands such as `\rho`, `\cdot` and `\le` shown as symbols; amounts like `$5` stay as written.

Formula text matches the reply text. A terminal image fills whole rows, so a formula that falls between two row counts is rendered again with more padding rather than stretched.

### Layout

![Layout: plain Claude Code on the left, prismantis on the right](docs/compare/layout.png)

When tables, diagrams and figures follow each other, they share a row and wrap once the terminal runs out of width. A wide terminal shows a table, a flowchart and two charts side by side.

### Copy buttons

![Copy buttons: plain Claude Code on the left, prismantis on the right](docs/compare/copy.png)

- **Tables:** `⧉ md` copies the original Markdown and `⧉ art` a boxed table that pastes well into Slack. `⧉ html` copies a formatted table (headers, alignment, inline formatting) plus a tab-separated plain-text copy.
- **Code, lists and quotes:** `[ ⧉ copy ]` on each. Code copies without its fences, lists as markdown, quotes without their `> ` markers.
- **Diagrams and figures:** `⧉ source` copies the mermaid or figure source, `⧉ art` the drawn art.
- **Whole replies:** replies with more than one block, or any Hebrew or Arabic, end with `⧉ copy reply`, which copies the reply as Claude wrote it. Selecting right-to-left text on screen copies letters in drawn order, not reading order.
- **No mouse:** `/prismantis copy` copies the last reply, `/prismantis copy code` its last code block.

`copyButtonStyle` picks where the buttons sit. `inline`, the default, is the look above. `hover` puts a dim ⧉ beside each block's first row instead, at its left on a right-to-left block, and one in the reply's bottom-right corner for the whole reply. Pointing at a ⧉ draws its buttons over it, so they take no line and nothing moves when they show; the pointer on the block itself shows nothing. ctrl+x tab does not reach a hidden button, and the mobile app, which has no pointer, draws them inline.

![copyButtonStyle hover: at rest a table, a bash block and the reply each show a dim ⧉; with the pointer on the table's ⧉, its ⧉ md, ⧉ art and ⧉ html buttons draw over the marker and the end of the header row](docs/copy/hover.png)

`⧉ html` shows in a local macOS terminal or a Linux graphical session. macOS needs nothing extra. Linux needs [CopyQ](https://copyq.readthedocs.io/en/stable/installation.html) running (see its [Wayland caveats](https://copyq.readthedocs.io/en/stable/known-issues.html#on-linux-some-features-do-not-work-under-wayland)). On Ubuntu:

```bash
sudo apt install -y copyq && copyq --start-server && copyq config autostart true
```

Clicking works where the terminal passes clicks through, as fullscreen mode does. Terminals with copy-on-select, such as Warp, may grab the word "copy" instead.

### Tool rows

![Tool rows: plain Claude Code on the left, prismantis on the right](docs/compare/tools.png)

![Diff cards: plain Claude Code on the left, prismantis on the right](docs/compare/diff-cards.png)

Each tool call draws as one line: a verb and its target, `Ran` with a colored shell command, `Read` and `Edited` with the path, which opens the file on click like a path in a reply (see [Text](#text)). A status dot shows done, running or failed, and output still draws below. Edits draw as a diff card in the theme's colors, and so do files a shell command changed (`sed -i`, a script), one card per file headed by its path. A file Write creates is no diff, as in Claude Code's own preview: `Created <path> (N lines)` heads its first 10 lines as numbered code in the theme's colors, or all of them under 20 lines, and a click anywhere on it, title or lines, or on `+N more lines` opens the rest; `show less` or another click folds it again. A diff card shows its first 20 lines, or all of them under 30. A diff card or a new file's preview with lines folded away opens the same way; neither folds fewer than 10 lines. A file an Edit or a shell command creates shows its first 10 lines, or all of them under 20, as added diff lines under the same header. A file a shell command deletes is one `Deleted <path> (N lines)` line, and a click on it opens its removed lines. A file moved unchanged is one `Renamed <old> → <new>` line. Before Claude Code 2.1.295, files Write creates keep Claude Code's own preview, a new file's lines open with a `+N more lines` button and a deleted file's with a `show N lines` button. In the desktop app a click on the code lines does nothing; the `+N more lines` button does it. In diff cards added and unchanged lines are highlighted in the file's language, removed lines stay plain as in Claude Code, and when a line is edited rather than rewritten, the words that changed get a deeper tint. `diffStyle` picks the look: `card` (default) frames the lines in a rounded box, `full` drops the box and tints each changed line across the width, `marks` drops the tint and colors only the `+` and `−` marks, and `bar` puts a colored `▌` before each changed line.

| `card` (default) | `full` | `marks` | `bar` |
|---|---|---|---|
| rounded box, tinted lines | no box, lines tinted across the width | no tint, colored `+` and `−` | no tint, a colored `▌` before each changed line |
| ![card](docs/diff/card.png) | ![full](docs/diff/full.png) | ![marks](docs/diff/marks.png) | ![bar](docs/diff/bar.png) |

Collapsed groups draw one line too: `Ran 3 commands, read 2 files · last: npm test`, with `· N failed` in the flag color when any call failed. Expand a group (ctrl+o or `--verbose`): shell calls keep their colored command with the output boxed below, and other calls use Claude Code's own rows. ctrl+o on a reply shows the original text.

`toolStyle` keeps tool rows apart from what Claude says:

| `chat` (default) | `tree-dim` | `tree-bold` | `classic` |
|---|---|---|---|
| dimmed on the right, capped at 60% of the width | tucked under the sentence with `⎿`, dimmed | `tree-dim` with one-line sentences in bold | bold verb and status dot, full brightness |
| ![chat](docs/tools/chat.png) | ![tree-dim](docs/tools/tree-dim.png) | ![tree-bold](docs/tools/tree-bold.png) | ![classic](docs/tools/classic.png) |

With `chat`, a background task's notification draws as a tool row too: a background shell's (`Background command "…" completed`) on the right, its glyph colored by how the task ended; a subagent's (`Agent "…" finished · 2m 9s`) as a subagent row, following `agentAlign`, `agentIcon` and `agentTint`, only a failed or stopped one overriding the glyph color (fork). While a call runs, Claude Code's `(ctrl+b to run in background)` line sits on the right under a row on the right; under a row on the left (`agentAlign` left) it stays where Claude Code draws it (fork). A subagent launched in the background reads `background agents launched (↓ to manage)`, launches that follow one another with no text between sharing that one header (it has no count, as it draws before the next launch exists), with `<type> (<description>)` under it, in the plain text color with `agentTint` row and dimmed like the row otherwise (led by `└` with `agentAlign` left), the type drawn as a badge in the `color` its agent definition sets, the first line drawn with `agentIcon` and `agentTint` on the `agentAlign` side; `↓` is Claude Code's default key, as a mod cannot read your binding. Several launched in one message keep Claude Code's own grouped block, which a mod cannot redraw (fork). A message row to or from a subagent or another session opens the whole message under it when clicked, on the edit card's background (a sent message's folded result opens with it), and closes it on a second click; while the mouse is over the row its colors soften toward the background, keeping their hue (a color given by name, such as `blue`, falls back to the terminal's dim color, so give `agentColor` and `sessionColor` as hex for a true soft dim), and a row drawn dimmed (`agentTint` or `sessionTint` `icon` or `none`, on the right) loses its dim instead, as edit rows do (fork).

`agentTint` and `sessionTint` set how much of a message row is colored (fork):

| | `row` (default) | `icon` | `none` |
|---|---|---|---|
| subagent | ![agentTint row](docs/talk/agent-row.png) | ![agentTint icon](docs/talk/agent-icon.png) | ![agentTint none](docs/talk/agent-none.png) |
| session | ![sessionTint row](docs/talk/session-row.png) | ![sessionTint icon](docs/talk/session-icon.png) | ![sessionTint none](docs/talk/session-none.png) |

`talkMessageColor` sets the color of the message's own text (fork):

| `row` (default) | `plain` |
|---|---|
| ![talkMessageColor row](docs/talk/message-row.png) | ![talkMessageColor plain](docs/talk/message-plain.png) |

`toolOutput: quiet` shows what Claude did, not what it read: reads, searches and read-only shell commands draw one plain row like `Read src/report.py lines 1–10` and nothing under it. Edits keep their diff and failures show their real error; the full rules are in [docs/tool-output.md](docs/tool-output.md).

![quiet: rows say what was read, nothing drawn under reads](docs/tools/quiet.png)

### Turn footer

![Turn footer: plain Claude Code on the left, prismantis on the right](docs/compare/footer.png)

The line that closes a turn keeps Claude Code's word and colors the duration: `✻ Baked for 6m 20s`. Terminal only, since that's the only surface that draws it.

### Hand-off cards

Fork addition. When Claude needs you to run a command yourself, a Claude Code input (`/reload-plugins`, `/add-dir <folder>`) or a terminal command (one that needs sudo or a login), it calls the `handoff` tool, which prismantis registers (`mcp__prismantis__handoff`) and answers itself, so it never asks for permission. Each entry gives the `command`, its `kind` (`claude` for the Claude Code prompt, `terminal` for a shell), `where` it happens and its `purpose`, with optional `opens`, `expect`, `failure`, `warning` and `details`. `where` is `here` (this session, for a Claude Code input only) or a place's name: one an earlier card or step opened, or the place the entry opens itself, with `opens: { name, is }` and the same name in `where` (a terminal command for a new tab named `Shell #1`). Places are named by kind and number, counted per kind across the conversation: `Shell #1`, `Session #1`, then `Shell #2`. A lone terminal command that nothing after it uses, such as a `sudo` install, may give `where: "any terminal"` instead, with no `opens`; a second entry in `any terminal` in the same call is refused, as the tab then needs a name. A vague name (`other`, `another session`, `a terminal`), a place nothing opened and a terminal command `here` are refused. For a sequence of things to do, Claude uses the [steps tool](#step-cards) instead; its command steps are these same cards. A Claude Code input is one line starting with `/`. The tool, a `claude` step and a `CLAUDE:` block entry share this check. An input starting with `!` is refused as a shell command: the problem says to give it kind `terminal`, or to key it `CMD:` in a block. A terminal command may span several lines, heredocs included, and is copied exactly as given. `purpose`, `expect`, `failure` and `warning` are one line of at most 60 characters each. A malformed hand-off is never drawn as a card: the call is refused with what to fix, its row stays Claude Code's own, and the refusal asks Claude to call again. The card draws where the tool was called, in the reply text's column and as wide as the reply text (`proseWidth` columns while `proseCap` is on, else the window), narrowing with the window:

- each command sits under its badge (`Claude Command` or `Terminal`), indented `handoffIndent` columns (`handoffLayout` `column` puts the badge in its own column instead), after a dim `❯` or `$` (`handoffPrompt`), highlighted like code (`handoffHighlight`), on a band that runs to the card's right edge (`handoffBand`, needs a preset theme);
- after the badge, where it happens, each place in a color of its own, drawn as `placeStyle` says (see the table below): `Claude Command  in this session`, `Terminal  in Shell #1`, and `Terminal  in Shell #1  → Session #1` for an entry that opens a place from there; places cycle through the theme's colours that no kind uses (not the accent, the question color `emphasis`, heading 1 and 2, the check color `diffAdded`, the removed red, the AskUserQuestion and agent colors, the bg-run purple or the Open color `codeFlag`), reusing them when there are more places than colours; a theme whose place colours are all taken stops prismantis with a message naming them;
- the badge and the frame take the kind's colour: a Claude Code input the Claude orange (Claude Code's own `claude` colour, none in `mono`), a terminal command `heading1` (or `heading`); a card whose entries are all one kind has its frame in that colour, a card mixing kinds keeps the dim frame, and a one-command card that opens a place has a bold frame;
- under it, dim labels `why`, `expect`, `error` and `warn`, the expect text in the theme's diff green and the error and warning text in its diff red; `details` folds under a show details button;
- on the right of each entry: a copy icon (`copyIcon`), a `?` (`explainIcon`) that sends Claude a prompt asking it to explain the command before you run it, and, for a slash command whose `where` is `here`, a `▷` (`runIcon`) that runs it in this session, with a `✓` (ran) or `✗` (could not run, with a toast saying why) to its left; for prismantis's own commands it puts the command in an empty prompt box instead and marks the card once you send it. Claude Code reports only whether a command ran, not whether it succeeded. A terminal command instead gets one `▷ <runner>` button per runner switched on (`▷ pane`, `▷ tab`, `▷ window`, `▷ bg`, and the `handoffRunCommand` one), the button pressed last marked (`handoffRunPlaceMark`), a `⋯`, `✓` or `✗` to their left, and a status line under the command once it runs; a Claude Code input for another place has no `▷`;
- a card of two or more commands has `⧉ all` at its bottom right, copying every command in the order written, one per line.

`placeStyle` picks how a place name draws, on hand-off and step cards alike, and `/prismantis setup places` draws each:

| `placeStyle` | Place name |
|:--|:--|
| `underline` | the name in its color, underlined |
| `chip` | the name on its color, in readable ink |
| `tint` | the name in its color, on that color tinted into the background |
| `text` | the name in bold, in its color |

A command Claude names instead of handing it over is caught when the reply ends (fork). The check reads the reply's text as each model response streams (`turn.step`) with `handoffReminder` `inline`, and the reply's final text, as `turn.complete` gives it, with `next` and `prompt`, and finds every `/name` that is a slash command of this session (`$.command.list()`, plus `/changelog` and `/release-notes` as one command, since the list carries no aliases), with or without arguments: in prose, in inline code, or at the start of a line in a code block. Never counted: a path or URL (`/tmp/x`, `~/x`, `src/x`, `https://…/x`, `/x.md`), an unknown `/word`, anything inside a ` ```handoff ` or ` ```draft ` block, a `/name` inside other code that does not start its line, and a command the same turn handed over: through the `handoff` tool, a `claude` step of the `steps` tool, or a `CLAUDE:` entry of a ` ```handoff ` block in the reply (a block with a problem is not drawn as a card and hands over nothing; `CMD:` entries hand over no slash command). If any is left, prismantis sends Claude one reminder, starting `prismantis: your last reply named /compact in its text`, asking Claude to call the `handoff` tool now; it includes `If it was only mentioned, ignore this reminder.` (`If they were …` for several commands) and ends `Do not repeat the rest of your reply.` A command with a specific need adds one sentence for it, from one table in `hooks/handoff-check.ts` (`COMMAND_NEEDS`): for `/compact`, to write after the command what the summary must keep (`/compact <what to keep: the task, its state, the next step>`). A reply whose ` ```handoff ` blocks have a problem gets the reminder too, starting `prismantis: your last reply's handoff block was not drawn as a card:` with each problem, the same problems and line numbers the full drawing shows in red, under its show button or always with `handoffRefused` `full` (both read the reply's blocks merged into one, by the same code), and asking Claude to hand those entries over again, fixed, with the `handoff` tool or in a corrected block. A reply with both gets one reminder: the block part first, then `It also named /compact …`, whose last sentence becomes `If /compact was only mentioned, leave it.`, so the block problems are never left.

Where the reminder goes is `handoffReminder` (fork). With `inline`, the default, prismantis reads each model response of the main conversation as it streams (`turn.step`); when one ends a reply that needs a reminder, it adds a call to its own `remind` tool to that response, with the reminder's topic and words as its input, so Claude Code runs it and Claude answers in the same turn. Claude Code draws no row of its own for it: prismantis draws the call as one folded line under the reply, `◈ ▸ prismantis reminder: fix its handoff block`, which opens to the exact words Claude got, and hides the call's result, which tells Claude that prismantis added the call, not Claude. The transcript keeps the call as part of Claude's response. The `remind` tool is registered while `handoffReminder` is `inline`, and its description tells Claude never to call it. With `next`, prismantis sends nothing: it keeps the same folded line in the session as a named row, and the words go to Claude as context beside your next typed message, once, so Claude fixes its reply when you next write. With `prompt`, prismantis sends the whole reminder as a prompt in its own name, which Claude Code draws as its own row, `Prompt from the prismantis plugin`, that no mod can fold. `handoffReminderFold` sets the folded line: `disclosure` (`◈ ▸ prismantis reminder:` and what to fix, a click anywhere opens it), `button` (`◈ prismantis reminder to Claude` with a `▸ show` button) or `preview` (◈ ▸ and the start of the instructions themselves, cut at the edge; a click opens all of them, ▾ folds them). `/prismantis setup reminders` and `/prismantis setup reminder-fold` draw each.

Each reminder leaves a mark in the mod's state, so a reload keeps it, and the turn the mark names is the reminder's own: it is never checked, so a reply that names the command again sends nothing more. With `inline`, the mark is the id of the turn the call was added to, set when the call is added; that whole turn is exempt, so the response after the call gets no second one, nor does the end of the turn. With `next`, the words wait in the mod's state until a message you type while Claude is idle (not a slash command, not one typed over a running turn); the mark is set on the turn that message starts, by the order of events, not by its text, and the words leave the queue only once the message has entered: a message a hook refuses keeps them for the next one. With `prompt`, the mark holds the exact reminder text sent, and a turn of the main conversation is the reminder's own only when its prompt carries the text of a waiting mark, which it takes; a prompt that could not be sent takes its mark back. A prompt you queued before the reminder ran is checked and leaves the mark for the reminder's turn after it, and a prompt holding the reminder's words with no reminder sent is checked like any other. An interrupted or failed turn and a subagent's turn are not checked either. `handoff: false` turns the check off with the cards.

Text Claude writes right after a step that only handed off a card goes on with the same reply: it draws without a reply icon, and without the `stepMark` rule, so a card in the middle of a reply does not split it in two. This is read live from each model step and, for a resumed session, from the transcript.

What is still open for you sits in a band above the prompt, one row per item, whatever the scroll position: every hand-off card command not yet run from its card (a press on `▷`, `▷ pane`, `tab`, `window`, `bg` or the custom run button closes it, for prismantis's own commands only once the command the `▷` put in the prompt box is sent, kept in the session as a named row so a resumed session keeps it closed; with `handoffRunFailed` `keep`, the default, a terminal run that ends with a non-zero exit code brings the row back with a failure mark, see the `handoffRunFailed` row) or copied through its card, the answers Claude marked with its `answer` tool for the paragraphs you ended with `??` (or more, or full-width `？？`), a `??` question Claude left unmarked (`unanswered: …`, shown with one `?`), and every steps set you have not answered yet (a tell answer starting with its label, or the results of a trial it runs), as one row: its steps never get rows of their own, and closing or retiring the set leaves nothing behind. Each row's glyph takes its card's colour: answers `emphasis` (the `?` and the whole `answer to:` line of the answer mark too), unanswered questions the removed red, test sets heading 2, Claude Code inputs the Claude orange, terminal commands heading 1. A press on an unanswered question's row puts `Reminder: you have not answered this yet:` and the question again ending in `??`, each its own paragraph, at the head of the prompt, your draft after them, so the next answer is tracked. A `??` right after a word, a number, a quote or a closing bracket at the end of a paragraph makes that whole paragraph one tracked question (a paragraph runs back to the previous blank line, a line that is only a markup tag such as `<note>` or `</note>`, or the start of the prompt), mid-turn or not, in every text that reaches Claude in your own words: a prompt typed here or through Remote Control, one a plugin sends as your own words (`$.prompt.submit` with `asUser`, as nod does), and the results a trial band sends, to this session or another one, where each `??` paragraph of a note or comment follows the results line as a paragraph of its own, so the session it reaches tracks it the same way (a plugin's prompt in its own name, or a message another session's Claude wrote, is not tracked); the band shows it by its first sentence, and Claude's answer call and the stored question keep the whole paragraph, each `??` shown as one `?`. A `??` that does not end its paragraph (`why?? and fix X`), after a space, inside a word or inside code tracks nothing, and Claude's `answer` tool is refused while no such question waits. In fullscreen each row's jump scrolls the transcript to that card, answer or set; outside fullscreen the jump says it works in fullscreen only. A jump keeps the row; a `×` on every row dismisses it, such as a command you ran by hand elsewhere, `[ close all ]` (shown while two or more rows are open, at the right end of the band's last line, left of `↺`; every row keeps its time in the same column) dismisses every row at once, the folded ones too, and `↺`, at the right end of the band's last line, brings back the last row you removed, or the whole batch close all removed, in one press (again for the one before it); a press on the `?` before an answer in the transcript puts `About your answer to "<question>" (<summary>): ` at the head of the prompt, any draft kept after it on the same line, so your reply names the answer it is about. Rows come newest first, whatever their kind, each reading `×`, the kind icon, then its text, and at its right end the time since Claude handed the item, as `[0h05]`, counted like the status line (`openItemsTime` moves it before the text, or shows the time of day `[16:58]` or both); the times are kept in the session, so a resumed session shows the same ones, and an item whose time was never recorded reads `[no time]` in red and comes last, and a press anywhere on the row jumps (or, on an unanswered question, puts the reminder in the prompt). As many rows as fit in the band show (10 at most); every older item folds under one `[ +N older ]` chip at the bottom; a press shows them above it and turns the chip to `[ −N older ]`, a second press folds them again (at most 200 rows are drawn). Claude retires an item that no longer applies (the context changed, you gave the information another way, a later message overtook a question) with its `resolve` tool, naming the item and a one-line reason; a call naming no open item is refused.

A reply you want to find again goes in that band too: a click on the reply icon (`replyIcon`, such as `󰍪`) before the first line of any reply pins it (fork). The icon turns into a bold `󰐃` in the heading 4 colour, a colour no band kind uses, and the band gets a row for the reply, led by the same `󰐃` and reading the reply's first line with its markup removed (a heading, a list's first item; a reply that is only code, a table or a rule shows its first raw line, such as its opening fence), sorted with the other rows by the time you pinned it. A press on the row jumps back to the reply in fullscreen; a second click on the icon, or the row's `×`, unpins it, `[ close all ]` unpins every pin with the other rows it closes, and `↺` pins them again. Only your click adds a pin, and Claude's `resolve` tool cannot retire one. Every pin and unpin, from the icon, `×`, close all or `↺`, is kept in the session as a named row, so a resumed session shows exactly the pins you left. A summary row and the later blocks of a reply have no pin.

A hand-off command pins the same way (fork): each command of a `handoff` tool card has a pin button, and a press turns its band row into a pinned row that keeps its place and time in the band (those of the card that handed it, not of the pin), jumps back to its card and stays when you run or copy the command. The pin again unpins it, its plain row coming back if you have not run or copied it yet; the row's `×` unpins it and closes it, `↺` pins it again. Command pins are kept in the same named rows as reply pins. The control is a `󰐃` button after the copy icon, dim while unpinned and bold in the heading 4 colour once pinned; the pinned row keeps the command's own `❯` or `$` in its kind colour, a `✗` in the removed red while its last run failed, and ends with a `󰐃` in the heading 4 colour.

Use the same kind of glyph for `runIcon`, `explainIcon` and `copyIcon`: a terminal may draw a Nerd Font icon wider than a plain character, which makes the gaps look uneven.

A ` ```handoff ` block, the format from before the tool, draws as the same card:

````
```handoff
CLAUDE: /add-dir ~/repo/foo
  # makes foo writable for this session
  # expect: "Added ~/repo/foo"

CMD: |
    cd ~/x
    make install
  # builds and installs x
```
````

`CLAUDE:` is typed into the Claude Code prompt, `CMD:` into a terminal; `CMD: |` takes the next lines indented 4 spaces as one command. Each entry's explanation follows as `#` lines indented 2 spaces, `# expect:` naming the outcome. Every hand-off block of a reply draws as one card after its last other block, its entries in the order written, with the same icons as a tool card; its `#` notes are drawn unlabelled, except `# expect:`, which gets the `expect` label. A `CLAUDE:` entry that is a one-line slash command gets the `▷`, which runs the command in the session as if typed (`$.command.run`, queued until the session is idle). For prismantis's own commands (`/prismantis`, and `/release-notes` and `/changelog` while `releaseNotes` is on) the `▷` puts the command in an empty prompt box instead, refuses while a draft is there, and marks the card once you send it. The icons, like a draft card's copy icons, are padded to a three-cell click target. `CMD:` entries get the run buttons the `handoffRun*` options switch on, as on a tool card, and none when every runner is off. The card is all or nothing: a block with any problem (an unknown key, a slash command keyed `CMD:`, a `CLAUDE:` entry that is not one line starting with `/`, such as `CLAUDE: ! xdg-open x.pdf`, whose problem says it is a shell command for a `CMD:` entry, an entry without explanation, a stray line) is not drawn as a card. With `handoffRefused` `count`, the default, it folds to one red line, `✗ handoff block not drawn as a card · 1 problem`, with a `show` button that opens the full drawing under it: plain code, copyable as written, under a red `✗ handoff:` line per problem and one naming where the format is; `hide` closes it again, and each reply keeps its own state. `problem` puts the first problem on that line instead, `entries` the `CLAUDE:` and `CMD:` lines of the block (or the count when it has none), and `full` always draws it whole; `/prismantis setup refused` draws each. Where nothing keeps that state, as in another mod's markdown, it draws whole. `handoff: false` leaves the blocks as plain code where they were written. Claude learns the format from a session note (plugin-display-hint), not from this plugin. A block's entries have no `where`, so its card names no place, and a `CLAUDE:` slash command runs in this session.

### Step cards

Fork addition. When you have to do more than one thing yourself, or anything in another place than this session (a test to run by hand, a setup across terminal tabs and sessions), Claude calls the `steps` tool (`mcp__prismantis__steps`), once per set, and the plugin's `prismantis:steps` skill tells it when and how. A set has an optional `title` (`Test #2: runner temp files`) and `label` (`2.`), and its `steps` in the order you do them, each of one kind: `claude` (a Claude Code input), `terminal` (a terminal command), `type` (exact text to type), `do` (a manual action), `check` (what you should see) or `tell` (what you report back). Steps are numbered by prismantis, with the label in front (`2.1`, `2.2`).

Each step draws as its own card, the card of its kind: a `claude` or `terminal` step is the [hand-off card](#hand-off-cards), drawn by the same code, with its place in the badge line, its copy, `?` and `▷` icons and its `why` and `warn` lines (`note` and `warning`); `type`, `do`, `check` and `tell` get cards in the same frame: a check card's badge and frame are `diffAdded`, and a `do` step that opens a place is an Open card, one row reading `Open  <action>: <place>` in a bold frame, `Open`, the frame and the step's `+` in `codeFlag`, the place name in its own colour, as `placeStyle` draws it; a long action wraps inside the card. The steps tool adds only the step number, before the card, with a status marker under it, and the set title above the cards. The marker starts as `○` (not done); a click makes it `✓` (done), the next `✗` (failed), the next `○` again. It is kept per step for the session. At the card's top-right, beside its `?` and copy icons, `✎` puts a lead naming the step at the head of the prompt of the session where the card is drawn, with any draft kept after it, so you can describe a problem with that step and send it with Enter. The lead names the step, its set, kind and place, so it stays clear late in a long session or where `2.3` could mean something else: `Problem with step 2.3 of Test #2 (Claude Command in Session #2): `, or `Problem with step 3 of the steps set (Check in Shell #2): ` for a set with no title, where the set's name is its title up to the first colon. A `✎` on another step of the same set swaps the lead. Marking a step `✗` does the same as `✎`, so failing a step and saying why is one motion, while `✓` and `○` leave the prompt alone. `stepsProblem` moves the `✎` right of the marker, under it, or shows it there only on a step marked `✗`; `stepsMarkerWidth` sets the `○` and `✎` targets to two cells (the glyph and one after it), three or one. `/prismantis setup problems` and `/prismantis setup marks` draw each. A step that opens a new place has a `+` beside its marker, in its card's colour. Every card sits in the reply text's column and is as wide as the reply text.

Every step says where it happens, as a hand-off entry does. `here` is this session; any other place is opened by the step that brings it up, with `opens: { name, is }`, `is` being `terminal`, `claude` or `other`: a step done in the place it opens gives the same name in `where` (Open a new terminal tab), one that opens it from elsewhere gives the place it is done in (a terminal command running `claude --name "Session #2"`), and every later step there gives that name. The tool refuses, with what to fix, a step at a place nothing opened (in this call, or an earlier steps or handoff call of the session), a terminal command in this session or a Claude session, a Claude Code input in a terminal, a `tell` step anywhere but `here`, `any terminal` in a set of more than one step, a step after a `tell` step, a place name that does not tell places apart (`another session`, `new tab`), and a `note` or `warning` on a `do` step that opens a place (its Open card is one row). The skill has Claude start a session with `claude --name "<name>"`, so it shows the same name in its prompt box and terminal title.

A `tell` step's `answers` are buttons that put `2.10: <answer>` in your prompt, after what you typed. `stepsTitle` picks how the set title draws, and `/prismantis setup steps` draws each:

| `stepsTitle` | Title |
|:--|:--|
| `strip` | a full-width band in the color of a `##` heading, the title on it |
| `tint` | a softer band, the heading color tinted into the background, the title in that color |
| `rule` | the title followed by a thin rule |

`steps: false` removes the tool.

### Draft cards

Fork addition. Text you send on yourself (a prompt for another Claude session, an email, a chat message, a GitHub comment) goes in a ` ```draft ` block: header fields, a `---` line, then the body exactly as it is to be pasted.

````
```draft
kind: email
to: Alice
subject: Thursday's meeting
---
Hi Alice,

The meeting moves to **Thursday at 10**.
```
````

`kind` is `prompt`, `email`, `message` or `comment`, and names the card: `Prompt for another session`, `Email`, `Message`, `GitHub comment`, each in its own color; `title` follows it, `to` sits under it, and `subject` (emails only) gets its own copy icon. The body draws as markdown at the card's width, while the copy icon in the card's top-right corner copies it exactly as written, markdown included, with no wrapping or indent. A body that holds ` ``` ` fences opens the draft with four backticks. A malformed header (unknown kind or field, no `---`, an empty body, a subject on anything but an email) gets a red `✗ draft:` line under the card. Drafts stay where they were written. `drafts: false` leaves them as plain code.

### Release notes

`/changelog [version]` answers from Claude Code's cached changelog (`~/.claude/cache/changelog.md`) in place of the built-in picker. It needs Claude Code 2.1.345 or later, where the built-in command is `/changelog` and `/release-notes` is another name for it, so both draw this view; on earlier versions `/release-notes` prints the same notes as plain text. The header is one line: the title, ‹ older, the release shown in the accent color, newer ›, newest », or `/changelog pick` for a dialog listing the newest releases with any other typed under Other; the buttons switch the release in place, and the same line closes the view, where it opens, with ↑ top to scroll back to the head (Claude Code lets a mod scroll the transcript only on a click, so the view cannot open at its head). Entries are grouped by subject, the subjects that matter most first: breaking changes, your platforms (`notesPlatforms`, none unless set; they share one group, titled with their names), mods and plugins, hooks, sandbox and permissions, MCP, agents and sessions, terminal and UI, settings and CLI, model and API, Remote Control, Code Review, other; then IDE, VSCode, web and cloud, Gateway and Claude Tag (the order is `NOTES_SUBJECTS` in `hooks/notes.ts`). A tagged entry goes only to its tag's subject: `[Remote Control]` and `Remote Control:` are one tag (so are `VS Code:`, `VSCode Extension:` and `[VSCode]`; `Vertex AI:` and `Vertex:`; `OTEL:` and `OpenTelemetry:`; `WSL2:` and `WSL:`), and `notesTagStyle` sets how the tag shows there; a tag with no subject gets its own group, or with `notesSmallTags: other` joins Other when it has one or two entries. Inside a group, Added entries come first, then entries naming your terms or platforms. A click on a group's line cycles it through folded, key entries (Added and those naming your terms or platforms) and all, the line saying which; VSCode starts folded, IDE, web and cloud, Gateway and Claude Tag on their key entries, and a folded group's line, or one showing its key entries, names the terms it mentions in their own marks. Entries about the platforms in `notesHidden`, and none of `notesPlatforms` or `notesTerms`, and tags naming one, sit in the folded group Platforms you do not use at the bottom, which only opens and folds (it has no key-entries state); a tagged entry that only mentions one stays in its group, grey and last. Each term in `notesTerms` has its own mark (bold, badge, tint or underline, in a color of its own); /commands take `notesCommandColor`; `notesKind` sets how the kind of change reads. A [?] after each entry asks Claude to explain it (`notesAsk`). At the right end of both navigation lines a magnifier (the Nerd Font glyph md-magnify, in the link color on a chip of the link color softened into the background, three cells) asks Claude what in the versions shown matters for your own workflow: a press sends a prompt naming those versions, which tells Claude to read your setup first (your CLAUDE.md files and what they import, your user and project settings.json, `claude plugin list` and the hooks of your settings and plugins, and the prismantis options `notesTerms` and `notesPlatforms`), then to list only the entries that touch it, under Breaking for you, New features worth using and Fixes to things you use, each with its version, and the word none under a group with nothing in it. The prompt holds no part of your setup, so it never goes stale. The view is as wide as `notesWidth` says. With no version it shows the versions since the newest version /changelog has shown you, at most 5, or the newest the first time; that version is kept in the mod's own store. `releaseNotes: false` gives `/changelog` and its picker back to Claude Code.

### Slash commands

Output from slash commands, built-in or from other plugins, is drawn like a reply, copy buttons included. Errors keep Claude Code's own red line.

### Diagram hints

Claude rarely writes a chart unless it knows the terminal can draw one. With `diagramHints` on (the default), each prompt you type or another plugin sends carries a short note that only the model reads. It says tables, alerts, code, mermaid diagrams and `xychart-beta` charts render here, asks for commands in fenced blocks, since only those get a copy button, and for file paths in full (`~/…` or absolute, outside inline code), so they open on click. A second part describes [figures](#figures): prefer one over mermaid when position carries meaning (durations racing on a time axis, a screen layout, phases, before and after), keep mermaid for plain flows and charts, and draw none for short answers, code changes or reports; the prose never retells the picture. When you ask Claude to explain, compare or plan something and pictures would make it easier to grasp, it builds the reply around them, with the core on the first screen as a picture or a sentence. Then come the role markup, at most 74 columns so a figure fits an 80-column window, glyphs one column wide, and edge ticks `▏` for a time axis so `█` bars line up.

The note costs about 660 tokens per prompt: about 300 for the main part and about 360 for the figure part, plus about 80 while [LaTeX math](#latex-math) is on, when it also says `$$` formulas render. The figure and LaTeX parts are counted with Claude's tokenizer; the main part is an estimate, its last count of 275 scaled by length for the sentence about file paths. It's off whenever `mermaid` is off, and skipped for the prompt a headless `claude -p` run starts with and for background notifications; a prompt another plugin sends inside such a run still carries it.

### Text

![Text: plain Claude Code on the left, prismantis on the right](docs/compare/text.png)

![Footnotes: plain Claude Code on the left, prismantis on the right](docs/compare/footnotes.png)

**Bold**, *italic*, ~~strikethrough~~, `inline code`, links and bare URLs, clickable as terminal hyperlinks. Numbers, versions (`v2.14.0`), durations (`250ms`, `3h`), sizes (`16Gi`) and percentages (`99.9%`) take the number color, and paths like `~/src/app.ts` the path color.

Paths open their file or folder on click, as do `file://` links that show their own path, from Claude Code 2.1.289 on. A path that starts with `~/`, `./` or `../` links to its file, with `~` read as your home folder and `./` from the session's project folder. A path that starts with `/` links once it has two parts, like `/tmp/app.ts`, so a slash command like `/config` stays text, and so does a top folder like `/tmp`. A `:12` after a path stays text. The files in tool rows of Claude Code's own file tools (Read, Edit, MultiEdit, Write, NotebookEdit, Grep, Glob) and the headers of shell-edit diff cards link too, a one-part path like `/etc` included, to the whole path even where the row shortens it. A `file://` link shows its own path when its text, apart from trailing punctuation, is the link itself or the path the link opens: `/tmp/a.md`, `C:\Users\me\a.md` and `\\server\share\a.md` as written, or a `~/`, `./` or `../` path read as above. A link with any other text, such as `[the docs](file:///tmp/setup.command)`, draws as `the docs (file:///tmp/setup.command)` in plain text, so a reply cannot hide what a click opens behind a harmless name. Under WSL the link goes through `wsl.localhost`, so Windows Terminal opens the file from the Linux side; a Linux terminal under WSLg (GNOME Terminal, Konsole, kitty) gets plain `file:///` links, which it opens itself. Paths link only in a terminal that draws hyperlinks, judged the way Claude Code judges it (`FORCE_HYPERLINK`, Windows Terminal, iTerm2, WezTerm, kitty, Ghostty, VS Code 1.72 and later, and others), so a terminal without them never shows a URL after each path. In a session over SSH (`SSH_CONNECTION` or `SSH_TTY` set) paths and `file://` links stay text, since a file link would open a file on the computer the terminal runs on rather than the one Claude Code runs on. A link longer than the 2048 characters Claude Code draws stays text too. Paths in inline code stay plain, apart from a path without `./` that fills the whole span (below), and the desktop app draws paths and `file://` links as before.

A path written without `./`, like `docs/guide/`, `notes/report.pdf` or `src/app.ts:42`, a bare name like `notes.md`, and a Windows path like `C:\work\plan.md` link once a check finds them on disk, read from the session's project folder as `./` is, the `:42` kept out of the link. So does such a path when it is the whole of an inline code span, like `` `src/app.ts` ``. Words with slashes like `and/or`, and paths that are not there, draw as before. The check is one file-system stat per path and never runs while a reply draws: the reply draws first with the path as plain text, each spelling not seen before is checked once in a batch right after, and the reply redraws with its links when the found ones land. A path found stays found for the session (the last 2000); a path not found is checked again the next time it draws after a tool call, so a file Claude names and then creates links once it exists. Nothing lists a folder, searches or walks up the tree, so a path written from a folder Claude `cd`'d into, relative to that folder, stays text; the session note asks Claude to write paths in full for that reason. Programs and launchers (below) are never checked, and every rule above holds: no links over SSH, in a terminal without hyperlinks, past 2048 characters, or in the desktop app.

Programs and launchers never link, so a click on one cannot run it. A path, a tool row's file or a `file://` link whose last name ends in one of these extensions stays text, a path in the path color and a `file://` link as its text and target, and so does anything inside an `.app` bundle: on macOS `.app`, `.command`, `.tool`, `.terminal`, `.pkg`, `.mpkg`, `.mobileconfig`, `.prefPane`, `.workflow`, `.action`, `.fileloc`, `.inetloc` and `.webloc`; on Windows `.exe`, `.com`, `.scr`, `.pif`, `.cpl`, `.msi`, `.msp`, `.msu`, `.msix`, `.msixbundle`, `.appx`, `.appxbundle`, `.appinstaller`, `.application`, `.appref-ms`, `.vsix`, `.bat`, `.cmd`, `.ps1`, `.psc1`, `.vbs`, `.vbe`, `.js`, `.jse`, `.wsf`, `.wsh`, `.wsc`, `.hta`, `.chm`, `.msc`, `.reg`, `.xll`, `.wsb`, `.diagcab`, `.ahk`, `.au3`, `.lnk`, `.url`, `.scf` and `.settingcontent-ms`; on Linux `.desktop`, `.sh`, `.bash`, `.zsh`, `.csh`, `.ksh`, `.run`, `.AppImage`, `.deb`, `.rpm`, `.snap`, `.flatpak` and `.flatpakref`; and anywhere `.jar`, `.jnlp`, `.py`, `.pyw`, `.pyz`, `.pyzw`, `.pyc`, `.pl`, `.rb` and `.rbw`. Case does not matter, and neither does a trailing slash, a `?query` or `#fragment`, percent-encoding, trailing dots or spaces, or an NTFS `:stream` after the name. So `.js`, `.sh` and `.py` files in a reply or a tool row do not open on click. The check reads names only: a program without one of these extensions, such as a Unix executable with no extension, still links, and an `.html` file still opens in the browser, scripts and all.

Footnotes draw as superscript marks, with the notes under a dim rule at the end of the reply. Click a mark, in a sentence, a list, a quote or a table cell, to see its note in a toast. Point at a note to light every mark that cites it, or at a mark to light its note. Clicks and pointing work where the terminal passes the mouse through, as fullscreen mode does, and in the desktop app. They need Claude Code 2.1.295 or later; earlier versions draw the marks as before.

### Headings, lists, quotes

![Headings, lists, quotes: plain Claude Code on the left, prismantis on the right](docs/compare/headings.png)

Terminals have one font size, so headings stand out through style and color. `headingStyle` picks the look:

| `banner` (default) | `bold` | `underline` | `uppercase` |
|---|---|---|---|
| a box around H1, a heavy rule under H2 | bold in the heading color | `bold` with H1 and H2 underlined | `bold` with H1 in capitals |
| ![banner](docs/headings/banner.png) | ![bold](docs/headings/bold.png) | ![underline](docs/headings/underline.png) | ![uppercase](docs/headings/uppercase.png) |

Lists keep their numbers and nest with `•` and `◦`. Quotes get an accent bar down every line and keep their paragraphs, lists, code, tables and nested quotes, and GitHub alerts (`> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`) draw as colored boxes.

Task lists draw as `[ ]` and `[✓]`, with done items dimmed and struck through. `taskStyle` switches to `ticks` (`○` `✓`), `box` (`□` `✓`) or `progress`, which adds a done-count bar above each list.

![A task list with done items struck through](docs/task-lists.png)

### Your prompts

![Your prompts: plain Claude Code on the left, prismantis on the right](docs/compare/prompts.png)

What you type, at the prompt or through Remote Control, draws in the theme's colors. `promptStyle` picks the look, and `off` keeps Claude Code's own. Task notifications and teammate messages are left alone.

| `bubble` (default) | `wide` | `bar` | `chevron` |
|---|---|---|---|
| ![a prompt in a rounded box](docs/prompts/bubble.png) | ![a prompt in a rounded box across the full width](docs/prompts/wide.png) | ![a prompt with an accent bar](docs/prompts/bar.png) | ![a prompt with a bold chevron](docs/prompts/chevron.png) |

A prompt longer than `promptFold` screen lines (20 by default, a long line counting the lines it wraps to) shows its first lines and a `+N more lines` button that opens it, when the fold hides at least 10 lines; ctrl+o shows it whole. Claude's texts hide the whole blocks that lie between the blocks starting within their first `replyFold` (60) screen lines and those ending within their last `replyFoldTail` (20), so a text that is one long block stays whole, as does one whose fold would hide fewer than 10 lines; those last lines stay after the button, each text between two tool calls folding on its own; only that button opens them, ctrl+o does not.

`clock` adds the time: each prompt shows when you sent it, and the line that closes each turn when it finished (`✻ Baked for 1m 55s · 14:32`). It reads `24h` or `12h`, and a time from another day gets its date. With `promptStyle: off` the time goes in front of Claude Code's own prompt row. Off by default.

| `clock` | on a prompt | and on a turn's last line |
|---|---|---|
| `24h` | ![a prompt bubble that starts with the time it was sent](docs/clock/prompt.png) | ![a turn line that ends with the time it finished](docs/clock/turn.png) |
| `12h` | ![a prompt bubble that starts with 5:45 PM](docs/clock/prompt-12h.png) | ![a turn line that ends with 5:45 PM](docs/clock/turn-12h.png) |

### Right to left

![Right to left: plain Claude Code on the left, prismantis on the right](docs/compare/rtl.png)

Hebrew and Arabic blocks are right aligned, with bullets, numbers and quote bars on the right and table columns mirrored. Code, numbers, paths and links stay left to right inside them. Terminals treat right-to-left letters differently, so prismantis detects yours and sends the letters the way it needs them. `/prismantis demo-rtl` shows every element, and the `rtl` option forces a terminal's handling or turns it off.

## Configure

Open `/config` and look for the **prismantis** rows, or set values in `~/.claude/settings.json`:

```json
{
  "pluginConfigs": {
    "prismantis@prismantis": {
      "options": {
        "theme": "tokyo-night",
        "tableStyle": "grid",
        "headingStyle": "banner",
        "tableHeaderColor": "#ffcc00",
        "numberColor": "cyan"
      }
    }
  }
}
```

Options sit under `options`, keyed by the plugin's install name. Project settings are not read for plugin options.

The options only the fork has take their defaults from `plugin.json` alone, and a missing or invalid value stops the mod with a message naming the option: the icons (`copyIcon`, `runIcon`, `explainIcon`, `replyIcon`, `thinkingIcon`, `toolIcon`, `askIcon`, `agentIcon`, `agentReplyIcon`, `sessionIcon`, `sessionReplyIcon`, each one glyph one terminal cell wide), `askAlign`, `agentAlign`, `agentTint`, `sessionAlign`, `sessionTint`, `talkPreview`, `talkMessageColor`, `toolResults`, `renderLog`, `turnWord`, `replyCopy`, `handoff`, `handoffLayout`, `handoffIndent` (while `handoffLayout` is stacked), `handoffPrompt`, `handoffHighlight`, `handoffBand`, `handoffFold`, `handoffRefused`, `handoffReminder`, `handoffReminderFold`, `steps`, `stepsTitle`, `stepsProblem`, `stepsMarkerWidth`, `openItemsTime`, `placeStyle`, the run options (`handoffRunPane`, `handoffRunTab`, `handoffRunWindow`, `handoffRunBackground`, `handoffRunLook`, `handoffRunFrameShape`, `handoffRunFrameColor`, `handoffRunFill`, `handoffRunNumbers`, `handoffRunStatus`, `handoffRunLine`, `handoffRunPlaceMark`, `handoffRunMoves`, `handoffRunMoveGlyphs`, `handoffRunMoveWords`, `handoffRunMore`, `handoffRunClick`, `handoffRunPaneClose`, `handoffRunFailed`, `handoffRunCommand`, `handoffRunName`), `drafts`, the diff options `diffWidth`, `diffFold`, `diffTint`, `diffWordTint`, `diffToggle`, `diffBorder`, `diffPath`, `createdStyle`, `editErrors` and `editRow`, and `proseCap`, `proseWidth` (while `proseCap` is on), `toolWidth` and `stepMark`. The options shared with upstream, `copyButtonStyle` among them, and every `<token>Color`, the fork's own colors included, keep upstream's reading: an unknown value is ignored.

| Option | Values | Default |
| --- | --- | --- |
| `enabled` | `true`, `false` | `true` |
| `theme` | see [Themes](#themes), or `random` for a new dark color preset each time the mod loads | `catppuccin-mocha` |
| `tableStyle` | `box`, `rules`, `grid`, `minimal` | `box` |
| `taskStyle` | `checks` (`[ ]` `[✓]`, done struck through), `ticks` (`○` `✓`), `box` (`□` `✓`), `progress` (ticks with a done-count bar) | `checks` |
| `promptStyle` | `bubble`, `wide`, `bar`, `chevron`, `off` | `bubble` |
| `clock` | `off`, `24h`, `12h` | `off` |
| `headingStyle` | `banner`, `bold`, `underline`, `uppercase` | `banner` |
| `highlightNumbers` | `true`, `false` | `true` |
| `highlightPaths` | `true`, `false` | `true` |
| `toolRows` | `true`, `false` | `true` |
| `toolStyle` | `chat`, `tree-dim`, `tree-bold`, `classic` | `chat` |
| `toolOutput` | `full`, `quiet` | `full` |
| `copyButtons` | `true`, `false` | `true` |
| `copyButtonStyle` | `inline`, `hover`, `icon` (fork: as `hover`, but a marker with one action copies on click) | `inline` |
| `copyIcon` | the copy marker's glyph, one cell wide (fork), e.g. a Nerd Font icon | `⧉` |
| `runIcon` | the glyph of a hand-off card's run mark, one cell wide (fork), e.g. a Nerd Font icon | `▷` |
| `explainIcon` | the glyph of a hand-off card's mark that asks Claude to explain the command, one cell wide (fork) | `?` |
| `replyIcon` | the glyph before a reply text, one cell wide (fork) | `●` |
| `thinkingIcon` | the glyph before a summary row, the line Claude Code draws between tool calls in place of Claude's thinking or text, one cell wide (fork) | `●` |
| `toolIcon` | the status glyph of a finished tool row, one cell wide (fork); a running call keeps `◌` | `●` |
| `askIcon` | the status glyph of an AskUserQuestion row in place of `toolIcon`, one cell wide (fork) | `?` |
| `askAlign` | with `toolStyle` chat, where an AskUserQuestion row and its answers sit: `left` (with Claude's replies, its glyph in the reply gutter) or `right` (with the other tool rows) (fork) | `left` |
| `agentAlign` | with `toolStyle` chat, where the subagent rows sit (Agent and Task calls and a quiet failure under them, `to subagent: <type> · <summary>` for a SendMessage to one of this session's agents, `from subagent: <type> · <first line>` for its reply, ctrl+o showing the whole message, and a subagent's finished notice): `left` (with Claude's replies, its glyph in the reply gutter) or `right` (with the other tool rows); the type in a `to subagent:` or `from subagent:` row is bold either way, and with `left` a call's name is bold too (fork) | `right` |
| `agentIcon` | the status glyph of the subagent rows (Agent and Task calls, a message to a subagent, a subagent's finished notice) in place of `toolIcon`, one cell wide (fork) | `»` |
| `agentTint` | how much of a subagent row draws in `agentColor`: `row` (the glyph and the whole text, not dimmed), `icon` (the glyph alone, the text drawn like the other rows on its side, dimmed on the right) or `none` (the usual tool row colors); a failed or stopped call or subagent keeps its failure color on the glyph (fork) | `row` |
| `agentReplyIcon` | the glyph of a message from one of this session's subagents (`from subagent: …`), one cell wide (fork) | `«` |
| `sessionAlign` | with `toolStyle` chat, where the rows of messages to and from other Claude sessions sit (`to session: <name> · <summary>`, `from session: <name> · <first line>`, the name in bold): `left` or `right`, as for `agentAlign`; a sender that is not one of this session's agents counts as a session (fork) | `right` |
| `sessionIcon` | the glyph of a message sent to another session, one cell wide (fork) | `⇢` |
| `sessionReplyIcon` | the glyph of a message from another session, one cell wide (fork) | `⇠` |
| `sessionTint` | how much of a session message row draws in `sessionColor`: `row`, `icon` or `none`, as for `agentTint` (fork) | `row` |
| `talkPreview` | `true`, `false`: whether a message row to or from a subagent or session shows a sent message's summary, or its first line when it has none, or a received message's first line, after the name; off, the row ends at the name (fork) | `true` |
| `talkMessageColor` | the color of a message's own text on those rows, its preview and the opened message: `row` (the row's `agentColor` or `sessionColor`) or `plain` (the `codeText` color, the head and the name keeping the row's color) (fork) | `row` |
| `toolResults` | with `toolStyle` chat, the result lines Claude Code draws under a tool row (a loaded skill, the answers to a question; not shell output or edit diffs): `folded` (hidden until the row is clicked or the transcript is expanded with ctrl+o) or `shown`; a background launch's type and description are part of its row, not a result, so they never fold; the lines prismantis draws itself (a question's answers, a quiet failure) sit under the row on its side, following `askAlign`, `agentAlign` and `sessionAlign`, while the rest stay where Claude Code draws them, as it refuses a sized box above its own drawing; a failed call's result is always shown, except a question you declined or a call you interrupted, which fold like the rest, and an interrupted call's result drawn before its row shows, as its interruption is not known yet (fork) | `shown` |
| `promptFold` | lines, a whole number from 1 to 1000, empty never folds: a prompt you wrote that runs past this many screen lines, a long line counting the lines it wraps to, shows its first lines and a `+N more lines` button that opens it, but only when the fold hides at least 10 lines, so a prompt a few lines past the limit draws whole; ctrl+o shows it whole, a paste counts as the three lines its closed frame takes, opened or not; with `promptStyle: off`, Claude Code's own row draws those first lines, a paste as its plain lines, with a `show more` button under it, and opened, the row is Claude Code's own again, which cuts a long prompt in the middle itself; and an invalid value stops the mod with a message naming it (fork) | `20` |
| `replyFold` | lines, a whole number from 1 to 1000, empty never folds: a text Claude writes that runs past this many screen lines (a long line counting the lines it wraps to at the window's width, or `proseWidth` for prose while `proseCap` is on, a table or diagram counting its source lines, not the rows it draws, and a blank line between blocks as one) shows the blocks that start within the limit and those that end within its last `replyFoldTail` lines, each whole (a long code block keeps its own fold), unless that hides fewer than 10 lines, so a text a few lines past the limit draws whole, with a `+N more lines` button between them that only a click opens, not ctrl+o; each text between two tool calls folds on its own, a hand-off card at its end stays drawn, the copy button still copies the whole text, and an invalid value stops the mod with a message naming it (fork) | `60` |
| `replyFoldTail` | lines, a whole number from 0 to 1000: how many lines at the end of a text folded by `replyFold` stay drawn after its button; a text whose first `replyFold` and last `replyFoldTail` lines cover it all, or leave fewer than 10 lines between them, is not folded, and an invalid value stops the mod with a message naming it (fork) | `20` |
| `renderLog` | `true`, `false`: for diagnosing a drawing, one line per distinct element Claude Code asks to draw (component, tool, origin, flags, prop names, start of the text) in `~/.claude/debug/prismantis-render-<session id>.log`, the last 3000 lines; a failed write shows a toast naming the path and stops the log (fork) | `false` |
| `replyCopy` | `message` (a button under each multi-block message), `footer` (fork: terminal only, an icon after the turn footer copying the turn's final answer) | `message` |
| `turnWord` | a fixed word for the turn footer, drawn without `✻` (fork): `Ran` gives `Ran for 5m 54s` | Claude Code's word |
| `compaction` | `true`, `false`: on every compaction of the main session (`/compact` with or without instructions, an automatic one, or one a plugin starts), add guidance to the summarizer's instructions (goal, status, next step and whether you agreed to it, decisions and failed approaches, fact apart from assumption) and attach your own typed messages after the summary, verbatim, newest first, up to about 2k tokens, with pasted blocks cut and replies under three words skipped, shown as one dim `⚲ prismantis keeps N of your messages across this compaction` line with a `show` button; a subagent's compaction is left alone; after a `/compact` you typed, Claude checks the summary against git and the plan file, then asks you how to continue (fork) | `true` |
| `handoff` | `true`, `false` (fork, see [Hand-off cards](#hand-off-cards)) | `true` |
| `handoffLayout` | `stacked` (the Claude Command or Terminal badge on its own line above each command), `column` (the badge in its own column) (fork) | `stacked` |
| `handoffIndent` | with `handoffLayout` `stacked`: a whole number of columns from 0 to 8 to indent each command under its badge (fork) | `6` |
| `handoffPrompt` | `true` (a dim `❯` or `$` before each hand-off command, never copied), `false` (fork) | `true` |
| `handoffHighlight` | `true` (hand-off commands highlighted like code), `false` (fork) | `true` |
| `handoffBand` | `true` (each hand-off command on a band to the card's right edge; needs a preset theme), `false` (fork) | `true` |
| `handoffFold` | lines, a whole number from 1 to 1000, empty never folds: a hand-off command past this many screen lines shows its first lines ending in `…` and a `show full command` button; copy, run and copy all take the whole command; an invalid value stops the mod with a message naming it (fork) | `4` |
| `handoffRefused` | `count` (one red line with the number of problems), `problem` (one red line holding the first problem), `entries` (one red line naming the `CLAUDE:` and `CMD:` lines of the block, or the count when it has none), each with a `show` button that opens the full drawing, or `full` (a red line per problem, one naming where the format is, then the block as code): how a ` ```handoff ` block with a problem draws (fork) | `count` |
| `handoffReminder` | `inline` (one folded ◈ line under the reply; prismantis adds a call to its own `remind` tool at the end of the reply, so Claude fixes it in the same turn, with no prompt row), `next` (the same line; Claude reads the words beside your next message, with no extra turn) or `prompt` (the whole reminder as a prompt in prismantis's name, drawn by Claude Code, never folded): where the reminder about a refused ` ```handoff ` block or a slash command named outside a card goes (fork) | `inline` |
| `handoffReminderFold` | `disclosure` (◈ ▸ prismantis reminder: and what to fix; a click anywhere opens the words), `button` (◈ prismantis reminder to Claude with a ▸ show button) or `preview` (◈ ▸ and the start of the instructions themselves, cut at the edge; a click opens all of them, ▾ folds them): how the folded reminder line looks with `handoffReminder` `inline` or `next` (fork) | `disclosure` |
| `steps` | `true`, `false`: give Claude the steps tool, which draws a set of things for you to do as numbered step cards, each naming where it happens; `false` removes the tool (fork) | `true` |
| `stepsTitle` | `strip`, `tint`, `rule`: how the title of a set of steps draws; see [Step cards](#step-cards) (fork) | `strip` |
| `stepsProblem` | `beside`, `under`, `corner`, `onFail`: where a step card's ✎ goes: right of the ○, on the line under it, at the card's top-right beside its icons, or right of the marker only once the step is marked ✗; see [Step cards](#step-cards) (fork) | `corner` |
| `stepsMarkerWidth` | `three`, `two`, `one`: how many cells the click target of a step's ○ and ✎ takes; the number column is as narrow as the marks allow (fork) | `two` |
| `openItemsTime` | `right`, `elapsed`, `clock`, `both`: when each row of the open-items band was handed to you: the time since at the row's right end, the time since before the text, the time of day before the text, or both before the text (fork) | `right` |
| `placeStyle` | `underline`, `chip`, `tint`, `text`: how hand-off and step cards draw a place name; see [Hand-off cards](#hand-off-cards) (fork) | `underline` |
| `handoffRunPane` | `true` (every terminal command of a hand-off card and every terminal step of a step card shows the same run buttons, the ones switched on here; a `▷ pane` button: typed into the lowest WezTerm pane left of Claude Code when it is an idle shell, else run in a new pane split under it, or on the left when there is none), `false` (fork) | `true` |
| `handoffRunTab` | `true` (a `▷ tab` button: runs the command in a new WezTerm tab), `false` (fork) | `false` |
| `handoffRunWindow` | `true` (a `▷ window` button: runs the command in a new window of the default terminal: xdg-terminal-exec, else x-terminal-emulator, Terminal on macOS), `false` (fork) | `true` |
| `handoffRunBackground` | `true` (a `▷ bg` button: runs the command with no terminal, in a session of its own, its output live in the card; a command that reads the terminal, such as `sudo` asking for a password, fails there with its own message, so use `▷ pane` for it; `■` stops it, `↧ band` moves the output above the prompt (10 rows at most, head and status included, the open items stacked under it, Claude Code's band scroll showing the rest), `↦ pane` into a side pane, `↥ card`, or the `×` at the end of its line in the band, back; the run button pressed last is marked, see `handoffRunPlaceMark`), `false` (fork) | `true` |
| `handoffRunLook` | how a bg run's output lines stand apart: `fill` (a background colour of their own, set by `handoffRunFill`; mono draws the frame), `frame` (a frame, set by `handoffRunFrameShape` and `handoffRunFrameColor`) (fork) | `fill` |
| `handoffRunFrameShape` | the frame's shape with `handoffRunLook` `frame`: `single`, `round` (like the card), `bold`, `double`, `classic` (`+-|`), `left` (a `│` bar down the left only) (fork) | `single` |
| `handoffRunFrameColor` | the frame's colour with `handoffRunLook` `frame`: `dim` (dim grey), `accent`, `card` (the card's own border colour), `distinct` (the theme's heading colour) (fork) | `dim` |
| `handoffRunFill` | the colour behind a bg run's output lines with `handoffRunLook` `fill`: `accent` (the theme's accent, tinted), terminal blacks (`black` `#0c0c0c`, `coal` `#121212`, `charcoal` `#1a1a1a`, `ink` `#181825`, `night`: the theme's background darkened), a tint of a theme colour (`grey`, `link`, `heading`, `string`, `added`, `removed`, `number`) or a light fixed hue (`red`, `orange`, `yellow`, `green`, `teal`, `blue`, `violet`, `pink`) (fork) | `coal` |
| `handoffRunNumbers` | each output line's number in the run, dim: `dotted` (`42 ┊ text`), `off`, `bar` (`42│ text`), `thin` (`42▏ text`) (fork) | `dotted` |
| `handoffRunStatus` | the background behind a run's status line, nothing else: `none`, `soft` (a faint grey band), `strong` (a clearer grey band), `tint` (a band tinted with the theme's accent) (fork) | `tint` |
| `handoffRunLine` | what a run's status line says; it names no place, as the run button pressed last is marked instead, and it is never cut: `brief` (`✓ exit 0 · 0.4 s · ended at 18:28`), `compact` (`✓ 0 · 0.4 s · 18:28`), `icons` (`✓ 0.4 s`), `two` (`✓ exit 0`, then `took 0.4 s · ended at 18:28` dim under it) (fork) | `brief` |
| `handoffRunPlaceMark` | how the run button pressed last on a terminal command is marked, showing where its run ran: `purple` (`#b48ead`, bold), `chip` (inverse), `bold` (bold and underlined), `dot` (a `●` before it), `accent` (the theme's accent, bold) (fork) | `purple` |
| `handoffRunMoves` | where a bg run's move buttons sit: `status` (right end of its status line), `column` (stacked left of the output lines), `aside` (stacked right of them) (fork) | `status` |
| `handoffRunMoveGlyphs` | the icon on a bg run's move buttons: `tees` (`↧` band, `↦` pane, `↥` card), `bars` (`⤓ ⇥ ⤒`), `hollow` (`⇩ ⇨ ⇧`), `places` (`▁ ▕ ▔`), `tacks` (`⊥ ⊣ ⊤`), `none` (fork) | `tees` |
| `handoffRunMoveWords` | how the word on the move buttons looks: `plain`, `brackets` (`[band]`), `chip` (on a filled chip), `underline`, `none` (the icon alone; with `handoffRunMoveGlyphs` `none` the word stays) (fork) | `plain` |
| `handoffRunMore` | the control that opens the kept output of a bg run, its last 200 lines: `tail` (a dim `⋯ N more` at the end of the last line), `button` (`[ show all N lines ]` under the lines, `[ show the last 200 of N lines ]` once it printed more), `earlier` (a dim `↑ N earlier lines` above them), `corner` (a small `⋯ N` at the end of the status line), `arrow` (a `▸` before the status line, `▾` once open) (fork) | `tail` |
| `handoffRunClick` | what a click anywhere in a bg run's output box does: `all` (shows the kept output, its last 200 lines, a second click the last 3 again), `none`, `fold` (hides the lines behind one `▸ N output lines hidden` line) (fork) | `all` |
| `handoffRunPaneClose` | what the side pane a bg run was moved to does when the run ends: `stay` (it stays open), `close` (it closes and the output goes back to the card, if the pane never had the keyboard during the run) (fork) | `stay` |
| `handoffRunFailed` | what a terminal command's band row does when its run from the card ends with a non-zero exit code: `keep` (the row comes back with a failure mark in place of its `$`, and Claude gets a report with the command, the exit code and the last lines of a bg run's output, sent once Claude is idle; a later run that succeeds closes it), `close` (the row closes at the press, however the run ends) (fork) | `keep` |
| `handoffRunCommand` | the program and arguments that open a terminal, `{cwd}` for the session's folder; set, it adds one more run button; empty adds none (fork) | empty |
| `handoffRunName` | one word, the custom run button's name while `handoffRunCommand` is set (fork) | `custom` |
| `drafts` | `true`, `false` (fork, see [Draft cards](#draft-cards)) | `true` |
| `diagramHints` | `true`, `false` | `true` |
| `issueHint` | `true`, `false` | `true` |
| `rtl` | `auto`, a terminal (`warp`, `kitty`, `apple-terminal`, `iterm`, `ghostty`, `wezterm`, `vscode`, `alacritty`, `windows-terminal`, `gnome`, `konsole`), `off` | `auto` |
| `mermaid` | `true`, `false` | `true` |
| `mermaidAscii` | `true`, `false` | `false` |
| `pieStyle` | `round` (a circle with a legend), `bars` (one bar per slice) | `round` |
| `latex` | `true`, `false` | `false` |
| `releaseNotes` | `true` (answer `/changelog [version]` with the grouped view described in [Release notes](#release-notes)), `false` (Claude Code's own picker) (fork) | `true` |
| `notesTerms` | comma-separated `term:look:color` items, each term its own color: look `bold`, `badge`, `tint` or `underline`, color a theme color name (`accent`, `bullet`, `emphasis`, `inlineCode`, `codeFlag`, `heading`, ...) or a color such as `#e5c07b`; plurals and -ed or -ing forms match, an all-lowercase term any case, one with a capital only as written; an invalid item stops the mod with a message naming it (fork) | `mod:bold:bullet, mcp:bold:emphasis, hook:bold:inlineCode, sandbox:bold:codeFlag, vim:bold:heading` |
| `notesHidden` | platform groups you do not use, as `Name: word, word; Name: word`: an entry naming one, and none of `notesPlatforms` or `notesTerms`, or a tag naming one, moves to the folded group at the bottom under its group's name (fork) | `Windows: Windows, WSL, PowerShell; Apple: macOS, Mac, Apple, iOS, iPadOS, iPad, iPhone, Xcode; Mobile: mobile, Android; Cloud providers: Vertex, Bedrock, Foundry` |
| `notesPlatforms` | the platforms you use, from `linux`, `macos`, `windows`, `wsl`, `ios`, `android`: they share one group near the top, titled with their names; each keeps an entry in place when it also names a hidden one, and is marked as `notesPlatformMark` says; empty marks none; any other name stops the mod with a message naming it (fork) | empty |
| `notesPlatformMark` | how those platform names are marked, as `look:color` (looks and colors as in `notesTerms`) (fork) | `tint:accent` |
| `notesCommandColor` | the theme color of /commands in release notes: `link`, `codeString`, `emphasis`, `codeFlag`, `inlineCode` (fork) | `link` |
| `notesKind` | how the kind of change reads: `column` (the verb in a dim column), `column-added` (the same, Added in the `notesAdded` color), `glyph` (+ ✓ ↑ ~ − ↻ dim as the bullet), `glyph-added` (the same, + and Added in the `notesAdded` color), `glyph-column` (both, Added in the `notesAdded` color) (fork) | `glyph-column` |
| `notesTagStyle` | how a tag shows inside the subject it joined, in the platforms group when `notesPlatforms` names more than one, and in the group of platforms you do not use: `sub` (a dim subheading per tag, there under its group's name, as Cloud providers · Bedrock), `label` (dim after the entry), `lead` (dim before the entry), `none` (fork) | `sub` |
| `notesAdded` | how the + and the word Added stand out when `notesKind` marks Added: `green` (the soft green of added diff lines), `bright` (the brighter green of code strings), `strong` (the soft green, bold) (fork) | `green` |
| `notesSmallTags` | where a tag with no subject goes: `own` (a group of its own, however small), `other` (with one or two entries, into Other under the tag name) (fork) | `own` |
| `notesWidth` | how wide `/changelog` draws: `text` (the entry text as wide as reply text, the kind of change and [?] outside it), `row` (the whole row as wide as reply text), `full` (the whole terminal); long entries wrap within it, later lines indented by two, and group lines are cut with … (fork) | `text` |
| `notesAsk` | where the [?] of each entry sits: `edge` (a column at the right edge), `after` (right after the entry's last word) (fork) | `edge` |
| `<token>Color` | any color, see below | theme |
| `diffStyle` | `card` (rounded box, tinted lines), `full` (no box, lines tinted across the width), `marks` (no tint, colored `+` and `−` marks), `bar` (no tint, a colored `▌` before each changed line) | `card` |
| `diffWidth` | `fit` (a card as wide as its lines), `full` (fork: every card spans the window) | `fit` |
| `diffFold` | `none`, `open` (fork: a click anywhere on the card folds it to its head line, starts open), `folded` (fork: starts as the head line, a click opens it) | `none` |
| `diffTint` | percent of the diff color in a changed line's background, 0 to 60; 0 tints only the changed words (fork) | empty (30 dark, 20 light) |
| `diffWordTint` | percent of the diff color laid over a changed word's line tint, 0 to 90 (fork) | empty (30) |
| `diffBorder` | `true`, `false`: the card's border; with `diffBackgroundColor` gives border, fill, both or neither (fork) | `true` |
| `proseCap` | `true`, `false`: wrap paragraphs, lists, quotes and alerts at `proseWidth`; headings, code, tables, diagrams, figures and cards keep the whole width (fork) | `false` |
| `proseWidth` | columns, a whole number from 40 to 200; required while `proseCap` is on, an invalid value stops the mod with a message naming it (fork) | `90` |
| `toolWidth` | columns, a whole number from 40 to 400: with `toolStyle: chat`, tool rows line up on the right edge at this many columns, or at the window's edge when the window is narrower; an invalid value stops the mod with a message naming it (fork) | empty (the window's edge) |
| `diffToggle` | `card` (a click on the card toggles it), `row` (fork: a click on the Edit or Write row toggles it; folded, the card is not drawn; open, only its lines) | `card` |
| `editRow` | `path`, `file` (fork: the folder dim, the file name highlighted, then `+N −M`) | `path` |
| `stepMark` | `true`, `false`: a dim thin rule `─` across the window above each text written after a tool call in its turn, the answer included, so each step reads as a block; text right after a step that only handed off a card gets none; summary rows and a question row with `toolStyle` chat and `askAlign` left get one too, the summary rows drawn dim. A row's mark is set live when it first draws and never changes; rows from before the session are read from the transcript (the last 500 turns), where a line that was a step in one turn and not in another is never marked (fork) | `false` |
| `editErrors` | `shown` (a failed Edit or Write prints its error under its row), `folded` (fork, with `diffToggle: row`, a `diffFold` other than `none` and `toolOutput` not `quiet`: the error sits behind the row like a diff, the row's `failed` telling) | `shown` |
| `createdStyle` | `preview` (first lines under `Created path`), `card` (fork: drawn as an edit's card, same width, border and whole-card fold, on `createdBackground`, its first 20 lines, or all of them under 30) | `preview` |
| `diffPath` | `true`, `false`: the edited file's path before `+N −M` on an edit's card (fork) | `false` |
A color is hex (`#a6e3a1`, `#fc0`), `rgb(166,227,161)`, `ansi256(114)` or a name (`green`, `cyanBright`). Values that don't parse are ignored. Every token has a `<token>Color` option and a row in `/config`:

| Token | Colors |
| --- | --- |
| `accent` | reply bullet, H3+ headings, quote bar, running tool dots |
| `heading` | H1 and H2 |
| `strong` | **bold** text, `strong` in figures |
| `emphasis` | *italic* text, variables, attribute names |
| `inlineCode` | `inline code` |
| `codeText` | code block text |
| `codeCommand` | shell commands, functions, class names, keys |
| `codeFlag` | `--flags`, keywords, failures |
| `codeString` | strings |
| `codeComment` | comments, the code block's language label, `dim` in figures |
| `link` | links, URLs, properties, tags |
| `path` | file paths, regexes |
| `number` | numbers, versions, durations, done dots |
| `quote` | quote text |
| `rule` | rules, diff card borders, chart gridlines |
| `tableHeader` | table header cells |
| `tableRule` | table rules |
| `bullet` | list bullets and numbers |
| `diagram` | diagram lines, `accent` in figures |
| `diagramText` | diagram labels, LaTeX formulas and figure text |
| `diffAdded` | added diff lines: their tint, `+` marks and count (the theme's own green) |
| `diffRemoved` | removed diff lines: their tint, `−` marks and count (the theme's own red) |
| `diffBackground` | a diff card's background, the added and removed tints mixed into it (fork; unset: the terminal's) |
| `createdBackground` | a created file's card background with `createdStyle: card` (fork; unset: `diffBackground`) |
| `turnDuration` | the whole `✻ Worked for 8s · 14:32` line (unset: words in `codeComment`, duration and time in `number`) |
| `replyBullet` | the `●` before each reply (unset: `accent`) |
| `ask` | an AskUserQuestion row's glyph (unless the call failed), its name with `askAlign` left, and its questions' headers; picked answers keep `number` (unset: `accent`; fork) |
| `agent` | the subagent rows' glyph (Agent and Task calls, messages to and from this session's subagents, a subagent's finished notice; not when the call or the subagent failed or was stopped) and the parts `agentTint` names (default `blue`; empty: `accent`; fork) |
| `session` | the glyph of messages to and from other Claude sessions (not when a send failed) and the parts `sessionTint` names (default `magenta`; empty: `accent`; fork) |
| `heading1` … `heading6` | one heading level each (unset: `heading` for H1 and H2, `accent` for H3+) |

## Troubleshooting

- **A setting or update didn't take:** run `/reload`. A session keeps what it loaded.
- **A diagram shows as code:** its source is over 80 lines or 8,000 characters, it's wider than the window, it doesn't parse, or `mermaid` is off. Widen the terminal or split the diagram.
- **A figure shows as code:** it is still streaming, it has more than 80 lines, a line is wider than the window or than 100 columns, or a line holds a glyph, character or markup that would not draw as written; the dim line above it names the line (see [Figures](#figures)). A frame that is slightly off draws as written, never as code. Widen the terminal, or ask Claude to fix the glyph or the markup.
- **No `⧉ html` on tables:** you're over SSH, in the desktop app or VS Code, or on Linux with no graphical session. `⧉ md` and `⧉ art` still work.
- **`⧉ html` copied plain text only:** CopyQ isn't running, or the clipboard helper failed. The toast says why.
- **Clicking a copy button selects the word "copy":** your terminal copies on select. Use `/prismantis copy`.

## Limits

- The parser covers what Claude writes (headings, lists, tables, fences, quotes, emphasis, links). It's not full CommonMark: HTML draws as plain text, and a quote ends at the first line without `>`.
- Widths count CJK and emoji as two columns. Terminals disagree on a few emoji, so those can still be off by one.
- Languages outside the 24 above draw in `codeText`.
- Tested by hand in the macOS terminal; CI runs the tests on macOS, Linux and Windows. The desktop app, VS Code and mobile use the same mod API but are not checked by hand yet.

<details>
<summary>For LLMs and agents</summary>

To change the code, read [AGENTS.md](AGENTS.md) instead.

- **What it is:** a Claude Code mod (function hooks in TypeScript) that redraws assistant replies, slash-command output, tool rows, the turn footer and user prompts. It changes how things look, and with `diagramHints` on (the default) it also asks Claude to build a reply around pictures when they make it easier to grasp, with the core on the first screen as a picture or a sentence. The one thing it sends the model is the optional diagram hint below.
- **Install:** `/plugin marketplace add NahumLitvin/prismantis`, then `/plugin install prismantis@prismantis`. Needs Claude Code 2.1.287+. Changes apply after `/reload`.
- **Configure:** `/prismantis theme <name>` and `/prismantis setup` set options at runtime. Every option is a key under `pluginConfigs["prismantis@prismantis"].options` in `~/.claude/settings.json` (or a row in `/config`), then `/reload`. Options and defaults are in the [Configure](#configure) table; the machine-readable source is `userConfig` in [.claude-plugin/plugin.json](.claude-plugin/plugin.json). Color values that don't parse are ignored.
- **Side effects:** no network. Programs it runs: the `⧉ html` clipboard helper (`/usr/bin/osascript` on macOS, `copyq` on Linux, 5 second timeout, only on a click), and `ratex-render` while `latex` is on. With `diagramHints` on, it adds about 660 tokens of model-only context (about 740 while `latex` is on) to each prompt you type and each prompt another plugin sends, as broken down under [Diagram hints](#diagram-hints).
- **Turning it off:** `"enabled": false`, or disable the plugin in `/plugin`.
- **For other mods:** `$.prismantis.markdown({ surface, text, columns })`, typed in [types/index.d.ts](types/index.d.ts). See [Other mods](#other-mods).

</details>

## Roadmap

Planned features are on the [roadmap board](https://github.com/users/NahumLitvin/projects/2), one issue each. Give an issue a 👍 to vote for it, or open one for what you miss.

## Develop

```bash
git clone https://github.com/NahumLitvin/prismantis
claude --plugin-dir ./prismantis
```

Edits hot-reload in that session. Before a PR run `claude plugin validate .` and `claude plugin test .`, and print [docs/demo.md](docs/demo.md) to check the look. `npm --prefix scripts run bench` times a full render of the demo reply, so speed claims can be checked on any machine. The full rules and verify loop are in [AGENTS.md](AGENTS.md).

### Other mods

Other mods can draw markdown in the user's theme with `$.prismantis.markdown`. Pass the surface, the text and the content width in columns.

- It answers the tree to draw, or `undefined` when prismantis is disabled or the text holds nothing to draw.
- It throws when prismantis isn't installed, so call it in a `try`.
- Prismantis draws at least 20 columns wide. Copy buttons are left out, because a button can't cross from one mod to another.

```tsx
let drawn
try {
  drawn = await $.prismantis.markdown({ surface: e.surface, text, columns: e.props.bodyColumns })
} catch {}
return drawn ?? <Markdown text={text} />
```

The types are in [types/index.d.ts](types/index.d.ts). List prismantis under `dependencies` in your `plugin.json` and Claude Code lays them into your `.claude-plugin/types/`. When prismantis is optional, declare the noun in your own contract instead:

```ts
declare module 'claude-code' {
  interface EngineInterface {
    prismantis: {
      markdown: (args: { surface: RenderSurface; text: string; columns: number }) => Promise<RenderElement | undefined>
    }
  }
}
```

## Author

Built by [Nahum Litvin](https://github.com/NahumLitvin), who writes about running untrusted code in production at [catchkill9.dev](https://www.catchkill9.dev/).

## License

[MIT](LICENSE). Bundled third-party code is listed in [THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md).
