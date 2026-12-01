# Design: cross-sheet formulas

## Evidence

A WK3 reference corner is row u16, sheet u8, column u8 (`opcodes-wk3.ts`, `decode.ts readCorner3`). LibreOffice `ReadSRD` turns it into `ScAddress(nCol, nRow, nTab)` with `b3D = nTab != own tab`; relbits bit 2 only says whether the tab is relative. Gnumeric `get_new_cellref` calls `lotus_get_sheet(workbook, data[2])` and sets `sheet = NULL` when it is the formula's own sheet. So the byte is an absolute index in both, and "own sheet" is the only case that is dropped. Gnumeric builds a range with `b.sheet = NULL` when both corners agree, so a range names the sheet once; a range whose corners differ is a 3-D range. The real NOAA files have no cross-sheet formula, so nothing here is `confirmed` by a real file; the synthetic `wk3-sheets.wk3` D2 is the only fixture.

Not found in the sources: how 1-2-3 Release 3 prints a range on another sheet, and whether it prints `$` for an absolute sheet. The printed Lotus text is display only; it never feeds a comparison.

## AST

`Ref` gains `sheet?: number` and `sheetAbs?: true`, set only for a sheet other than the origin's. `Expr` has no new node type. Every consumer that reads `ref.col` and `ref.row` now also reads `ref.sheet`.

## Decoder

`readCorner3` returns a `Ref` with `sheet` instead of a `foreign-reference` fault. For a range, `from.sheet !== to.sheet` (undefined counts as own) gives a `reference-kind-unsupported` fault. `foreign-reference` leaves `FormulaDiagnosticCode`.

## Printers

`printLotus` prefixes `sheetLetter(sheet) + ":"` (with `$`). `printExcel(ast, end, namer)` prefixes `quote(name) + "!"`. Quote rule: plain when it matches `^[A-Za-z_][A-Za-z0-9_.]*$`, is not an A1-style address (`^[A-Za-z]{1,3}[0-9]+$`) and not `R`, `C` or `RnCn`; otherwise `'...'` with `'` doubled. A sheet with no name fails the print with `no-excel-equivalent`.

`excelSheetName` moves to `src/formula/sheet-names.ts` with a new `excelSheetNames`. Alternatives: let verify import from `src/xlsx` (breaks the one-way dependency rule), or copy the rule (two rules can drift). Moving keeps one rule, and `src/xlsx/sheet-names.ts` re-exports it so existing imports and tests keep working.

## Graph and evaluation

`Corner` gets `sheet?`. `precedents` keys and sorts by sheet first (undefined sorts first), so a WK1 result is identical. `buildGraph` stays as it is for one sheet. The workbook graph (`buildWorkbookGraph` in graph.ts) uses node key `sheetByte * 2^30 + cellKey` (cellKey is below 2^30), builds each sheet's sorted formula list, and for a reference or range picks the target sheet's list, then runs the same `naturalOrder`. Node keys sort by sheet then row-major, so the order is deterministic.

`EvalContext.read(col, row, sheet?)` and `rangeItems(from, to, sheet?)`. `recalcWorkbook` makes one context per sheet that dispatches to the target sheet's cells and outcomes. A target sheet byte with no sheet gives `unverifiable` before evaluation (decode step of the workbook path). `recalcSheet` keeps its signature; its decode step marks any AST with a sheet reference as unverifiable (`wk3FormulaNotDecoded`, "no workbook"), so `proposeRepair`, which works on one sheet, never reasons about another sheet's cells (and returns `null` on such a formula).

Circular members print as `A1` on the formula's sheet and `B:A1` on another.

## Classification

`classifyWorkbook` shares its body with `classifySheet` (`classifyCells(sheet, outcomes, lookup, namer)`). `inputs` resolves a reference through its sheet. `verifyWorkbook`: WK3 uses `classifyWorkbook`; every other format and any injected `deps.classify` keep the per-sheet path. A single WK3 sheet with no cross-sheet reference gets the same results either way.

## XLSX

`planCell` drops the special case on `wk3-formula-not-decoded`: an Excel text is written with the stored value. Without one, the generic `untranslatable-formula` note applies. Names: verify and the writer both apply `excelSheetNames` to the workbook's sheet names in order. If a caller passes `writeXlsx` other names than the workbook's, the sheet part of the formula would not match; the CLI, the worker and the tests pass the workbook's names.

## Risks

- Printing of a range on another sheet and of `$` are unverified against 1-2-3 itself.
- Repairs work on one sheet; a repair on a sheet that other sheets read is not rechecked against those sheets.
- 3-D ranges stay unverifiable.
