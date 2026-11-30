# Tasks: Approve a fix (F16)

Red first: write each test and watch it fail before the code that makes it pass. Run `bun run test` and `bun run typecheck` after each task, `bun run build` and `CI=1 bun run e2e` after each task that touches `src/ui`, `src/workers` or `e2e/`. Test files mirror the source path. No model, no network, no clock in `repair.ts`. Expected values come from hand calculation written in a comment or from `fixtures/manifest.json`, never from what the code under test printed. Do not edit `src/parser`, `src/formula`, `tests/differential/verify/golden.json` (never run `verify:golden`), the classification rules or the tolerance. Requirement numbers are from requirements.md.

Status as of 2026-11-30: a task is ticked when its code and its tests exist in the repo. This was checked by reading the files, not by running the suites. A task with a part that was not built is split: the built part is ticked, the rest stays unticked with a one-line note. Each task keeps the number it had; the letter marks the split.

## Core

- [x] 1a. Inversion. It is inside `proposeRepair` in `src/verify/repair.ts` (the path walk over `+ - * /`, unary minus and plus, parentheses), not an exported `invertPath`. `tests/unit/verify/repair.test.ts` covers `(A1 - B1) * 2`, `-B1 + 3`, `A2 / B1` with a formula operand, and the nulls for two empty inputs, a range, an input read twice, a remembered 0 under a division and a power. (Req 4 to 6)
- [ ] 1b. `tests/unit/verify/repair-invert.test.ts` with one case per rule was not written. Not covered: `x - o`, `x / o`, an input inside `@SUM(C44)` as a call, `x & "a"`, and an operand that is ERR or text.
- [x] 2a. `proposeRepair(sheet, result)` and `RepairProposal` in `src/verify/repair.ts`, re-exported from `src/verify/index.ts`. `repair.test.ts` runs it on the real `m21tab.wk3` (V44, input C44, the exact value, `solve`, `arithmetic`, neighbours C45 and C46, the recheck, the sheet unchanged) and on built sheets for the nulls of requirements 2 to 4. (Req 1 to 11, 29; Acceptance 1, 6 in part)
- [ ] 2b. Written and passing: the property test (`tests/property/verify/repair.property.test.ts`), the differential test (`tests/differential/verify/repair-noaa.test.ts`: `verifyWorkbook` on `m21tab.wk3` deep-equal before and after, only V44 proposed; it uses `verifyWorkbook` on the parsed workbook, not `verifyBytes`), and the requirement 8 case in `repair.test.ts`. Still missing: a frozen-input test and the `L44/C44 + C44` case of Acceptance 6.
- [x] 3a. The audit log and totals: `emptyLog`, `approveRepair`, `rejectRepair`, `undoRepair(log, id, at)`, `repairState`, `decidedAt`, `afterRepairTotals(totals, approved)`. `repair.test.ts` covers approve, reject, undo, undo (state and `decidedAt` at each step), the same log for a no-op, and the after-repair counts. (Req 12 to 15)
- [ ] 3b. Not written: `tests/unit/verify/repair-log.test.ts` cases for an unknown id, two ids undone independently, input logs left unchanged and no `Date` in the source, and the import-rule check that `repair.ts` imports no React, DOM, `node:*`, macro, xlsx, report or workers (requirement 29).

## Exports

- [x] 4a. XLSX. `src/xlsx/plan.ts` takes a per-sheet `notes` map and writes cell notes; `repairExport` builds the notes (`repairNoteInput`, `repairNoteTarget`). `tests/unit/xlsx/repairs.test.ts`: C44 holds the exact value and the note, V44 keeps its formula and stored result and gets a note, an empty `notes` gives the same bytes as none. (Req 24, 25, 28)
- [ ] 4b. Not written: the same-bytes check for three fixtures, identical bytes for the same input and decisions, and a `repaired-input` writer note (the first design asked for one; it does not exist).
- [x] 5a. Report. `ReportRepairs` in `src/verify/repair.ts`, re-exported by `src/report/types.ts`; `build.ts`, `json.ts` and `html.ts` add the `repairs` section. `tests/unit/report/repairs.test.ts`: as-found `totals` and `rows` unchanged, `after` counts, the HTML sentence "Repaired cells are not counted as matched." and "C44 = L44 / V44", the JSON events, a rejected repair, and no decisions giving identical JSON and HTML. (Req 26 to 28; Acceptance 3 in part)
- [ ] 5b. Not written: byte-identical output pinned for three fixtures, a hostile-string escape test for the new HTML section, and the self-contained scan of the report spec run on it.

## App

- [x] 6a. View model, state, copy. `src/ui/model/repairs.ts` (`repairFor`, `withRepairs`, `afterRepairs`, `repairExport`), the `repair` action in `app-state.ts`, `repaired` and `restored` in `grid-model.ts` and `drawer-model.ts`, the strings in `copy.ts`, and the worker's `RaisedSheet.repairs`. `tests/unit/ui/model/repairs.test.ts` covers the worker's proposal, `repairFor`, `withRepairs` (status and totals unchanged, file as found untouched), `repairExport` and the reducer. (Req 17 to 21, 23, 31)
- [ ] 6b. Not written: tests for `drawer-model` (the `repaired` sentence), `status-groups`, `copy` (no "!" and no "correct", the requirement 11 sentence verbatim) and an explicit purity case for `repairs.ts`.
- [x] 7a. Components and downloads. `RepairCard.tsx`, `Drawer.tsx`, `StatusPill.tsx` (Repaired), `TotalsSurface.tsx` (the after-repair line), `Grid.tsx` and `StatusList.tsx` marks, `src/ui/io/downloads.ts` passing the log to `repairExport`, and the rules in `app.css`. Covered by `e2e/seance-repair.spec.ts`. (Req 17 to 22, 24 to 28)
- [ ] 7b. Not written: the markup tests (`drawer-repair`, `status-pill`, `totals-surface`), the `downloads.test.ts` case that repairs reach the writers, the CSS token scan on the new rules. The "Repaired" filter chip was not built.

## Playwright and docs

- [x] 8a. e2e. `e2e/seance-repair.spec.ts`: the engine's proposal; at 1440 approve (pill, restored C44, after-repair line, as-found totals, toast, axe, XLSX and JSON read back) and undo; reject and the audit log; at 390 the phone sheet. PNGs `repair-proposed-1440`, `repair-approved-1440`, `repair-proposed-390`, `repair-approved-390`. (Acceptance 2, 3, 4, 7 in part)
- [x] 8b. Steering and README. The README has a "Repairs" paragraph. `tech.md` lists `seance-repair` and the repair tests, and `structure.md` lists `repair.ts`, `src/ui/model/repairs.ts` and `RepairCard.tsx` (updated 2026-11-30).
- [ ] 8c. The gate passed after the last update (`bun run typecheck`, `bun run test` with 186+ files, `CI=1 bun run e2e` with 113 tests, `check:manifest`, `check:pii`). Still missing: the e2e case with no repair block (KSBASE or a generated sheet with an uninvertible formula); the sentence for `product.md` (the repair never touches a remembered value); the README test counts (185 files, 2,107 tests) re-measured against that run; and a `bun run build` result recorded.
