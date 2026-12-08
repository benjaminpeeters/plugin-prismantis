---
name: user-test
description: Hand the user a live test or a look choice for prismantis that they can follow without effort - a /prismantis try trial with a band of option buttons for choosing between looks, and steps-tool cards for a test they run by hand in a real session. Use it before you ask the user to try, click, check, compare or pick anything in prismantis, whenever a change needs their eyes, when a feature has more than one plausible look, or when you are about to describe styles, show a mockup or write test instructions in prose.
---

# User test

The user judges prismantis by looking at it in a real Claude Code session and clicking. Everything here exists to make that one glance and a few clicks, never reading and retyping.

## Real visuals only

Show a look or a behaviour in a real session that the user opens, drawing the real case under test. Never a text mockup, an ASCII preview or a description in prose: the user cannot make a visual decision from those, and said so. If the real thing cannot be drawn yet, build it first.

## A look choice is a trial

The rules are in AGENTS.md, sections "Rules" (top 3 or 4 styles behind one option) and "Choosing a look live".

A fix to what is drawn with more than one possible layout is a look choice too (AGENTS.md, "Choosing a look live"): build the trial, never pick in code, even when a brief asks you to.

How it works here:

- The user types `/prismantis try <feature>` to draw the baseline (option 1 of every variable), or `/prismantis try <feature> <variable><n> ...` to draw a mix; variables combine. A wrong word prints the full list of variables, options and checks; `/prismantis try` alone lists the open trials, or answers "No trial is open right now." when none is registered.
- The command opens a band above the prompt with one row of buttons per variable, then the trial's checks and a "send results" button. Each check takes one mark: ✓ works, ✗ fails, ~ likely but not sure, ◐ works in part, ? the point of the check is unclear, – could not assess it; ○ is not marked. Each look row has ◇ to choose its current option as the user's pick (x on the ring; ◆ once chosen, and switching the option takes the choice back); the head counts "rows chosen n/m". All writing happens in the prompt box, as in nod: ✎ on any row, a variable or a check (or e on the ring), puts `/prismantis note <variable or check id> ` at the head of the prompt, keeping any draft after it, and Enter adds the text as a comment on that row, shown under it; `/prismantis note <text>` (or n) adds a note on the whole run. Notes add up, numbered when more than one; `/prismantis note [<row>] -<n>` removes note n of that row or of the run. A first word that is a variable name or check id names the row (`checkedSpec` refuses a check id equal to a variable name); a number that is no check id is refused. ? (or the "? legend" chip on the tab row) shows the legend, on its own background: the symbols, how notes work and the keys. Nothing reaches Claude, an empty text is refused, and a refusal (no open band, an unknown check) puts the typed command back in the prompt. Send sends one line: the run head, every variable with its option and whether the user chose it (✓ chosen, ? not chosen), every mark, then the comments (rows first, then checks, each row's comments in order) and the run notes in order, all as JSON strings, so a comma or quote inside one stays unambiguous: `Table looks trial 2: tableEdge2, picks: tableEdge2 square ✓, tableHeader1 bold ?, checks: 1 ✓ 2 ✗ 3 ~ 4 ○, comments: tableEdge "too bright" 3 "lands one line low", note: "mostly fine"`. Without `to`, the line goes into the test session's own prompt. With `to <session id>` anywhere among the words, the button reads "send to <first 8 characters>" and delivers the line to that session through `$.session.send`, and the band then shows "sent" or "not sent: <reason>". It never falls back to the prompt. A change of pick or check clears that note, so a new send is needed.
- Once ctrl+x tab puts the keys on the band: j and k move the ring from row to row (Tab and the arrows move it element by element), Enter presses, a digit picks in the row the ring is on (an option, or a check's mark in the order above), x chooses that row, t switches looks and checks, e comments on the row under the ring, n writes the run note, s sends, p (or the ⇱ pane / ⇲ band button in the head) moves the trial between the band and a pane beside the transcript: exactly one of the two holds the form, drawn the same way in both, and the place is run state kept across reloads. The band shows one tab at a time, one line per check (the full text shows under the rows while the ring is on it); a band taller than its area scrolls with Claude Code's own window (wheel and keys). Claude Code's `[-]` (ctrl+x ctrl+a) folds it; the band has no fold or close control of its own. It ends when another trial starts or with `/prismantis try close`, survives a reload and an option change, and `/prismantis try last` brings back the last run's band and draws it again. The band's looks are fixed in code (tint ground, chips, section title rule, plain labels, options in columns, three-cell click targets for one-glyph buttons); with the legend open, the legend takes the place of the rows when both would not fit, so opening the legend does not make the band scroll. A click on an option redraws the trial in place, so the user never retypes a command.
- Offer 5 or 6 really different options per variable (layout, structure, what is shown), not colour tweaks: the user picks between ideas, and shades are tuned later.
- Every option draws the same real content, so the only difference on screen is the variable.
- Once the user picks a variable, take it out of the trial in the same change: fix it in code, or make it a real option with the pick as default (AGENTS.md "Adding an option"), and add `{ feature, variable, pick, decided }` (the trial name and the date, `YYYY-MM-DD`) to `DECIDED` in `hooks/trials.tsx`, which checks the list itself at load. `checkedSpec` refuses a trial that offers a variable decided under its own name; since `TRIAL_SPECS` is checked at module load, the hooks module then fails to load, and with it the plugin and every test that runs a command or mounts a drawing: a decided row is never asked again. Only open variables stay listed, so the band shrinks as decisions land.
- A trial sent back without a pick: build what the comment asks, in the user's words, and keep every option they did not reject (AGENTS.md "Choosing a look live").
- A check the user confirms (✓) is removed from the spec in the change that confirms it and never returns. A new round holds only what is still open (a ✗, ~, ◐, ? or – mark, an unpicked variable) or new; a feature with nothing open gets no test.
- Before the merge, remove any trial whose variables are all decided, with its spec, draw function and content.

### Adding a trial

All trials share `hooks/trials.tsx`: parsing the words (`readPicks`), the list (`trialList`), the band and its pane, with their keys (`drawTrialForm` and `bandKey`, both in `hooks/trial-band.tsx`), clicks (`pickInRun`, `selectInRun`, `markInRun`, `checkInRun`), notes (`readNote`, `noteInRun`), the one-line results (`checkSummary`), the head line (`trialHead`, which `readHead` matches to redraw the command output) and the line per variable saying what the current pick means (`pickNotes`). Do not write another band.

1. In a pure file such as `hooks/<feature>-trial.ts`, export a `TrialSpec`: `name` (the word after `try`), `title`, `variables`, each `{ name, what, options }` with options `{ short, say }`, and `checks`, each `{ id, text }`: what the user should verify live, one short line each. Variable names are letters only, since `<name><n>` is parsed as letters then digits; name a variable after the option it decides (`tableEdge`), and never offer one that `DECIDED` lists for the same trial name. `short` is the button label, `say` the line that explains it. Type the spec as `TrialSpec<'a' | 'b'>` over its variable names. Add a function from picks (`{ variable: n }`, baseline variables left out) to the look, reading each pick through `chosen(YOUR_SPEC, picks)('a')`, which throws on an unknown variable or option.
2. In `hooks/register.tsx`, declare the draw function `($: EngineInterface, view: TrialView) => Promise<RenderElement[]>`. It turns `view.picks` into the content of the trial. It lives in register.tsx because it takes `$`.
3. In `hooks/register.tsx`, add the spec to the module constant `const TRIAL_SPECS = checkedTrials<TrialSpec>([...])`, checked once at load, and one line to `drawTrialContent`: `if (name === 'yours') return drawYours($, view)`. `trialsOf($)` only attaches `draw: view => drawTrialContent($, spec.name, view)` to each checked spec, so nothing else changes. The dispatch is a named function, not a table of draws, because the engine refuses `$` passed to anything but a function declared at the top of register.tsx; a spec with no line there throws on its first draw. `checkedTrials` throws when two trials share a name, and runs `checkedSpec` on each, which throws when the spec offers a variable `DECIDED` lists for its trial name, a variable name is not letters only or appears twice, a variable has no options, a check id appears twice or holds anything but letters, digits, - and _, a check id equals a variable name, the spec has no variables, or the trial is named `last` or `close`. The closure keeps `$` out of the object, since a `$` put in an object stops the hooks module from loading. Command, list, band, checks and drawing then work: `drawTrial` draws the `trialHead` line and `pickNotes`, then calls the feature's `draw` under them. Remove the spec and its `drawTrialContent` line once every variable is decided. Tests of the band itself use a spec defined in the test files and draw `drawTrialForm` directly; no trial is registered in the product for tests.

## A live test runs through the band

A live test hands the user a trial whose band holds both the look options and the checks: open a session, run the trial command, click through the options and the checks, press send. Put every yes-or-no thing to verify in the spec's `checks`, not in `check` or `tell` steps; a typed "tell me" is only for an open question.

Send the results to yourself. Before writing the steps, get your own session id with `echo $CLAUDE_CODE_SESSION_ID`, and write the trial command with it: `/prismantis try <feature> to <your id>`. One click on send then delivers the result line to your session as a peer message from prismantis, so the user pastes nothing back. If the user's session runs in another permission mode than yours, the message may wait in your session for the user's approval; that is expected, not a failure. If the band says "not sent", its reason says why: fix the id, or ask the user to paste the line.

Hand that over with the steps below. The steps cover getting there (the session, the command); the band covers judging.

## A test is a steps call

Use the `steps` tool for every test and for every trial hand-over. Its rules and an example are in `skills/steps/SKILL.md`, and the tool refuses most mistakes. What the user insists on beyond those:

- One call per test set, with a `title` and a `label`. At most one line of context outside the call: anything in prose gets missed.
- Every action is its own step, in order. If the user has to do 5 things, they see 5 steps.
- Every step says where it happens. A new place is opened by a step and named once with the `#` notation: "Shell #2", "Session #1", sets "Test #3" with label `3.` (steps then read 3.1, 3.2). This is the notation the user chose. A place restarted in the same set is a new place with the next number, since a call cannot open the same name twice.
- Text the user types is a `type`, `claude` or `terminal` step holding the exact text.
- A step whose result the user should see is followed by a `check` step saying what they should see, so a failure is noticed on the spot.
- What the user reports comes last, as `tell` steps with `answers`, so a click puts the reply in the prompt. For a live test that goes through a trial, the band's send button is the report, delivered to your session with `to <your id>`; a `tell` step is only for an open question.

## Session mechanics

- Start a test session with two steps: open a new terminal tab (it opens "Shell #n"), then the terminal step `cd /tmp/cage && claude --name "Session #n" --plugin-dir <worktree>`, which opens "Session #n". The name then shows on screen, so the user knows which window is which.
- A `--plugin-dir` session hot-reloads saved files (live-check), but state it already holds (open bands, earlier trial output, tool cards drawn by older code) can stay as it was. After a change that touches state, schemas or tools, add steps to `/exit` the session and start a new one, so the user never judges a half-old screen.
- A `--plugin-dir` copy loads as `prismantis@inline`, so the user's own option values in `pluginConfigs` do not reach it. When the test must look like their setup, copy the worktree's `.claude-plugin/plugin.json` to a path outside the repo, write their values into its `userConfig` defaults, tell the user where the original is, and restore it before any commit.
- Clicks (card buttons, the band, the step ○) work only in the fullscreen layout, since outside it Claude Code turns mouse reporting off. Say so on the first click step.
- Never suggest `/plugin disable` as a fallback: the disable can persist into the user's real setup.

## Asking

- Put what the user must look at in the session first; only then ask, as `tell` steps or with AskUserQuestion. A question about something not yet on screen forces them to imagine it.
- A decision goes through AskUserQuestion, with a first option marked "(Recommended)" and the real tradeoffs in each option.
- No bold, italic or emoji in text written for the user: steps, answers, questions.
