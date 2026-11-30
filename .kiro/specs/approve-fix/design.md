# Design: Approve a fix (F16)

## Layout

```
src/verify/
  repair.ts           proposeRepair, invert helpers, RepairLog functions, repairedSheet, afterRepairTotals (pure)
  index.ts            re-exports the repair API
src/xlsx/
  plan.ts, index.ts   optional `repairs` in the input: extra number cells with a note
src/report/
  types.ts, build.ts, json.ts, html.ts   optional `repairs` section (additive)
src/ui/
  copy.ts                         strings
  model/drawer-model.ts           `repair` block on DrawerModel
  model/repair-view.ts            pure view model: block text, pill state, after-repair line
  model/app-state.ts              repair log per file, `repairDecided`, `repairUndone`
  model/grid-model.ts, status-groups.ts   display status "repaired" for approved targets
  io/downloads.ts                 passes the approved repairs and the log to the writers
  components/Drawer.tsx           the Proposed repair block, buttons
  components/StatusPill.tsx       the Repaired pill (glyph, text, Matched tokens)
  components/TotalsSurface.tsx    the after-repair line
  styles/app.css                  block styles (tokens only)
tests/
  unit/verify/repair-invert.test.ts, repair-propose.test.ts, repair-log.test.ts
  property/verify/repair.property.test.ts
  differential/verify/repair-noaa.test.ts
  unit/xlsx/repairs.test.ts, unit/report/repairs.test.ts
  unit/ui/model/repair-view.test.ts, unit/ui/components/drawer-repair.test.tsx
e2e/
  seance-repair.spec.ts, screenshots/repair-1440.png, repair-390.png
```

Dependency rules (structure.md): `verify` imports `formula` and `parser` only. `xlsx` and `report` read the plain `Repair` and `RepairLog` types from `verify`, as `plan.ts` already reads `CellResult`. `ui` reaches `repair.ts` only through `src/ui/model` (pure) and the worker result it already gets; the proposal is computed in the worker with the other results, or in `src/ui/model` from the sheet the worker already returns, not in a component. `tests/unit/ui/purity.test.ts` stays green.

## Types

```ts
export type Repair = {
  id: string;                 // "A!V44"
  sheet: string;              // worksheet name ("A")
  target: string;             // "V44"
  input: string;              // "C44"
  value: number;              // the exact double from inversion
  steps: string[];            // plain English, one per inversion step
  neighbours: { address: string; value: number }[];   // up to 2 above, 2 below, nearest first
  insideRange: boolean | null;
  remembered: number;
  recalculated: number;       // target after the restore; within tolerance of remembered
  difference: number;         // recalculated - remembered, shown, never used to decide
};
export type RepairEvent = { id: string; action: "approve" | "reject" | "undo"; at: string };
export type RepairLog = { events: readonly RepairEvent[] };
export type RepairState = "proposed" | "approved" | "rejected";
export type AfterRepairTotals = { formulas: number; matched: number; repaired: number; mismatched: number; unverifiable: number };
```

## Inversion

`proposeRepair` decodes the target's formula with `decodeRpn(cell.rpn, origin, dialect)` (`dialectOf(sheet)` as `recalc.ts` does) into the `Expr` of `src/formula/ast.ts`, then:

```
find refs in expr equal to the input; require exactly 1, and none inside a range or a call
path = nodes from the root to that ref
r = remembered
for node in path (root first):
  paren / unary plus      -> r unchanged
  unary neg               -> r = -r
  binary add|sub|mul|div  -> o = value of the sibling subtree (engine's evaluator, sheet as found)
                             r = the rule of requirement 5 for the side the path takes
  anything else           -> return null
reject non-finite o or r, and division by zero
value = r
```

The sibling subtree never holds the input (it appears once), so the engine's value for it is the same as in the real file. The helper that evaluates a subtree on a sheet is the existing evaluator in `src/verify/evaluate.ts`; task 1 reads its signature and exports a small wrapper only if none is exported (the wrapper changes no classification). Each step appends one line to `steps`; lines are built from the cell addresses and `formatNumber`-style shortest round-trip numbers, with no locale.

Check (requirements 7 and 8): `repairedSheet(sheet, [repair])` gives a copy where `cells` is a new `Map` with a number cell at the input (shape as the parser builds number cells; task 2 reads `src/parser/types.ts`). `classifySheet(copy)` gives the new results. The target must be within `withinTolerance` of `remembered`, and every other result must have the status it had as found. `classifySheet` is not exported with a mutating side effect, so the copy is the only thing changed.

Why the check cannot prove the value: the result is solved from the remembered number, so it always reproduces it. The check proves arithmetic and that nothing else moves. The drawer, the note and the report say this (requirement 11). The neighbours give the person the one outside piece of evidence.

## Audit log

`approveRepair(log, id, at)` and `rejectRepair` append an event unless `repairState` is already that state. `undoRepair(log, at)` finds the latest decision that has no later `undo` pairing it (a stack over the events: each `undo` cancels the nearest earlier uncancelled decision) and appends `{ id, action: "undo", at }`. `repairState` folds events per id: approve gives approved, reject gives rejected, undo restores the state before the cancelled decision. This is the same behaviour the macro queue has, with the history kept as events so the report can show it.

## UI

The drawer block, in order: heading "Proposed repair"; one sentence "C44 is empty in this file. If C44 held 14.33, V44 would give the result the file remembers." (value through `formatNumber`, never rounded in the XLSX); the steps in a sunken inset (mono, wrapping); "Neighbours in column C" with addresses and values and the range sentence ("14.33 is between 13.9 and 15.1, the cells next to it" or "is outside the cells next to it"); two value rows, remembered and recalculated with the restored input; the sentence of requirement 11; Approve repair (the drawer's one filled button, as Approve is in the Macros queue) and Reject (ghost). After a decision the buttons become the state line with the time and an Undo ghost button. The live region text is "Repair approved for V44." and "Repair rejected for V44." through the existing toast or status region.

Pill: `StatusPill` gets a fourth display kind `repaired`, built from the Matched tokens with a different glyph (a circular arrow shape, drawn as an SVG path, `aria-hidden`) and the text "Repaired". Existing status names, `Status` and the engine are unchanged. `grid-model` and `status-groups` map a cell to `repaired` only when the app state says its repair is approved; filters get a "Repaired" chip only while at least one repair is approved.

Totals: `TotalsSurface` keeps the three counts, the proof bar and the headline from `SheetVerification.totals`. The extra line comes from `afterRepairTotals`, shown below the counts, and only while `repaired > 0`.

Sweep: the sweep and the floppy boot run on the as-found statuses and finish before a person can open a drawer, so a repair never changes them.

## XLSX

`writeXlsx(input, { repairs })`: `planWorkbook` appends or replaces, for each approved repair on that worksheet, a `CellPlan` for the input address with `value: { kind: "number", value }`, `formula: null`, `note` from requirement 24 (`CellPlan.note` already exists and `exceljs-adapter.ts` writes notes). The time comes from the log event, so the output depends only on its inputs. A `WriterNote` of a new code `repaired-input` is added to the writer's notes for the report. With `repairs` empty or absent the code path is not entered.

## Report

`BuildReportInput` gets `repairs?: { repair: Repair; state: RepairState; decidedAt: string | null }[]` and `repairLog?: RepairLog`. `build.ts` adds `repairs` (proposals, events, `afterRepairTotals`) only when `repairLog.events.length > 0`. JSON key order and the HTML section follow the macros section as the pattern. Task 5 pins the output without repairs to the existing report test outputs and to a recorded hash for three fixtures.

## Unit tests

- Inversion: one test per rule of requirement 5, with the answer written by hand in a comment (for `x + 3 = 10`, 7; `10 - x = 3`, 7; `x / 4 = 2.5`, 10; `12 / x = 3`, 4; `-x = -5`, 5; nested `(a - x) * 2 = 10` with a = 9, 4). Null cases: zero divisor, two uses of the input, input inside `@SUM`, a range, `pow`, `x & "a"`, an operand that is ERR or text.
- Propose: the V44 case built by hand (L44 = 0.176, cached 0.012281069011234387, C44 empty) with the expected value written as `0.176 / 0.012281069011234387`; a status other than mismatched gives null; two empty inputs give null; a change of another cell's status after the restore gives null (a sheet where a second formula reads the same input and matched only because the empty read as 0); the original `sheet` and `verification` deep-equal after the call (and are frozen in the test).
- Log: the cases of requirements 12 to 14 and the sequence approve, reject, undo, undo.
- Totals and `repairedSheet`: `matched` never includes repaired; the input sheet is not mutated.
- Property (fast-check): build a random expression over `+ - * /` and neg, with one input `x` used once and other leaves random finite numbers away from zero; choose `x`, compute the remembered value in doubles by the same engine, clear `x`; `proposeRepair` either returns a repair whose recalculation is within tolerance, or `null` (never a wrong value); and for the generator's invertible shapes it returns a repair. A second property: for random byte-built sheets it never throws.
- Differential: `tests/differential/verify/repair-noaa.test.ts` runs the real `m21tab.wk3`: one repair for V44 with input C44, the check passes, every other cell keeps its status, and `verifyBytes` before and after deep-equal.

## Markup tests

`drawer-repair.test.tsx` (renderToStaticMarkup): the block with each of the three states; no block for a null proposal; the Repaired pill carries the glyph and text and no inline colour; the sentence of requirement 11 present; no "!" and no "correct" in the new copy.

## e2e (`e2e/seance-repair.spec.ts`)

1. "Open a real mismatch", open V44's drawer: the block shows C44, the steps and the neighbours. Approve: the pill reads Repaired, the totals still show 1 mismatched, the after-repair line shows 1 repaired, the live region says it. Undo, Reject, and Approve again by keyboard.
2. Download XLSX and read it back with exceljs in the test: C44 holds the value with the note text, V44 keeps its formula and the remembered result. Download the JSON report: `totals` equal the as-found totals, `repairs` has one approved repair and the events in order.
3. Open KSBASE.WK1 and a mismatched cell with no proposal (a generated sheet with an uninvertible formula): no repair block.
4. axe at 1440 and 390 with the block shown, no console error, no network request beyond static GETs. Screenshots `repair-1440.png` and `repair-390.png`.

## Decisions and alternatives

- Append-only log instead of a mutable status map: an audit log that forgets an undone decision is not an audit, and the report can show the whole history.
- Display state `repaired` instead of a fourth `Status`: the engine, the golden totals, the MCP tools and the report totals keep the three states that `product.md` promises.
- Neighbours inform and do not gate: a column can legitimately jump, and a gate would make the tool decide plausibility for the person.
- Computing the proposal from `inputs` of `CellResult` is not enough on its own (it holds values, not the AST), so `repair.ts` decodes the formula again with the same decoder and dialect as `classify.ts`.
- Steering change: `product.md` lists "Editing spreadsheets" as out of scope and says the cached value is never edited to make cells match. This feature edits nothing of the sort: it never touches a remembered value, it adds an input only in the export, only after approval, and marks it. Task 8 adds that sentence to `product.md`.
