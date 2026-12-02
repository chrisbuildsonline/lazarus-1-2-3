# Tasks: column widths

Test first for each task: write the test, run it and see it fail, write the code, run the slice. Tick a task only when its gate passes. Requirement numbers are from requirements.md.

- [x] 1. Reader: `Sheet` fields, `bad-column-width`, WINDOW1 and COLW1 in `parseWk1`. Tests: `tests/unit/parser/colw-probe.test.ts` (it began as the throwaway probe that produced the evidence in design.md; the file name stayed because this agent cannot delete files, so rename it `wk1-column-widths.test.ts`): hand-built records, short, zero, duplicate, absent keys, not skipped, and the six real files against an independent raw scan. First run 11 of 13 red. (Req 1 to 7, 14)
- [x] 2. Wire: `sheetToWire` and `sheetFromWire`. Tests: `tests/unit/verify/column-widths-wire.test.ts` (2 of 3 red first). (Req 8)
- [x] 3. View model: `src/ui/model/col-widths.ts`. Tests: `tests/unit/ui/model/col-widths.test.ts` (default 112 px, edges, window equal to `windowRange` for equal widths, `openScrollLeft`, chip count). Red first: module missing. (Req 9, 10)
- [x] 4. Grid model: `GridModel.columns`, the per-column fit rule. Tests: `tests/unit/ui/model/grid-model-widths.test.ts` (6 of 6 red first). (Req 12, 13, 15)
- [x] 5. Grid component: edges, inline widths, pinned `left`, label box. Tests: `e2e/seance-column-widths.spec.ts` (HIST01Z1 headers at 162, 137, 137, 149 px; 02DW C64 whole at 212 px; a file with no widths at 112 px). (Req 10, 11, 15)
- [x] 6. Gate: `bun run typecheck` clean, `bun run test` (229 files, 2,569 tests, all pass), `bun run check:manifest`, `bun run check:pii`, `bun run check:opcodes`, and `CI=1 PORT=4393 bunx playwright test .` (which runs `vite build`): 161 of 162 pass. The one failure is `e2e/seance-polish.spec.ts:70` at 375x812, on the Summon view (no grid): the privacy line ends at 741.4375 where the test allows 740. It failed the same way before and after the opening-scroll fix, and nothing on the Summon view was touched, so it is reported, not fixed. `bun run build` is not on this agent's command list; the Playwright web server ran the same `vite build` without error.

## Existing tests changed because the behaviour they pinned changed

- `tests/differential/parser/wk1-manifest.test.ts`: opcodes 0x07 and 0x08 are read now, so they leave the recorded skipped lists of the four real WK1/WKS files (same as 0x33 did for text results). `fixtures/manifest.json` was not touched.
- `tests/unit/ui/components/grid.test.tsx`: KSBASE column D starts after the stored widths of A, B and C, not at 3 x 112.
- `e2e/seance-drawer.spec.ts` "the grid sizes equal LAYOUT": column A of KSBASE is drawn at its stored 5 characters (62 px).

## What changed in the design, and why

The first `openScrollLeft` returned the least scroll that shows the last formula column. In `TEPBAH.WK1` that scrolled the budget 511 px right and hid its program names (`seance-layout-fixes.spec.ts` red). The rule now keeps the old behaviour (0 when the formula block is wider than the body and its first column is in view) and scrolls to the last column only when the whole block fits. That was needed because, with its stored widths, KSBASE has N in view and O cut (`seance-visuals-sweep.spec.ts` red).

## Not done

- The XLSX does not write column widths, the report does not list them, the boot screen still draws 112 px columns, and WK3 widths are not read. `README.md`, `.kiro/steering/*` and `docs/` do not mention the feature: outside the paths this agent may write.
- A COLW1 width of 0 is reported and ignored. Whether 1-2-3 stored hidden columns that way is not established by the sources read.
- A label's run-over still covers at most 8 empty columns, whatever their widths.
