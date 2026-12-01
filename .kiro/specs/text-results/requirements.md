# Requirements: Text results of formulas (WK1 and WKS)

Goal: a WK1 or WKS formula that returns text is compared with the text the file stored for it, instead of being left unverifiable with the reason `string-result`.

The real case: `fixtures/libreoffice-wks-functions/gnome647171-1.wks`, A5 = `@IF(@MOD(A4,2)=1,"Odd","Even")`. A4 holds 8, so the formula gives "Even". The FORMULA record stores the bit pattern `7ff0ffffffffffff` in place of a number, and the next record is a STRING record (opcode 0x33) holding "Even". Before this feature A5 was `unverifiable` (`string-result`) and the file's 4 formulas counted 3 matched, 0 mismatched, 1 unverifiable.

Terms:

- *Stored text*: the text of the STRING record that directly follows a FORMULA record, for the same cell.
- *Text-result cell*: a formula cell that has stored text.

Evidence for the record layout is in `design.md`, "Evidence".

## EARS requirements

### Parser (`src/parser`)

1. The `Cell` formula variant SHALL gain an optional field `text?: string`. It SHALL be set only by the WK1/WKS reader, and only for a formula cell that has stored text. A formula cell without stored text SHALL have no `text` property at all (so every existing deep-equal on a parsed formula cell still holds).
2. WHEN a record with opcode 0x33 (STRING) comes directly after a FORMULA record, AND its body holds a format byte, a column u16 and a row u16 equal to the formula's, AND the formula's stored double is NaN (the STRING pattern, exponent 0x7FF and a non-zero fraction), THEN `parseWk1` SHALL set `text` on that formula cell to the bytes after the 5-byte head up to the first 0x00 or the end of the body, one character per byte (the same decoding as a label).
3. The text SHALL be kept as stored: no trimming, no case change, no normalisation. An empty text (a body that ends at the NUL) SHALL give `text: ""`, which is a stored text and not a missing one.
4. WHEN a STRING record does not meet requirement 2 (it follows no formula, follows a record that is not a FORMULA, names another cell, is shorter than 5 bytes, or follows a formula whose stored double is not NaN), THEN `parseWk1` SHALL leave every cell unchanged, count the record as skipped (as before), and add one diagnostic with severity `warning` and code `orphan-string-record`. It SHALL NOT throw.
5. Two STRING records after one formula: the first one SHALL be read as the stored text and the second SHALL be handled by requirement 4.
6. WHEN a later record replaces a formula cell (a duplicate address), THEN a STRING record SHALL attach only to the formula that directly precedes it; the replaced cell's text is gone with it.
7. `parseWk3` and `parseDbf` SHALL NOT change. (WK3 keeps its text results in a different record, FORMULASTRING 0x1A, which is not read here.)
8. The reader SHALL stay pure and bounds-checked: no clock, no DOM, no `node:` import.

### Verification (`src/verify`)

9. The engine SHALL read the remembered value of a formula cell as `{ t: "str", v: text }` when the cell has `text`, and as `valueFromDouble(cached)` otherwise. One exported function SHALL do this, and `classifySheet` and `proposeRepair` SHALL both use it, so a cell has one remembered value everywhere.
10. WHEN the recalculated value is text AND the remembered value is text, THEN the cell SHALL be `matched` with reason `exact` if the two strings are identical (same characters, case-sensitive, no trimming), and `mismatched` with reason `value-differs` if they are not.
11. WHEN the recalculated value is text AND the cell has no stored text (its stored double is NaN with no STRING record, or a number), THEN the cell SHALL stay `unverifiable` with reason `string-result`. The message SHALL say that the file stores no text for the formula, not that the text is not read.
12. WHEN the recalculated value is a number, ERR or NA AND the remembered value is text, THEN the cell SHALL be `mismatched` with reason `value-differs`, and the message SHALL show both.
13. WHEN the recalculated value is text AND the cell has no stored text, even though its stored double is a number, THEN the cell SHALL stay `unverifiable` with `string-result` (requirement 11), as it is today: only stored text is compared with text.
14. A formula that reads a text-result cell SHALL behave as before: it SHALL be `unverifiable` with `string-result` or `depends-on-unverifiable` exactly as today, whatever the text says. A label result (rule U02) SHALL stay `unverifiable`. No other classification SHALL change: the counts of every fixture other than the one with a text result SHALL be unchanged.
15. The tolerance SHALL NOT apply to text. `src/verify` SHALL stay pure: no `Date`, no DOM, no `node:` import (`tests/unit/verify/purity.test.ts`).
16. The reason code set SHALL NOT change. The `matched` message for a text result SHALL name both the formula's text and say it equals the stored text.

### Outputs

17. In a `CellResult`, `cached` SHALL be `{ t: "str", v: text }` for a text-result cell, so the JSON and HTML reports show the stored text beside the recalculated text without a new field. The report SHALL need no new section.
18. The XLSX writer SHALL write a text-result formula with its stored text as the cached result (a string result next to the formula, never a number), so reading the workbook back gives the formula and the text. The text SHALL be written through the writer's existing XML sanitising. A formula with no remembered value SHALL still get the `no-stored-result` note, reworded so it does not say the text "is not read yet".
19. The lotus-oracle `diff_workbooks` SHALL report a changed stored text of a formula cell as a difference in `cached`, and `verify_file` SHALL show the text as the cell's `cached` value.
20. The approve-fix proposal (`proposeRepair`) SHALL stay as it is: it reads only a numeric remembered value, so a text-result cell never gets a proposal, and other formulas' statuses are compared with the same remembered values as `classifySheet` uses (requirement 9).

### Measured

21. For `gnome647171-1.wks`: before, 4 formulas with 3 matched, 0 mismatched, 1 unverifiable (A5, `string-result`); after, 4 formulas with 4 matched, 0 mismatched, 0 unverifiable (A5 `exact`). The fixtures `manifest.json` counts and `tests/differential/verify/golden.json` SHALL say so, and `golden.json` SHALL be written by `bun run verify:golden`.

## Out of scope

WK3 FORMULASTRING (0x1A), text results in other sheets of a WK3 workbook, LMBCS decoding of non-ASCII text (the reader keeps one character per byte, as it does for labels), string functions the engine does not know (they stay `unsupported-function`), and any change to `src/ui`, `e2e/`, `README.md` and `docs/` (someone else updates those).

## Acceptance

1. `parseWorkbook` on `gnome647171-1.wks` gives A5 with `text: "Even"`; the cells of the other fixtures have no `text`.
2. `verifyBytes` on the same file gives 4 matched; A5 is `matched`, reason `exact`, `cached` and `recalculated` both `{ t: "str", v: "Even" }`.
3. A built WK1 whose STRING record says "Odd" for the same formula gives `mismatched`, `value-differs`; with no STRING record it gives `unverifiable`, `string-result`.
4. The XLSX of the fixture, read back with exceljs, holds A5 with the formula and the result "Even".
