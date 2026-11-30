# Requirements: Approve a fix (F16)

Goal: when one mismatched formula cell is mismatched only because one of its inputs is empty in the file, work out, by exact arithmetic, the value that input must have held, show it with its arithmetic and its neighbours, and let a person approve or reject it. An approval turns the cell green as "Repaired" (never "Matched"), is logged with a time, and is carried into the XLSX and the provenance report. The verification result of the file as found never changes. No model is involved (`ai-boundaries.md`).

The real case: `fixtures/noaa-ala-wai-m21/m21tab.wk3`, sheet `A`, V44 = `L44/C44`. The file holds no C44, so the engine reads it as empty and the division gives ERR, while the file remembers `0.012281069011234387`. L44 is 0.176, so C44 was about 14.33 when the sheet was last recalculated (README, "Measured on the fixture corpus").

Terms:

- *As found*: the sheet and the `SheetVerification` that the parser and engine give for the file, before any decision.
- *Target*: the mismatched formula cell. *Input*: the one empty cell its formula reads.
- *Inversion*: solving the target's formula for the input, given the remembered result, by undoing one operation at a time along the path from the formula's root to the input. The operations are `+`, `-`, `*`, `/` and unary minus.
- *Repair*: the proposal (input address, value, steps, neighbours, check) plus its decision.
- *Repaired*: the display state of an approved repair's target cell. It is not a `Status` of the engine. `Status` stays `matched | mismatched | unverifiable`.
- *Audit log*: the append-only list of approve, reject and undo events with their times.

## EARS requirements

### Proposal (`src/verify/repair.ts`)

1. The module SHALL export `proposeRepair(sheet: Sheet, verification: SheetVerification, address: string): Repair | null`. It SHALL be pure and total: it SHALL NOT throw, mutate `sheet` or `verification`, read a clock, use randomness or call the network.
2. WHEN the cell at `address` is not a formula cell, OR its `status` is not `mismatched`, OR its remembered value is not a finite number, THEN `proposeRepair` SHALL return `null`.
3. WHEN the cell's `inputs` do not hold exactly one row with `kind: "empty"`, THEN `proposeRepair` SHALL return `null`. A range that contains the empty cell, a reference to a cell of another sheet, and `inputsOmitted > 0` SHALL each give `null`.
4. WHEN the empty input is read more than once by the formula, OR through a function call (`@SUM(C44)` is a function), THEN `proposeRepair` SHALL return `null`. Only the operators `+`, `-`, `*`, `/`, unary minus and parentheses SHALL be inverted along the path to the input.
5. Inversion SHALL use these rules, where `r` is the value the node must have and `o` is the value of the other operand, evaluated by the engine on the sheet as found: `x + o = r` gives `x = r - o`; `x - o = r` gives `x = r + o`; `o - x = r` gives `x = o - r`; `x * o = r` gives `x = r / o`; `x / o = r` gives `x = r * o`; `o / x = r` gives `x = o / r`; `-x = r` gives `x = -r`. The first node's `r` SHALL be the remembered value. IF an `o` is not a finite number, OR a division would be by zero, OR the result is not finite, THEN `proposeRepair` SHALL return `null`. Nothing SHALL be rounded.
6. The module SHALL NOT use a model, a search, an iteration or a guess to find the value. A formula that cannot be inverted by requirements 4 and 5 SHALL give `null`, and the drawer SHALL show no proposal for it.
7. `proposeRepair` SHALL check its own answer: it SHALL build a copy of the sheet with the input set to the value, recalculate it with the same engine, and require that the target's recalculated value equals the remembered value within `withinTolerance` from `src/verify/tolerance.ts`. No second tolerance SHALL exist. IF the check fails, THEN it SHALL return `null`.
8. The check SHALL also recalculate every other formula cell. IF any other formula cell has a different status after the restore than as found, THEN `proposeRepair` SHALL return `null`. A restored input must not change the standing of any other cell.
9. A `Repair` SHALL hold: `id` (`sheet name` plus `!` plus target address), `sheet`, `target`, `input`, `value`, `steps` (plain-English lines, one per inversion step, each naming the cells and numbers, for example `V44 = L44 / C44`, `remembered V44 = 0.012281069011234387`, `C44 = L44 / V44`), `neighbours`, `remembered`, `recalculated` and `difference`.
10. `neighbours` SHALL be the numeric cells of the input's column, at most two nearest above and two nearest below, skipping empty and label cells, each with its address and value. A neighbour range check (`min` to `max` of the neighbours) SHALL give `insideRange: true | false`, or `null` with fewer than two neighbours. The check SHALL be shown, and SHALL NOT decide whether a proposal exists.
11. The proposal SHALL say what it is: the value is worked out from the result the file remembers, so the recalculated result matches by construction and the match does not prove that the input ever held this value. The copy SHALL say so in the drawer, the XLSX note and the report.

### Decisions and audit log (`src/verify/repair.ts`)

12. The module SHALL export pure functions over an immutable `RepairLog = { events: RepairEvent[] }` with `RepairEvent = { id: string; action: "approve" | "reject" | "undo"; at: string }`: `emptyLog`, `approveRepair`, `rejectRepair`, `undoRepair`, `repairState`. No function SHALL read a clock; the caller passes an ISO time string.
13. The log SHALL be append-only. `undoRepair` SHALL append an `undo` event for the most recent decision that has not been undone, and SHALL NOT remove an event. With nothing to undo it SHALL return the same log. A decision that does not change a repair's current state, or an id that is not a proposal, SHALL return the same log.
14. `repairState(log, id)` SHALL return `"proposed"`, `"approved"` or `"rejected"`, folded from the events in order. A person MAY change an approved repair to rejected and back.
15. `repairedSheet(sheet, approved: Repair[])` SHALL return a new sheet with each approved input added as a number cell, and SHALL NOT mutate `sheet`. `afterRepairTotals(verification, approved)` SHALL return `{ formulas, matched, repaired, mismatched, unverifiable }` where `repaired` is the number of approved repairs and `mismatched` is the as-found mismatched count minus `repaired`. `matched` SHALL be the as-found matched count and SHALL NOT include repaired cells.
16. Approving, rejecting or undoing SHALL NOT change the `SheetVerification` of the file as found, any parsed cell, the engine's totals, or the remembered value of any cell.

### Display (`src/ui`)

17. WHEN the cell drawer is open on a mismatched formula cell and `proposeRepair` returns a repair, THE drawer SHALL show a "Proposed repair" block with: the input address and value, the steps, the neighbours with their addresses and values and the range check as a sentence, the remembered value and the recalculated value with the restored input, the sentence of requirement 11, and the buttons Approve repair and Reject.
18. WHEN `proposeRepair` returns `null`, THE drawer SHALL show no repair block and no new text. The drawer of every other cell SHALL be unchanged.
19. WHEN a repair is approved, THE cell SHALL show the pill "Repaired" in the grid, the status list, the drawer and the filters. The pill SHALL be green (the Matched tokens) with its own glyph and the text "Repaired", so it is not read as Matched by colour, glyph or text. The engine's `status` of the cell SHALL stay `mismatched`.
20. WHILE any repair is approved, THE totals surface SHALL show the as-found counts unchanged, and one more line with the number repaired and the after-repair count ("1 repaired. After repair: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable"). The headline percentage SHALL stay the as-found figure. No figure SHALL count a repaired cell as matched.
21. WHEN a repair is rejected, THE cell SHALL stay red (Mismatched) and the drawer SHALL show "Repair rejected" with Undo. WHEN a repair is approved, THE drawer SHALL show "Repair approved" with the time and Undo.
22. The Approve repair and Reject buttons SHALL be reachable and operable by keyboard, with visible focus, and a screen reader SHALL hear the new state announced once through the app's existing status region. A decision SHALL NOT move focus out of the drawer. Axe SHALL report no serious or critical violation with the block shown, at 1440 and 390.
23. Decisions SHALL last until the page is closed or another file is summoned, as the macro decisions do. A new file SHALL start with an empty log.

### XLSX and report

24. WHEN a download is built with approved repairs, THE XLSX SHALL hold each restored input as a number cell with a cell note: "Back-solved by Lazarus 1-2-3 from the result this file remembers for V44, and approved by you on <ISO time>. The file as found had no value here. The match does not prove this value." The target's formula and stored result SHALL be written as without repairs.
25. WHEN no repair is approved, THE XLSX bytes SHALL be identical to the output of the same input before this feature. The same input and the same decisions SHALL give byte-identical output.
26. WHEN a download is built, THE JSON and HTML provenance reports SHALL keep `totals`, `rows`, `sheets`, the unknown-opcode list and the macro section exactly as without repairs (as-found totals unchanged). WHEN the log has any event, THE reports SHALL add a `repairs` section: each proposal with its steps, neighbours, check and final state, the log events in order with times, and the after-repair totals of requirement 15. With no events the report bytes SHALL be identical to before this feature.
27. The HTML section SHALL escape every string, use the paper tokens, and keep the report self-contained. It SHALL say "Repaired cells are not counted as matched."
28. A rejected repair SHALL appear in the report as rejected with its time, and SHALL change nothing in the XLSX.

### Boundaries

29. `src/verify/repair.ts` SHALL import only `src/parser`, `src/formula` and other `src/verify` modules. It SHALL NOT import React, the DOM, `node:*`, `src/macro`, `src/xlsx`, `src/report` or `src/workers`. The model SHALL NOT be asked to find, check or word any part of a repair, and nothing in the repair path SHALL send a request.
30. A repair SHALL NOT be applied, written or counted before a human approves it. No code path SHALL approve on its own, on load, or in a test helper that the app imports.

## Out of scope

- Formulas that need more than inversion of `+ - * / neg` (functions, powers, comparisons, several empty inputs, a repeated input).
- Repairing a label, an unverifiable cell, or a cell whose remembered value is text or ERR.
- Editing any other cell, or any cell value the person types.
- Saving decisions across page loads, and a Report tab.
- Changing `src/parser`, `src/formula`, the engine's classification, the tolerance or the golden totals.
- The lotus-oracle MCP tools (they report the file as found).

## Acceptance

1. On `m21tab.wk3`, `proposeRepair` for V44 gives input C44 with `value = L44 / 0.012281069011234387`, steps, the neighbours C45 and C46 (and any other numeric C cells within two of C44), and a recalculated V44 within tolerance of `0.012281069011234387`.
2. After Approve, the grid shows V44 as "Repaired" in green, the totals still say 7 matched and 1 mismatched as found, and the after-repair line says 7 matched, 1 repaired, 0 mismatched.
3. The downloaded XLSX holds C44 with the note, and V44 with its formula and the remembered result. The JSON report has the same `totals` as before and a `repairs` section with one approved repair and the log.
4. After Reject, V44 stays red and the report lists the repair as rejected. After Undo, the state is proposed again and the log keeps all three events.
5. `verifyBytes` on the same file before and after any sequence of decisions gives deep-equal results.
6. A formula `L44/C44 + C44`, a formula with `@SUM`, and a formula with two empty inputs give no proposal.
7. `bun run typecheck`, `bun run test` and `CI=1 bun run e2e` pass; the golden, round-trip, privacy and axe specs are unchanged.
