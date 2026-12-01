# Requirements: the slash-menu tree

## Why

A macro such as `/PPRA1..D8~GQ` is read today as one "Unknown menu key" step per letter, because the macro-translator spec found no readable Release 2 menu tree (`.kiro/specs/macro-translator/evidence.md`, section c). The person who has to approve the macro then has to know 1-2-3 by heart. Three local sources now give the tree and check it against Release 2 keystrokes (`evidence.md` in this folder). With them, the Macros step can say what the macro would have done: Print > Printer > Range, type A1..D8, Enter, Print > Printer > Go, Print > Printer > Quit.

## Users

The auditor, archivist or executor of product.md, approving a macro in the Macros step. They read the step list, not the keystrokes.

## Requirements

### The tree

1. `MENU_ROOT` in `src/macro/menu.ts` holds the 1-2-3 slash-menu tree. Each entry has the key typed to choose it, its keyword as the manual prints it, its children, and a source naming R1A, R2QR or R23 (evidence.md) with a page.
2. The key of an entry is the first character of its keyword, upper case (R1A p. 6-2). In one menu no two entries share a key (R1A p. 6-3).
3. The tree is R1A's command tree, with the Release 2 names and paths of evidence.md "Where Release 2 differs" and the R23 additions listed there. No entry is added from memory or from a Release 3 source.
4. An entry may say how many answers it asks for (`prompts`), only where evidence.md gives that. Otherwise the count is unknown.
5. A menu may say it stays open after a choice (`stays`), and a Quit entry says that it leaves its menu (`quits`), only where evidence.md gives that.
6. `src/macro` still holds no URL other than the local model's (tests/unit/macro/purity.test.ts). Sources are cited by local file and page.

### Reading a slash

7. A `/` that starts a command (as today: not after typed text) begins a walk at the root. Each following key that the current menu holds is a choice. The keys of one walk become one step of kind `menu`, with `path` the keywords chosen and `label` the path joined by " > ", for example "Print > Printer > Range". Keys match in either case.
8. The walk ends at a choice with no children. When that choice's menu, or a menu above it, stays open and the choice's answer count is known, the walk resumes there after that many Enter-ended answers. The keys chosen after resuming are a new `menu` step whose path starts from the root, for example "Print > Printer > Go".
9. A `quits` choice ends its own menu. The walk resumes at the nearest menu above it that stays open, or ends.
10. While answers are being typed, typed text and brace keys (`{DOWN 3}`) are part of the answer and Enter counts one answer. A brace command (`{BRANCH}`, `{QUIT}`, any name that is not a brace key) ends the walk.
11. A key the current menu does not hold ends the walk with an `unknown-key` step, and every key after it up to `~` or `{` is an `unknown-key` step, as today. When no key has been chosen yet, the `/` rides with that first unknown key, as today.
12. `~` or `{` in the middle of a walk ends it; the keys chosen so far are a `menu` step (for example "Print > Printer"), then the Enter or the brace is read as today. A `/` followed by nothing, `~` or `{` stays "Open the menu (no key follows)".
13. After a walk ends at a choice whose answer count is unknown, or whose menus do not stay open, the rest is read as today: typed text, Enter, braces.
14. The parser stays total, linear and deterministic, and the raw slices of the steps still join back to the input (tests/property/macro/steps.property.test.ts).

### In the Macros step

15. The step list of a macro shows each `menu` step's raw keys and its path label, as it shows other steps.
16. When a macro has at least one `menu` step, the Parsed section adds one line under the steps naming where the menu names come from: the Release 1A manual (1983), checked against the Release 2 quick reference (1985) and the Release 2.3 guide (1991).
17. The step labels go into the explainer request as today (ai-boundaries.md). The model gets no cell value.

### Unchanged

18. Macros are never run. Approving one still changes no cell, total or XLSX byte.
19. The recorded explanation texts do not change. Their keys are SHA-256 hashes of the request text, which holds the step labels, so `fixtures/macros/recorded-explanations.json` must be regenerated with `bun run gen:fixtures` after this change. That file is outside this agent's write scope; the person running the build regenerates it (tasks.md, task 6).

## Acceptance

- `/PPRA1..D8~GQ` reads as five steps: "Print > Printer > Range", `Type "A1..D8"`, "Press Enter", "Print > Printer > Go", "Print > Printer > Quit".
- Every keystroke of the table in evidence.md "Checked against R23's own keystrokes" reads as the path R23 gives.
- `/PPX` reads as "Print > Printer" and `Unknown menu key "X"`.
- The Macros step of macros.wk1 shows "Print > Printer > Range" and the source line for `\P`.
- `bun run typecheck` and `bun run test` pass; after `bun run gen:fixtures`, `bun run check:manifest` and the e2e suite pass.
