# Requirements: WK3 formulas that read another sheet (cross-sheet)

Goal: a Lotus 1-2-3 Release 3 formula that reads a cell or range on another sheet of the same workbook is decoded, printed, recalculated and written to XLSX like any other formula, instead of stopping with `foreign-reference` and the reason `wk3-formula-not-decoded`. Cells are still compared with the stored result, which is never changed.

Terms:

- *Own sheet*: the sheet byte of the formula cell (`Origin.sheet`, 0 when absent).
- *Sheet byte*: the u8 inside a WK3 reference corner (row u16, sheet u8, column u8). Both reference readers store it as the absolute index of the sheet, not as an offset: LibreOffice `ReadSRD` (`ScAddress(nCol, nRow, nTab)`, relbits bit 2 only sets the relative-tab flag) and Gnumeric `get_new_cellref` (`lotus_get_sheet(workbook, data[2])`, relbits not used for the sheet). Sources: `docs/sources/wk3/lotform.cxx` 320-343 and `lotus-formula.c` 713-728.
- *Lotus sheet letter*: 0 is A, 25 is Z, 26 is AA (the existing `sheetLetter`).
- *Excel sheet name*: the name `excelSheetName` gives the sheet, applied to the workbook's sheets in order with one shared `taken` set. It is the name `writeXlsx` writes.

## EARS requirements

### Decode

1. `Ref` (src/formula/ast.ts) SHALL get an optional `sheet` (the absolute sheet byte) and an optional `sheetAbs: true`. A reference on the own sheet SHALL NOT carry either, so every WK1, WKS and own-sheet WK3 tree is identical to before.
2. WHEN a WK3 reference token (0x01) names a sheet byte other than the own sheet, THEN the decoder SHALL return a `ref` node whose `ref.sheet` is that byte. `sheetAbs` is `true` when relbits bit 2 is clear, and absent otherwise.
3. WHEN a WK3 range token (0x02) has both corners on one sheet other than the own sheet, THEN the decoder SHALL return a `range` node whose two corners carry that sheet.
4. WHEN the two corners of a range name different sheets (a 3-D range, including one corner on the own sheet), THEN the decoder SHALL stop with the error `reference-kind-unsupported` naming both sheet letters, and the cell SHALL be `unverifiable` with the reason `decode-error`. Nothing is guessed.
5. The `foreign-reference` diagnostic code SHALL be removed; no decoder path emits it.
6. A row above 8191 on another sheet SHALL still give `reference-out-of-grid`.
7. The WK1 dialect SHALL never set `sheet`.

### Print

8. `printLotus` SHALL print a reference with `sheet` as `<letter>:<ref>` (for example `B:A1`), with a `$` before the letter when `sheetAbs` is set (`$B:A1`). A range with `sheet` SHALL print `B:A1..A3` (the sheet once, on the first corner).
9. `printExcel` SHALL take an optional sheet namer `(index) => string | undefined`. A reference or range with `sheet` SHALL print as `Name!A1` and `Name!A1:B2`, with the name wrapped in single quotes, an apostrophe doubled, when it is not a plain identifier (`'Data 1'!A1`, `'2024'!A1`) or reads like a cell address (`'A1'!B2`). WHEN the namer is absent or returns `undefined`, THEN printing SHALL fail with `no-excel-equivalent` naming the sheet letter, and no text is guessed.
10. `translateFormula(rpn, origin, dialect, sheetName?)` SHALL pass the namer to `printExcel`.
11. `excelSheetName` SHALL move to `src/formula/sheet-names.ts` (pure) so verify can name sheets as the writer does; `src/xlsx/sheet-names.ts` SHALL re-export it, and `excelSheetNames(names)` SHALL apply it to a list with one shared `taken` set.

### Verify

12. `src/verify` SHALL export `recalcWorkbook(workbook)`: one dependency graph over the formula cells of all sheets, nodes keyed by sheet byte and cell, ordered with the same Tarjan natural order as `recalcSheet`, so a formula reads the recalculated outcome of a formula on another sheet.
13. A cycle that passes through two or more sheets SHALL be a circular reference for every member, with addresses printed as `B:A1` for cells on another sheet than the formula's own.
14. `evaluate` contexts SHALL take the sheet as a third argument of `read` and `rangeItems`; absent means the own sheet. `precedents` SHALL carry the sheet of each corner.
15. WHEN a formula reads a sheet byte the workbook does not have, THEN the cell SHALL be `unverifiable` with the reason code `wk3-formula-not-decoded` and a message naming the missing sheet letter. No new reason code is added. A formula that reads that cell is `unverifiable` through the existing precedent rule.
16. `classifyWorkbook(workbook)` SHALL give one `CellResult[]` per sheet. For a mismatched cell, `inputs` SHALL include cells on other sheets, addressed `B:A1`. The Excel text SHALL come from `translateFormula` with the namer of requirement 11.
17. `verifyWorkbook` SHALL use `classifyWorkbook` for a WK3 workbook. WHEN `deps.classify` is given, THEN it SHALL be used per sheet, as before. WK1, WKS, DBF and unknown input SHALL go through the per-sheet path unchanged: their results are `toEqual` to those of `verifySheet`.
18. `recalcSheet(sheet)` and `classifySheet(sheet)` (one sheet, no workbook) SHALL treat a formula with a reference to another sheet as `unverifiable` with `wk3-formula-not-decoded` ("reads another sheet, no workbook given"). `proposeRepair` SHALL return `null` for a formula that has such a reference.
19. The stored result SHALL NOT be changed or rounded to make a cell match.
20. `src/verify`, `src/formula` and `src/parser` SHALL stay pure: no `Date`, DOM, `node:*` or new dependency; recursion only along the AST as before.

### Write

21. WHEN a formula has an Excel text, THEN the XLSX writer SHALL write it with the stored value, whatever the reason code. The `wk3-formula-not-translated` note SHALL no longer be given for a cross-sheet formula that was translated.
22. WHEN a formula with the reason `wk3-formula-not-decoded` has no Excel text (a missing sheet), THEN the writer SHALL write the stored value as a plain value with the `untranslatable-formula` note.

### Fixtures and expectations

23. In `fixtures/wk3-sheets/wk3-sheets.wk3` `Totals!D2` (`+B:B1`, stored 1, B:B1 = 1) SHALL be `matched`, and the file SHALL read 2 matched, 0 mismatched, 1 unverifiable (E2, unknown token). Its Lotus text is `+B:B1` and its Excel text is `+B!B1`.
24. The real fixtures' counts SHALL NOT change. `tests/differential/verify/golden.json` SHALL be regenerated only if it changes.
25. Property tests SHALL show: a decoded tree re-encoded on another sheet round-trips with the sheet set; a cross-sheet sum equals the sum of the other sheet's cells; verification never throws on generated multi-sheet workbooks; a cycle across sheets is always circular.
