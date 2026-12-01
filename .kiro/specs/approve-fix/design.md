# Design: Approve a fix (F16)

Brought up to date with the code on 2026-12-01 (first on 2026-11-30). The first design named some types and files that were not built that way; "Differences from the first design" at the end lists them.

## Layout

```
src/verify/
  repair.ts           proposeRepair, RepairProposal, the log functions, afterRepairTotals, ReportRepairs (pure)
  classify.ts         CellResult gains an optional `repaired` mark (set only on a copy, by the UI model)
  index.ts            re-exports the repair API
src/workers/
  verify-protocol.ts  RaisedSheet.repairs: the worker computes the proposals with the other results
src/xlsx/plan.ts      per-sheet `notes` (cell address to text), written as cell notes
src/report/           types.ts re-exports ReportRepairs; build.ts, json.ts, html.ts add the `repairs` section
src/ui/
  copy.ts                         strings
  model/repairs.ts                repairFor, withRepairs, afterRepairs, repairExport
  model/app-state.ts              repair log per file id, the "repair" action
  model/drawer-model.ts, grid-model.ts   `repaired` and `restored` marks
  io/downloads.ts                 passes the log to repairExport
  components/RepairCard.tsx       the drawer block
  components/Drawer.tsx           renders RepairCard when the cell has a proposal; after approval the green repaired note replaces the red Why
  components/StatusPill.tsx       the Repaired pill (Matched tint, own glyph and text)
  components/TotalsSurface.tsx    the after-repair line and the "100.0% after repair" headline figure (counted up by `useTicker`)
  components/ProofBar.tsx         the hatched repaired segment
  components/Grid.tsx, StatusList.tsx   cell--repaired, cell--restored
  styles/app.css                  block styles (tokens only)
tests/
  unit/verify/repair.test.ts
  unit/ui/model/repairs.test.ts
  unit/xlsx/repairs.test.ts, unit/report/repairs.test.ts
e2e/
  seance-repair.spec.ts, screenshots/repair-proposed-1440.png, repair-approved-1440.png, repair-proposed-390.png, repair-approved-390.png
```

Dependency rules (structure.md): `verify` imports `formula` and `parser` only. `xlsx` and `report` get plain strings and plain types, not the log. `ui` never calls `proposeRepair`: the worker does, and `src/ui/model/repairs.ts` reads `RaisedSheet.repairs`. `tests/unit/ui/purity.test.ts` stays green.

## Types

```ts
type RepairProposal = {
  cell: string;                                   // "V44", the mismatched formula
  input: { address: string; col: number; row: number }; // "C44", the one empty input
  value: number;                                  // the exact double from inversion
  solve: string;                                  // "C44 = L44 / V44"
  arithmetic: string;                             // "0.176 / 0.012281069011234387"
  remembered: number;                             // what the file stores for V44
  recheck: number;                                // V44 recalculated with C44 restored
  reason: Reason;                                 // exact | within-tolerance
  neighbours: { address: string; value: number }[]; // up to 2 numbers nearest in the input's column
};
type RepairAction = "approve" | "reject" | "undo";
type RepairEvent = { id: string; action: RepairAction; at: string };   // id = "A!V44"
type RepairLog = { events: readonly RepairEvent[] };
type RepairState = "proposed" | "approved" | "rejected";
```

## proposeRepair(sheet, result)

Signature: `proposeRepair(sheet: Sheet, result: CellResult): RepairProposal | null`. It takes the `CellResult`, which already holds the status, the remembered value and the `inputs` rows, and finds the formula cell by the result's column and row.

1. Gate: status `mismatched`, remembered value of type `num`, `inputsOmitted` unset, exactly one `inputs` row of kind `empty`, the cell is a formula. Otherwise `null`.
2. Decode the formula with `decodeRpn(cell.rpn, origin, dialectOf(sheet))`, the decoder and dialect `recalc.ts` uses. `reads(ast, target)` counts how often the expression reads the input: 1 per reference, 2 for any range that contains it, summed through parentheses, unary, binary and call arguments. It must be exactly 1.
3. Walk from the root to the input reference, with `want` = the remembered value, building `solve` and `arithmetic` strings as it goes. Parentheses and unary plus pass through. Unary minus negates `want`. A binary node: the side that does not read the input is evaluated with `evaluate(other, ctx)` on the sheet as found (the recalculated values of the other formulas); it must be a number and not a label. Then:

   | node | `want` becomes |
   | --- | --- |
   | `x + o` or `o + x` | `want - o` |
   | `x - o` | `want + o` |
   | `o - x` | `o - want` |
   | `x * o` or `o * x`, `o ≠ 0` | `want / o` |
   | `x / o` | `want * o` |
   | `o / x`, `want ≠ 0` | `o / want` |

   Any other node (a call, a power, a comparison, a string join) gives `null`. A non-finite result gives `null`. Nothing is rounded.
4. Check: copy the sheet with the input as a number cell holding `want`, recalculate the whole sheet (`recalcSheet`), and require `classify(result.cached, after)` to be `matched` for the target. Then for every other formula cell compare its status as found with its status after the restore; any difference gives `null`.
5. Neighbours: numeric cells (kind `number` or `integer`) in the input's column other than the input, the two nearest by row distance (the upper one first on a tie), listed top to bottom.

The sheet passed in is only read. The result always matches, because `want` was solved from the remembered value, so the check proves the arithmetic and that nothing else moves. It does not prove the input ever held that value. The drawer, the XLSX note and the report say so (requirement 11); the neighbours are the one outside piece of evidence, and they inform and never gate.

## Audit log

`approveRepair(log, id, at)` and `rejectRepair(log, id, at)` append an event unless the repair's state is already that state. `undoRepair(log, id, at)` undoes the decision in force for that one id: it appends `{ id, action: "undo", at }`, and returns the same log when the id's state is `proposed`. `repairState(log, id)` folds that id's events with a stack that starts at `proposed`: approve and reject push, undo pops (never below `proposed`). So approve, reject, undo gives `approved`, and one more undo gives `proposed`. `decidedAt(log, id)` folds the same way over the events themselves and returns the time of the decision at the top, or `null`. Ids are independent. `afterRepairTotals(totals, approved)` is the counts after approved repairs. Nothing in this section reads a clock.

## UI

Where the proposals come from: `verify-protocol.ts` `raisedSheet(name, sheet, verification)` sets `repairs` to `verification.cells.flatMap((c) => c.status === "mismatched" ? (proposeRepair(sheet, c) ?? []) : [])` and leaves the field off when empty. `repairFor(file, sheetIndex, cell, log)` gives the drawer `{ id, proposal, state, at }`.

The drawer block (`RepairCard.tsx`), in order: heading ("Proposed repair", "Repair approved" or "Repair rejected"); "Restore C44 = 14.331..." (value through `formatNumber`); the equation and arithmetic in a mono inset; the sentence that it is worked out from the remembered result with no model and no guess; "Same column: C45 13.158, C46 14.688."; "With it, V44 recalculates to ... and matches."; the caveat; Approve repair (the one filled button) and Reject (ghost). After a decision the buttons become the Repaired or Mismatched pill, "Approved at <time>" or "Rejected at <time>. The cell stays mismatched.", and an Undo text button. From the second event on, an ordered list "Audit log of this repair". Focus moves to Undo after a decision and to Approve repair after an undo. `App.tsx` `decideRepair` dispatches the `repair` action with the time and an info toast ("Repair approved: C44 restored, V44 now matches.").

`withRepairs(file, log)` gives the file as shown: for each approved repair the input is added to the wire sheet as a number cell and the target's `CellResult` gets `repaired: { input, value, at }`. Its `status` and the sheet's `totals` are untouched. With nothing approved it returns the same object. `grid-model` marks the target `repaired` and the input `restored`; `StatusPill` shows the Repaired pill (the Matched tokens, a check glyph, the word "Repaired") when `repaired` is set; `TotalsSurface` adds one line from `afterRepairs`: "1 repaired by you. After repair: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable." only while a repair is approved. The same `after` makes the headline tile show a second figure, `tile__after` "100.0% after repair" (`afterRepairPct(headline({ ...totals, matched: totals.matched + after.repaired }))`), next to the as-found "87.5%", and not during the sweep. `ProofBar` takes `repaired` and, when it is above 0, draws a hatched green `proof__seg--repaired` segment of `repaired / formulas` and a mismatched segment of the rest (`app.css`, "Repaired by the person: green, hatched, so it never reads as plain Matched"); its `aria-label` appends ", 1 of them repaired by you".

The drawer of an approved cell (`drawerModel` with a `repair`): `raised` is `repair.recheck` and `raisedLabel` is "Raised, with C44 restored"; `sentence` is "Matches with C44 restored by your approved repair."; `cause` (the red "Why", "gives ERR, because the file no longer holds C44") is null; and `repairedNote` is set, which `Drawer.tsx` renders as `drawer__cause--repaired` under the heading "Repaired": "As found, C44 was empty and V44 gave ERR. With C44 restored to <value> by your approval, V44 gives back the number the file remembers. The file as found is unchanged in the report." A cell that is not repaired shows the as-found drawer as before.

Added 2026-12-01 from the code. The inputs list of an approved cell shows the restored input as `{ kind: "restored", value }` (the row gets `is-restored`) instead of "empty"; the diagnostics lead with `COPY.repairedBy` ("Repaired by your approval.") followed by the as-found code (`COPY.asFound`); and `SheetView.tsx` announces "Cell V44 details open, Repaired" (`details.repaired`) through its polite live region. On a phone the drawer is a modal sheet whose bottom bar (`drawer__back`, with `drawer__back--repair` while a proposal waits) holds "Back to list" and, for a proposal in the `proposed` state, "Approve repair" (`btn-repair`, calling the same `onDecide("approve")` as the block). Reject, Undo and the audit log stay in the block. On desktop `Drawer.tsx` adds a `window` keydown listener so Escape closes the panel wherever the focus is; it ignores an event the grid or the panel already handled (`defaultPrevented`) and does nothing while an element with `aria-modal="true"` is in the page (the floppy boot's Escape ends the boot).

Sweep and boot: both run on the as-found statuses and end before a person can open a drawer, so a repair never changes them. The sweep is held off once it has ended, so a decision's new cells do not sweep again.

## XLSX

`repairExport(file, log)` returns, per sheet, the wire sheet with the approved inputs restored and a `notes` map: the input's note (`repairNoteInput`: "Back-solved by Lazarus 1-2-3 from the result this file remembers for V44, and approved by you on <ISO time>. The file as found had no value here. The match does not prove this value.") and the target's note (`repairNoteTarget`: "Mismatched as found: C44 was empty ..."). `writeXlsx` writes a `notes` entry as a cell note; with no notes the bytes are the same as before. The target's formula and stored result are written as without repairs. The time comes from the log event, so the output depends only on its inputs. A rejected repair adds nothing to the workbook.

## Report

`repairExport` also returns `report.repairs` (a `ReportRepairs`) when the log has any event: `items` for every proposal that has an event, with its state and `decidedAt`; `events` (the log, in order); and `after` (the after-repair totals, summed over the file's sheets). `buildReport` takes it as an optional input and includes `repairs` only when given; with no events the JSON and HTML are byte-identical to before. The HTML section lists the repairs, escapes every string, and says "Repaired cells are not counted as matched." A rejected repair is listed as rejected. The HTML headline uses tenths like the app (`Math.floor(matched * 1000 / formulas)`, so 87.5%) and, when the report has `repairs`, adds `<span class="after">` with the after-repair figure from `after.repaired`. That figure uses the same tenths arithmetic as the app (`pct(matched + after.repaired)`), so both print "100.0% after repair"; `tests/unit/report/repairs.test.ts` pins it (the first build printed "100%", fixed 2026-12-01). In the table of every formula, the repaired cell's row keeps the as-found status pill, adds a green "Repaired by you" pill, and adds a sentence to the reason ("C44 restored to 14.331 by your approved repair (<time>). With it, V44 recalculates to ..."); its input list says "empty in the file; restored to 14.331 by your approved repair" for the restored input and "empty in the file" for any other empty input. The facts line groups the byte size ("50,381 bytes"). The row marks are built in `row(r, restored)` from the approved items of `repairs`, keyed by the row address ("V44", or "A!V44" when the report names several sheets).

## Tests (built)

- `tests/unit/verify/repair.test.ts`: the real m21tab.wk3 case (input C44, `value` exactly `0.176 / 0.012281069011234387`, `solve`, `arithmetic`, neighbours C45 13.158 and C46 14.688, recheck within tolerance, the sheet not changed); built-by-hand sheets for `(A1 - B1) * 2` (B1 = 6, `solve` `B1 = $A$1 - (C1 / 2)`), `-B1 + 3` (B1 = -2) and a formula operand (`A2 / B1`, 12 / 3); the nulls (a matched cell, two empty inputs, a range, an input read twice, a mismatch with every input present, a remembered 0 under a division, a power); the log (approve, reject, undo, undo; the same log for a no-op; `decidedAt`), and `afterRepairTotals`.
- `tests/unit/ui/model/repairs.test.ts`: the worker sends the V44 proposal; `repairFor` in each state; `withRepairs` restores C44 and marks V44 with status and totals unchanged, never mutates the file as found, and returns the same object for a rejected or undone repair; `repairExport` notes, report items, events and after-repair counts; the reducer's `repair` action (approve, a repeated approve ignored, undo, reject; an unknown cell records nothing; a new summon starts empty).
- `tests/unit/xlsx/repairs.test.ts`: C44's value and note, V44's formula, result and note; no notes gives the same bytes.
- `tests/unit/report/repairs.test.ts`: the section, as-found totals and rows unchanged, the HTML sentence, the rejected state, no decisions gives identical JSON and HTML.

## e2e (`e2e/seance-repair.spec.ts`, built)

1. The engine proposes `C44 = L44 / V44` with neighbours C45 and C46 (checked in Node from the fixture).
2. 1440, "Open the 1991 file" (the one primary pill, which opens V44's drawer): the block shows the restore, the equation, the neighbours and "does not prove"; axe. Approve: V44's grid cell reads "Repaired" and has `cell--repaired`, C44 is `cell--restored` with its label, the drawer title says Repaired, focus is on Undo, the after-repair line shows, the as-found totals image still says 7 matched, 1 mismatched (", 1 of them repaired by you"), the proof bar has one `proof__seg--repaired`, the headline tile shows "100.0% after repair", the drawer shows the raised value with C44 restored and the green as-found note ("As found, C44 was empty") with no ERR and no red Why, the toast is announced, axe, PNG. The XLSX read back holds C44's value and note; the JSON report has the as-found totals, one approved repair and the event order. Undo puts V44 back to Mismatched, C44 back to empty, focus on Approve repair, and removes the line.
3. 1440, Reject: V44 stays Mismatched, "Repair rejected" and "Rejected at ... The cell stays mismatched."; undo then approve lists "rejected, undone, approved" in the audit log.
4. 390, the phone cell sheet shows the block, approves it, Undo has focus, axe, PNGs.

## Differences from the first design

- Names: `RepairProposal` (not `Repair`) with `solve` and `arithmetic` strings (not `steps`), `recheck` (not `recalculated` and `difference`), `cell` and `input.address` (not `target` and `input` strings), and no `id`, `sheet` or `insideRange` on the proposal. The id is built by `repairId(sheet, cell)` in `src/ui/model/repairs.ts`.
- Signatures: `proposeRepair(sheet, result)` takes a `CellResult`. `undoRepair(log, id, at)` takes an id and undoes only that id's decision; the first design had `undoRepair(log, at)` undoing the latest decision of any id. `afterRepairTotals(totals, approved)` takes `Totals` and a count.
- No `repairedSheet` in `verify`: `src/ui/model/repairs.ts` restores inputs on the wire sheet, and `proposeRepair` builds its own copy for the check. No `repair-view.ts`, and no `RepairLog` passed to `xlsx` or `report`: they get notes and a `ReportRepairs`.
- No `repaired-input` writer note, and no "Repaired" filter chip.
- The proposals are computed in the worker, not in the UI model.

## Decisions and alternatives

- Append-only log instead of a mutable status map: an audit log that forgets an undone decision is not an audit, and the report can show the whole history. Undo per id keeps one repair's undo from touching another's.
- Display state `repaired` instead of a fourth `Status`: the engine, the golden totals, the MCP tools and the report totals keep the three states that `product.md` promises.
- Neighbours inform and do not gate: a column can legitimately jump, and a gate would make the tool decide plausibility for the person.
- `CellResult` has no formula AST, so `repair.ts` decodes the formula again with the same decoder and dialect as `classify.ts`.
- Steering: `product.md` lists "Editing spreadsheets" as out of scope and says the cached value is never edited to make cells match. This feature never touches a remembered value, adds an input only in the export, only after approval, and marks it. The sentence for `product.md` that task 8 asked for is now there ("The repair never touches a remembered value").
