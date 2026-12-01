# Design: the slash-menu tree

## Files

| File | Change |
|---|---|
| `src/macro/menu.ts` | `MenuEntry` gets `quits`. `MENU_ROOT` holds the tree, built with a small `entry()` helper that sets `key` from the keyword. Source strings cite R1A, R2QR and R23 by local file and page (evidence.md). |
| `src/macro/steps.ts` | The slash branch becomes a walk over `MENU_ROOT` (below). Everything else stays. |
| `src/ui/model/queue-view.ts` | `DetailModel.menuSource: string \| null`: `COPY.menuSource` when a step has kind `menu`. |
| `src/ui/copy.ts` | `menuSource`. |
| `src/ui/components/MacrosView.tsx` | One `<p className="macro-detail__note">` under the step list when `menuSource` is set. No new CSS. |
| tests | `tests/unit/macro/menu-tree.test.ts` (new), `tests/unit/macro/steps.test.ts` (slash cases rewritten), `tests/property/macro/steps.property.test.ts` (menu steps), `tests/unit/ui/model/queue-view.test.ts` or the view test, `tests/unit/ui/components/macros-view.test.tsx`, `e2e/seance-menu-tree.spec.ts` (new). |

Dependencies do not change: `steps.ts` imports `menu.ts` only.

## The entry

```ts
export type MenuEntry = {
  key: string;          // first character of name, upper case
  name: string;         // the keyword as the manual prints it
  children?: readonly MenuEntry[];
  prompts?: number;     // Enter-ended answers this choice asks for; only where a source shows it
  stays?: boolean;      // this menu stays open after one of its choices ("sticky", R1A p. 6-5)
  quits?: boolean;      // this choice leaves its menu
  source: string;
};
```

`entry(name, source, more?)` returns `{ key: name[0].toUpperCase(), name, source, ...more }`. Keywords that are not words keep their character as key: `,` and `+/-` (key `+`) in Format, `1` to `3` in Date and Data Table.

## Reading a slash

The parser keeps one more piece of state, `walk`, instead of the old `inMenu` flag:

```
walk = null
     | { mode: "choose", frames: Frame[], start: number }   // keys of the current menu step since `start`
     | { mode: "answer", frames: Frame[], left: number }    // answers still to type before resuming
     | { mode: "unknown" }                                   // old behaviour after an unknown key
Frame = { entries: readonly MenuEntry[], path: string[], stays: boolean }
```

`frames[0]` is the root (`path` empty, `stays` false); each choice with children pushes a frame whose `path` ends with its keyword.

- **Start.** A `/` with no walk and not after a typed step: `walk = choose` at the root, `start` = the slash's offset.
- **Choose, a key the menu holds.** With children: push a frame. Without children: emit the `menu` step from `start` to the key (label `path.join(" > ")`), then find where to resume. For a `quits` choice the search starts one frame below its menu, otherwise at its menu. The resume frame is the nearest frame at or below that point with `stays`. Then:
  - no resume frame, or the choice's `prompts` is unknown: `walk = null`;
  - `prompts` is 0 (or the choice quits): `walk = choose` at the resume frame, `start` = next offset;
  - `prompts` > 0: `walk = answer` with `left = prompts`, frames cut to the resume frame.
- **Choose, a key the menu does not hold.** Emit the keys chosen so far as a `menu` step if there are any, otherwise the slash rides with this key. Emit `unknown-key` for the key; `walk = unknown`.
- **Choose, `~`, `{` or the end.** Emit the keys chosen so far as a `menu` step; a lone `/` is "Open the menu (no key follows)" as today. `walk = null`, then the `~` or `{` is read as today. When the walk had resumed and no key was chosen yet, nothing is emitted.
- **Answer.** Typed text is a `type` step as today, and may hold a `/`. A brace key (`BRACE_KEYS`, kind `key`) keeps the answer open. A brace command ends the walk. `~` is a "Press Enter" step and counts one answer; at zero, `walk = choose` at the resume frame.
- **Unknown.** Each key up to `~` or `{` is an `unknown-key` step, as today; `~` or `{` ends it.

Each offset is visited once, and a choice costs one scan of at most a dozen entries, so the parser stays linear. The steps tile the input: every branch emits from where the last step ended.

## Examples

| Input | Steps |
|---|---|
| `/PPRA1..D8~GQ` | menu `/PPR` Print > Printer > Range; type `A1..D8`; enter; menu `G` Print > Printer > Go; menu `Q` Print > Printer > Quit |
| `/pprLABEL~oouqaq` | menu `/ppr` Range; type `LABEL`; enter; menu `oou` Print > Printer > Options > Other > Unformatted; menu `q` Print > Printer > Options > Quit; menu `a` Print > Printer > Align; menu `q` Print > Printer > Quit |
| `/PPX` | menu `/PP` Print > Printer; unknown-key `X` |
| `/X` | unknown-key `/X` (the slash rides with it) |
| `/PPOHTitle~Q` | menu `/PPOH` Print > Printer > Options > Header (answers unknown, the walk ends); type `Title`; enter; type `Q` |
| `/c{RIGHT 5}~LAST~` | menu `/c` Copy; key Press Right 5 times; enter; type `LAST`; enter |

## The Macros step

`detailModel` sets `menuSource` to `COPY.menuSource` when the macro's text, read again with `parseSteps(item.input)`, has a step of kind `menu`. The queue item's steps keep only `label` and `raw`, because `toReportItems` copies them into the JSON report and a `kind` there would change the report format. The line:

> Menu names from the Lotus 1-2-3 Release 1A manual (1983), checked against the Release 2 quick reference (1985) and the Release 2.3 Functions and Macros Guide (1991).

`MacrosView` renders it in the Parsed section after the `<ol>`, with the existing `macro-detail__note` class. The steps themselves render as today (`raw`, then `label`).

## The recorded explanations

`scripts/gen-fixtures.ts` builds `fixtures/macros/recorded-explanations.json` from the queue of macros.wk1, keyed by the SHA-256 of `requestText`, which holds the step labels. The `\P` labels change, so its key changes and `tests/unit/fixtures/gen-fixtures.test.ts` fails until `bun run gen:fixtures` is run. Until then the app finds no recorded text for `\P` and asks the local model, which breaks `e2e/seance-macros.spec.ts` (no request to the local model). The recorded texts themselves (`scripts/lib/fixture-specs.ts`) stay right. This agent may not write `fixtures/` or run that script, so task 6 is the person's.

## Tests

- `menu-tree.test.ts`: every entry has a source naming R1A, R2QR or R23; key = first character of the name, upper case; keys unique per menu; `prompts` and `quits` on leaves only, `quits` only on Quit; the root keywords; the Release 2 corrections (Worksheet > Column, Range > Label).
- `steps.test.ts`: the examples above and every row of evidence.md "Checked against R23's own keystrokes"; case; Enter and braces in the middle of a walk; a brace key inside an answer; a brace command ending one; the old typed-slash and lone-slash cases.
- The property test: also checks that a `menu` step's label is its `path` joined by " > ".
- `macros-view.test.tsx`: the `\P` item of macros.wk1 shows "Print &gt; Printer &gt; Range" in the step list and the source line; the `\0` item (no slash) has no source line.
- `e2e/seance-menu-tree.spec.ts`: macros.wk1 in the browser, the `\P` item shows the five steps and the source line. The local model is routed to a 503, so the spec does not depend on the recorded file.
