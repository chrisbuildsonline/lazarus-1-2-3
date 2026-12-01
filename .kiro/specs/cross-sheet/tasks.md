# Tasks: cross-sheet formulas

Test first for each task: write the test, watch it fail, write the code, run the slice. Requirement numbers are from requirements.md.

- [x] 1. AST and decoder: `Ref.sheet` / `sheetAbs`, a foreign reference and range decode, a 3-D range and an out-of-grid row stay errors, `foreign-reference` removed. Tests: `tests/unit/formula/decode-wk3.test.ts` (replace the refusal test), `tests/property/formula/wk3.property.test.ts` (round trip on another sheet). (Req 1 to 7)
- [x] 2. Printers: `printLotus` (`B:A1`, `$B:A1`, `B:A1..A3`), `printExcel` with a namer and quoting, `translateFormula` passes it, `excelSheetName` moved to `src/formula/sheet-names.ts` with `excelSheetNames`. Tests: `tests/unit/formula/print-cross-sheet.test.ts`, `tests/unit/formula/sheet-names.test.ts`. (Req 8 to 11)
- [x] 3. Graph and evaluation: `Corner.sheet`, sheet-aware `precedents`, `buildWorkbookGraph`, `EvalContext` sheet argument. Tests: `tests/unit/verify/graph-cross-sheet.test.ts`; the whole existing verify suite stays green. (Req 14)
- [x] 4. `recalcWorkbook` and cross-sheet cycles, missing sheet reason, `recalcSheet` standalone rule, `proposeRepair` guard. Tests: `tests/unit/verify/recalc-cross-sheet.test.ts`. (Req 12, 13, 15, 18, 19)
- [x] 5. `classifyWorkbook` and `verifyWorkbook` wiring; inputs across sheets; WK1/WKS unchanged. Tests: `tests/unit/verify/workbook-cross-sheet.test.ts`, updated `tests/unit/verify/workbook.test.ts`. (Req 16, 17)
- [x] 6. XLSX writer: write the cross-sheet formula with the stored value. Tests: `tests/unit/xlsx/cross-sheet.test.ts`, updated `tests/unit/xlsx/multi-sheet.test.ts`. (Req 21, 22)
- [x] 7. Fixture and expectations: D2 matched in `wk3-sheets.wk3`; update `tests/unit/cli`, `tests/unit/report`, `tests/unit/ui/model/multi-sheet.test.ts` only if they depend on counts (not src/ui); golden unchanged or regenerated. (Req 23, 24)
- [x] 8. Property tests and gate: `tests/property/verify/cross-sheet.property.test.ts`; typecheck, the vitest slice, `check:opcodes`, `check:manifest`. (Req 20, 25)
