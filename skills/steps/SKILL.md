---
name: steps
description: Hand the user a sequence of things to do themselves, such as a test to run by hand, a setup across terminal tabs and sessions, or anything they must do in another place than this session, as numbered step cards drawn by prismantis's steps tool. Use it whenever the user has to do more than one thing, or one thing in another place, before you write any instructions; never as prose, a numbered markdown list or a series of hand-off cards.
---

# Steps the user does themselves

The `steps` tool (`mcp__prismantis__steps`) draws one set of numbered step cards under the set's title. Every card says where it happens. Use it for every sequence the user carries out by hand. Use the `handoff` tool only for one or a few commands. A `claude` or `terminal` step is drawn as the same card as a hand-off.

When the person sets `steps` to false, the tool is not registered: hand over each command with the `handoff` tool instead, one card per command, in order.

## When

- The user has to do more than one thing, in order.
- The user has to do anything in a place other than this session: a terminal tab, another Claude session, a browser, a pane.
- A test has several sets (Test #1, Test #2). Make one call per set, in order.

## Rules the tool enforces

It refuses the call, saying what is wrong, when:

- A step has no `where`. Every step has one, `tell` steps included.
- A `where` is vague, such as "another session", "a new terminal tab" or "the other tab".
- A `where` names a place that nothing opened. A place can be opened earlier in this call, in an earlier steps or handoff call of the session, or by the step itself. `"here"` is this session.
- A `terminal` step runs `"here"`, in a Claude session, or anywhere else that is not a terminal.
- A `claude` step is not one line starting with `/`, or runs in a place that is not this session or a Claude session.
- A `tell` step has a `where` other than `"here"`.
- A step that is not a `tell` comes after a `tell` step.
- The same place is opened twice in one call.
- A step gives `where: "any terminal"` in a set of more than one step. In a sequence, every terminal is a named place.

## How to write a set

1. Context: at most one line before the call, saying what the set is for. Write nothing after the call that repeats or explains the steps.
2. Every action is its own step, in the order the user does it. This includes opening a tab, starting a session, each command, each click, and each thing to look at. If the user has to do 5 things, there are 5 steps.
3. Kinds:
   - `claude`: a Claude Code input, such as `/reload-plugins`.
   - `terminal`: a terminal command.
   - `type`: exact text to type, such as a prompt for another session. It is copied as given.
   - `do`: a manual action, such as "Click ≡" or "Open a new terminal tab".
   - `check`: what the user should see now.
   - `tell`: one question the user answers back to you, with `where: "here"`.
4. Places:
   - Name every place other than this session on the step that brings it up, with `opens: { name, is }`. Name it by kind and number: `Shell #<n>` for a terminal, `Session #<n>` for a Claude session, `Place #<n>` for anything else. Count each kind across the whole conversation, in the order the places are opened: "Shell #1", "Session #1", then "Shell #2". Never reuse a number for a new place. Do not use session ids.
   - A step that happens in the place it opens gives the same name in `where`: `{ kind: "do", text: "Open a new terminal tab", where: "Shell #2", opens: { name: "Shell #2", is: "terminal" } }`. The card marks the step as opening Shell #2.
   - A step that opens a place from another one gives the place where it is done. A Claude session is opened by a `terminal` step: `claude --name "<name>" ...` in a terminal place, with `opens: { name: "<name>", is: "claude" }`. Then the session shows the same name in its prompt box and terminal title.
   - Every later step at that place gives the same name in `where`.
   - `"any terminal"` is only for a lone terminal command that nothing after it uses, such as one `sudo` install handed over with the `handoff` tool. It takes no `opens`. Never use it in a set of steps.
5. Text the user types is a `type` step (or `claude`/`terminal`) holding the exact text. Never paraphrase it.
6. Timing and risks go in `warning` on the step they concern, such as "Do 2.5 and 2.6 while it counts". `note` says why, in one line. A `do` step with `opens` takes no `note` or `warning`, because its Open card is one row: put the risk on the next step or into the step's text.
7. What the user reports back comes last, as `tell` steps, one question each. Give `answers` for the likely replies. A click on an answer puts "2.10: <answer>" in this session's prompt, so give the set a `label`.
8. One call per set. Number the sets of the conversation: `title` "Test #2: runner temp files" and `label` "2.", so its steps read 2.1, 2.2.

## Example

```json
{
  "title": "Test #2: runner temp files",
  "label": "2.",
  "steps": [
    { "kind": "do", "text": "Open a new terminal tab", "where": "Shell #2", "opens": { "name": "Shell #2", "is": "terminal" } },
    { "kind": "terminal", "text": "claude --name \"Session #2\"", "where": "Shell #2", "opens": { "name": "Session #2", "is": "claude" } },
    { "kind": "claude", "text": "/prismantis runtest v1 card", "where": "Session #2" },
    { "kind": "do", "text": "Press ▷ pane", "where": "Session #2", "warning": "Do 2.5 and 2.6 while it counts" },
    { "kind": "do", "text": "Open a new terminal tab", "where": "Shell #3", "opens": { "name": "Shell #3", "is": "terminal" } },
    { "kind": "terminal", "text": "ls -laR /tmp/prismantis-runs/", "where": "Shell #3" },
    { "kind": "tell", "text": "Was there a run folder while it counted?", "where": "here", "answers": ["folder present", "no folder"] }
  ]
}
```
