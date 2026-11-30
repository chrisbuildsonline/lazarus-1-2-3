# Requirements: Approve a fix (F16)

Goal: when one mismatched formula cell is mismatched only because one of its inputs is empty in the file, work out, by exact arithmetic, the value that input must have held, show it with its arithmetic and its neighbours, and let a person approve or reject it. An approval turns the cell green as "Repaired" (never "Matched"), is logged with a time, and is carried into the XLSX and the provenance report. The verification result of the file as found never changes. No model is involved (`ai-boundaries.md`).

The real case: `fixtures/noaa-ala-wai-m21/m21tab.wk3`, sheet `A`, V44 = `L44/C44`. The file holds no C44, so the engine reads it as empty and the division gives ERR, while the file remembers `0.012281069011234387`. L44 is 0.176, so C44 was about 14.33 when the sheet was last recalculated (README, "Measured on the fixture corpus").

Terms:

- *As found*: the sheet and the `SheetVerification` that the parser and engine give for the file, before any decision.
- *Target*: the mismatched formula cell. *Input*: the one empty cell its formula reads.
- *Inversion*: solving the target's formula for the input, given the remembered result, by undoing one operation at a time along the path from the formula's root to the input. The operations are `+`, `-`, `*`, `/` and unary minus.
- *Repair*: the engine's proposal (`RepairProposal`: input address, value, equation and arithmetic, neighbours, check) plus the decision in force.
- *Repaired*: the display state of an approved repair's target cell. It is not a `Status` of the engine. `Status` stays `matched | mismatched | unverifiable`.
- *Audit log*: the append-only list of approve, reject and undo events with their times.

## EARS requirements

### Proposal (`src/verify/repair.ts`)

1. The module SHALL export `proposeRepair(sheet: Sheet, result: CellResult): RepairProposal | null`. It takes the target's `CellResult` (not an address), and SHALL be pure and total: it SHALL NOT throw, mutate `sheet` or `result`, read a clock, use randomness or call the network.
2. WHEN `result.status` is not `mismatched`, OR the remembered value is not a number (`result.cached.t` is not `num`), OR the cell at the result's address is not a formula cell, THEN `proposeRepair` SHALL return `null`.
3. WHEN `result.inputs` do not hold exactly one row with `kind: "empty"`, OR `inputsOmitted` is set, THEN `proposeRepair` SHALL return `null`.
4. WHEN the formula reads the empty input anywhere but once by a plain reference (read twice, or anywhere inside a range, which counts as two reads), OR the path from the formula's root to that reference passes through anything but parentheses, unary minus, unary plus and `+ - * /` (a function call such as `@SUM(C44)` is one), THEN `proposeRepair` SHALL return `null`.
5. Inversion SHALL use these rules, where `r` is the value the node must have and `o` is the value of the other operand, evaluated by the engine on the sheet as found: `x + o = r` gives `x = r - o`; `x - o = r` gives `x = r + o`; `o - x = r` gives `x = o - r`; `x * o = r` gives `x = r / o`; `x / o = r` gives `x = r * o`; `o / x = r` gives `x = o / r`; `-x = r` gives `x = -r`; unary plus and parentheses leave `r` as it is. The first node's `r` SHALL be the remembered value. IF an `o` is not a number (an error, or a text or label value), OR is zero where the rule divides by it (`x * 0`), OR `r` is zero where the rule divides by it (`o / x = 0`), OR the result is not finite, THEN `proposeRepair` SHALL return `null`. Nothing SHALL be rounded.
6. The module SHALL NOT use a model, a search, an iteration or a guess to find the value. A formula that cannot be inverted by requirements 4 and 5 SHALL give `null`, and the drawer SHALL show no proposal for it.
7. `proposeRepair` SHALL check its own answer: it SHALL build a copy of the sheet with the input set to the value, recalculate it with the same engine, and require that `classify` (the engine's own, with its one tolerance in `src/verify/tolerance.ts`) gives `matched` for the target against the remembered value. No second tolerance SHALL exist. IF the check fails, THEN it SHALL return `null`.
8. The check SHALL also recalculate every other formula cell. IF any other formula cell has a different status after the restore than as found, THEN `proposeRepair` SHALL return `null`. A restored input must not change the standing of any other cell.
9. A `RepairProposal` SHALL hold: `cell` (the target address), `input` (`{ address, col, row }`), `value`, `solve` (the equation solved for the input, for example `C44 = L44 / V44`), `arithmetic` (the same right-hand side with numbers, for example `0.176 / 0.012281069011234387`), `remembered`, `recheck` (the formula recalculated with the input restored), `reason` (`exact` or `within-tolerance`: how `recheck` compares with `remembered`) and `neighbours`. The id of a repair in the log SHALL be the sheet name, `!` and the target address, for example `A!V44`.
10. `neighbours` SHALL be up to two numbers (cells of kind `number` or `integer`) nearest the input in its own column, nearest first by distance (the one above wins a tie), listed top to bottom, each with its address and value. They are shown for the person to judge plausibility, and SHALL NOT decide whether a proposal exists. (As built there is no `insideRange` sentence; the drawer lists the neighbours as "Same column: C45 13.158, C46 14.688.")
11. The proposal SHALL say what it is: the value is worked out from the result the file remembers, so the recalculated result matches by construction and the match does not prove that the input ever held this value. The copy SHALL say so in the drawer ("The match is built in, so it does not prove the cell ever held this value. Approve only if it fits what you know about the file."), the XLSX note and the report.

### Decisions and audit log (`src/verify/repair.ts`)

12. The module SHALL export pure functions over an immutable `RepairLog = { events: readonly RepairEvent[] }` with `RepairEvent = { id: string; action: "approve" | "reject" | "undo"; at: string }`: `emptyLog`, `approveRepair(log, id, at)`, `rejectRepair(log, id, at)`, `undoRepair(log, id, at)`, `repairState(log, id)` and `decidedAt(log, id)`. No function SHALL read a clock; the caller passes an ISO time string.
13. The log SHALL be append-only. `undoRepair(log, id, at)` SHALL undo the decision in force for that one repair id: it appends an `undo` event carrying that id, and SHALL NOT remove an event. Decisions of other ids are not touched. With nothing to undo for that id (its state is `proposed`), it SHALL return the same log. A decision that does not change the repair's current state (approving an approved repair) SHALL return the same log.
14. `repairState(log, id)` SHALL return `"proposed"`, `"approved"` or `"rejected"`, folded from that id's events in order: approve gives approved, reject gives rejected, and each undo drops the latest decision still in force, so the state before it returns (approve, reject, undo gives approved; one more undo gives proposed). `decidedAt(log, id)` SHALL return the time of the decision in force, and `null` while the repair is only proposed. A person MAY change an approved repair to rejected and back.
15. `afterRepairTotals(totals: Totals, approved: number)` SHALL return `{ formulas, matched, repaired, mismatched, unverifiable }` where `repaired` is the number of approved repairs and `mismatched` is the as-found mismatched count minus `repaired`. `matched` SHALL be the as-found matched count and SHALL NOT include repaired cells. Restoring an approved input in the sheet is done in `src/ui/model/repairs.ts` (`withRepairs` for the view, `repairExport` for the files), on a copy of the wire sheet, in row-major order; it SHALL NOT mutate the sheet as found.
16. Approving, rejecting or undoing SHALL NOT change the `SheetVerification` of the file as found, any parsed cell, the engine's totals, or the remembered value of any cell.

### Display (`src/ui`)

17. WHEN the cell drawer is open on a mismatched formula cell and the worker sent a proposal for it, THE drawer SHALL show a "Proposed repair" block (`RepairCard.tsx`) with: "Restore C44 = <value>", the equation and its arithmetic (`C44 = L44 / V44` over `= 0.176 / 0.012281069011234387`), the sentence that it was worked out from the remembered result with no model and no guess, the neighbours ("Same column: C45 13.158, C46 14.688."), the recalculated result with the restored input, the sentence of requirement 11, and the buttons Approve repair and Reject.
18. WHEN there is no proposal for a cell, THE drawer SHALL show no repair block and no new text. The drawer of every other cell SHALL be unchanged.
19. WHEN a repair is approved, THE cell SHALL show the pill "Repaired" in the grid (`cell--repaired`), the status list, the drawer and its title. The pill SHALL be green (the Matched tokens) with its own check glyph and the text "Repaired", so it is not read as Matched by colour, glyph or text. The restored input SHALL show as restored in the grid (`cell--restored`, label "C44, restored by your approved repair, <value>"). The engine's `status` of the cell SHALL stay `mismatched`. (As built there is no "Repaired" filter chip.)
20. WHILE any repair is approved, THE totals surface SHALL show the as-found counts unchanged, and one more line with the number repaired and the after-repair count ("1 repaired by you. After repair: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable."). The headline percentage SHALL stay the as-found figure. No figure SHALL count a repaired cell as matched.
21. WHEN a repair is rejected, THE cell SHALL stay red (Mismatched) and the drawer SHALL show "Repair rejected" with the time, "The cell stays mismatched." and Undo. WHEN a repair is approved, THE drawer SHALL show "Repair approved" with the time and Undo. Once a repair has more than one event, the drawer SHALL list its audit log ("Audit log of this repair").
22. The Approve repair and Reject buttons SHALL be reachable and operable by keyboard, with visible focus, and a screen reader SHALL hear the new state announced once through an info toast ("Repair approved: C44 restored, V44 now matches."). A decision SHALL NOT move focus out of the drawer: focus goes to Undo after a decision and back to Approve repair after an undo. Axe SHALL report no serious or critical violation with the block shown, at 1440 and 390.
23. Decisions SHALL last until the page is closed or another file is summoned, as the macro decisions do. A new file SHALL start with an empty log.

### XLSX and report

24. WHEN a download is built with approved repairs, THE XLSX SHALL hold each restored input as a number cell with a cell note: "Back-solved by Lazarus 1-2-3 from the result this file remembers for V44, and approved by you on <ISO time>. The file as found had no value here. The match does not prove this value." The target keeps its formula and stored result, and gets a note that starts "Mismatched as found: C44 was empty" (`repairNoteTarget`). The notes reach the writer as a per-sheet `notes` map (cell address to text) from `repairExport`.
25. WHEN no repair is approved, THE XLSX bytes SHALL be identical to the output of the same input before this feature (an empty or absent `notes` map). The same input and the same decisions SHALL give byte-identical output.
26. WHEN a download is built, THE JSON and HTML provenance reports SHALL keep `totals`, `rows`, `sheets`, the unknown-opcode list and the macro section exactly as without repairs (as-found totals unchanged). WHEN the log has any event, THE reports SHALL add a `repairs` section of the shape `ReportRepairs` (exported from `src/verify/repair.ts`, re-exported by `src/report/types.ts`): `items` (each decided repair with `id`, `sheet`, `cell`, `input`, `value`, `solve`, `arithmetic`, `remembered`, `recheck`, `neighbours`, `state` and `decidedAt`), `events` (the log in order, with times) and `after` (the after-repair totals of requirement 15, summed over the file's sheets). With no events the report bytes SHALL be identical to before this feature.
27. The HTML section SHALL escape every string, use the paper tokens, and keep the report self-contained. It SHALL say "Repaired cells are not counted as matched."
28. A rejected repair SHALL appear in the report as rejected with its time, and SHALL change nothing in the XLSX.

### Boundaries

29. `src/verify/repair.ts` SHALL import only `src/parser`, `src/formula` and other `src/verify` modules. It SHALL NOT import React, the DOM, `node:*`, `src/macro`, `src/xlsx`, `src/report` or `src/workers`. The model SHALL NOT be asked to find, check or word any part of a repair, and nothing in the repair path SHALL send a request.
30. A repair SHALL NOT be applied, written or counted before a human approves it. No code path SHALL approve on its own, on load, or in a test helper that the app imports.
31. The worker SHALL compute the proposals, once, with the other results: `RaisedSheet.repairs` (in `src/workers/verify-protocol.ts`) holds `proposeRepair(sheet, c)` for every mismatched cell `c` of the sheet, and is absent when there are none. `src/ui/model/repairs.ts` holds `repairFor` (the drawer's repair for a cell and its state), `withRepairs` (the file as shown, with each approved input restored on a copy and its target marked `repaired`), `afterRepairs` and `repairExport` (the sheets to write, their notes and the report's `repairs`). The UI SHALL NOT call `proposeRepair` itself.

## Out of scope

- Formulas that need more than inversion of `+ - * / neg` (functions, powers, comparisons, several empty inputs, a repeated input).
- Repairing a label, an unverifiable cell, or a cell whose remembered value is text or ERR.
- Editing any other cell, or any cell value the person types.
- Saving decisions across page loads, and a Report tab.
- Changing `src/parser`, `src/formula`, the engine's classification, the tolerance or the golden totals.
- The lotus-oracle MCP tools (they report the file as found).

## Acceptance

1. On `m21tab.wk3`, `proposeRepair` for V44 gives input C44 with `value = 0.176 / 0.012281069011234387` (L44 / the remembered V44), `solve` `C44 = L44 / V44`, the neighbours C45 (13.158) and C46 (14.688), and a recheck within tolerance of `0.012281069011234387`.
2. After Approve, the grid shows V44 as "Repaired" in green, the totals still say 7 matched and 1 mismatched as found, and the after-repair line says "1 repaired by you. After repair: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable."
3. The downloaded XLSX holds C44 with the note, and V44 with its formula and the remembered result. The JSON report has the same `totals` as before and a `repairs` section with one approved repair and the log.
4. After Reject, V44 stays red and the report lists the repair as rejected. After Undo, the state is proposed again and the log keeps all three events.
5. `verifyBytes` on the same file before and after any sequence of decisions gives deep-equal results.
6. A formula `L44/C44 + C44`, a formula with `@SUM`, and a formula with two empty inputs give no proposal.
7. `bun run typecheck`, `bun run test` and `CI=1 bun run e2e` pass; the golden, round-trip, privacy and axe specs are unchanged.
