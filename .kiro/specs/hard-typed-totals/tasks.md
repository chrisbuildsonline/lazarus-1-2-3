# Tasks: hard-typed totals

Test first for each task: write the test, run it and see it fail, write the code, run the slice. Tick a task only when its gate passes. Requirement numbers are from requirements.md.

- [x] 1. Detector: `src/verify/hard-totals.ts`, export from `src/verify/index.ts`. Tests: `tests/unit/verify/hard-totals.test.ts` (each rule, both axes, totals above and below, multi-range totals, no mutation). First run: 21 of 21 red (`findHardTotals is not a function`). After the TEPBAH finding below the rules changed and 4 tests went red again before the code followed. (Req 1 to 9, 12, 19, 21)
- [x] 2. Wire: `RaisedSheet.hardTotals` only when non-empty, in `raisedSheet`. Tests: `tests/unit/verify/hard-totals-wire.test.ts` (1 red, then green). (Req 14)
- [x] 3. Counts untouched, real files, recall: `tests/differential/verify/hard-totals.test.ts` (19 files, none flagged; verification identical with and without the detector and on the worker's wire; TEPBAH typed-over mutations), `hard-totals-measure.test.ts` (each of the 116 `@SUM` totals typed over in turn: 70 found) and `hard-totals-why.test.ts` (why the other 46 are not). (Req 11, 20, 23)
- [x] 4. Property tests: never throws, unique typed cells, at least two peers, insertion order does not matter, the sheet is not changed, no label in the reported figures. Tests: `tests/property/verify/hard-totals.property.test.ts`. (Req 22)
- [x] 5. Report: types, `buildReport`, JSON key, HTML section, escaping, byte-identical without findings. Tests: `tests/unit/report/hard-totals.test.ts` (6 red, then green). (Req 16, 17, 24)
- [x] 6. Copy and view models: `copy.ts` strings, `src/ui/model/hard-totals-view.ts`, `report-view.ts` section, `downloads.ts` wiring. Tests: `tests/unit/ui/model/hard-totals-view.test.ts`, `tests/unit/ui/hard-totals-report-data.test.ts`; `copy.test.ts`, `purity.test.ts`, `report-copy.test.ts` stayed green. (Req 15, 16, 18, 25)
- [x] 7. Components and styles: `HardTotalsNote.tsx`, the SheetView and ReportView wiring, CSS with tokens only. Tests: `tests/unit/ui/components/hard-totals-note.test.tsx`, `tests/unit/ui/hard-totals-css.test.ts`; `css-tokens.test.ts` went red on the new classes first and is green. (Req 15, 16, 18, 25)
- [x] 8. e2e: `e2e/seance-hard-totals.spec.ts` on a WK1 built in the test, at 1440 and 390, axe, the Report tab, JSON, HTML and XLSX read back, counts equal to the same file without the typed number, and the real budget with no note. First run 2 of 5 failed on my own timing (tiles read during the sweep); the helper now waits for the final tiles. (Req 15 to 17, 26)
- [x] 9. Gate: `bun run typecheck`, `bun run test` (225 files, 2,466 tests), `bun run check:opcodes`, `bun run check:manifest`, `bun run check:pii`, and `CI=1 PORT=4393 bunx playwright test .` (153 passed, 5 of them new). The lotus-oracle `verify_file` on `TEPBAH.WK1` (246 formulas, 246 matched) and `m21tab.wk3` (8 formulas, 7 matched, 1 mismatched: V44) gives the same counts as before.

## What changed in the design, and why

The first detector assumed a total sits directly below its figures in the next column. It found nothing in `TEPBAH.WK1`, so a throwaway run looked at the real file: totals sit above their figures (`F17 = SUM(F18:F22)`), some add several ranges (`F14 = SUM(F15:F17,F22:F25,F29:F32)`), some start with a lone cell (`F13 = SUM(F14,F45:F48,F51:F56)`), and the columns are F, H, J, L, N with an empty column between. The requirements, design and tests were rewritten for those shapes (spec first), then the code.

## Measured on the fixtures (2026-12-01)

- All 19 corpus files: 0 findings. No file raises an alarm. (`hard-totals.test.ts`)
- Recall on the real encodings: `TEPBAH.WK1` has 116 `@SUM` totals. Typing each over in turn with the number it remembered, the detector finds 70 and misses 46. (`hard-totals-measure.test.ts`)
  - 40 misses add across several rows (`L210 = SUM(J15:N15,F80:N80,F145:N145,F210:J210)`): grand totals of blocks, not a column total. Not looked for.
  - 5 misses (F208, H208, F212, H212, F227) have label cells among their figures (rule 6).
  - 1 miss (F82) has a footnote label, `G82 = "B"`, between it and the next total (rule 5).
- Typing J17 over with 317250 (what it remembered): found, axis column, `SUM(J18:J22)`, touches H17, 4 totals on the line, agrees today. With 317251: found, 1 away. Typing F14 over: found as `SUM(F15:F17,F22:F25,F29:F32)`.

## Not done

- `README.md`, `.kiro/steering/*` (product, structure, tech) and `docs/` do not mention the feature yet: outside the paths this agent may write.
- The grid does not mark the typed cell. The note lists it. A cell marker needs a new `DisplayCell` flag and a Grid change; left out to keep the feature separate from the proof states.
- The Sheet view's note shows the findings of the sheet being shown, so in a WK3 workbook each sheet tab has its own note; the Report tab and both downloads list every sheet.
