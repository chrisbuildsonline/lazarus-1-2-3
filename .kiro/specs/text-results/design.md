# Design: Text results of formulas (WK1 and WKS)

## Evidence

All offsets are from `fixtures/libreoffice-wks-functions/gnome647171-1.wks` (SHA and licence in its manifest entry).

**The STRING record (opcode 0x33).**

- `docs/sources/wk3/lotus-types.h:39`: `#define LOTUS_STRING 0x33`.
- Gnumeric `docs/sources/wk3/lotus.c`, the old-format reader, case `LOTUS_FORMULA` (lines 1629 to 1668): the value is at bytes 5 to 12 of the body. When the high word of the double, masked with `0x7ff8`, equals `0x7ff0`, Gnumeric peeks at the next record (`record_peek_next`, line 1660). If it is `LOTUS_STRING`, it reads that record with `lotus_get_strval (r, 5, ...)` (line 1662), that is the text starts at byte 5 of the STRING body. If it is not, the value is an error. The same pattern is in the WK3-era formula case at line 3005 (offset 6).
- The label case just above (line 1620) reads its text at offset 6: format u8, column u16, row u16, prefix byte, text. So a STRING body is a label body without the prefix byte: format u8, column u16, row u16, text, NUL.
- LibreOffice `op.cxx` `OP_Formula` (lines 134 to 160) skips the 8 result bytes (`r.SeekRel(8)`) and recalculates on load, so it does not read STRING and is no source for the layout. `optab.cxx` has no handler for 0x33. Only Gnumeric is a source for this record. The fixture bytes below are the second source.

**The fixture bytes (`xxd`).**

```
0x2d0  10 00 29 00        FORMULA, body 41 bytes
0x2d4  f1                 format
0x2d5  00 00 04 00        col 0, row 4  (A5)
0x2d9  ff ff ff ff ff ff f0 7f   stored double 0x7ff0ffffffffffff (little-endian), the STRING pattern
0x2e1  1a 00              RPN length 26
0x2e3  ... 06 "Odd" 00 06 "Even" 00 3b 03    IF(MOD(A4,2)=1,"Odd","Even"), return
0x2fd  33 00 0a 00        STRING, body 10 bytes
0x301  f1                 format (same as the formula's)
0x302  00 00 04 00        col 0, row 4  (A5 again)
0x306  45 76 65 6e 00     "Even", NUL
0x30b  01 00 00 00        EOF
```

A4 is 8 (at 0x2bf the NUMBER record `0e 00 0d 00 f1 00 00 03 00 00 00 00 00 00 00 20 40` is col 0, row 3, double 0x4020000000000000 = 8.0), so `MOD(8,2)=1` is false and the formula gives "Even": the engine's result equals the stored text.

The other three FORMULA records of this file store ordinary doubles (their high word is not 0x7ff0), and no other WK1/WKS fixture has a 0x33 record: before the change, `parseWk1` over every `.wk1` and `.wks` under `fixtures/` skipped opcode 0x33 once, in this file. The six KSBASE cells that hold `7ff0000000000000` are NUMBER records (ERR), not formulas.

**ERR versus STRING.** ERR is `7ff0000000000000` (fraction zero); the STRING pattern has a non-zero fraction. Gnumeric's mask `0x7ff8` cannot tell them apart, hence its peek. This reader requires NaN (non-zero fraction) and a following STRING record, so a formula that stores ERR never takes text.

## Layout of the change

```
src/parser/sheet.ts      Cell formula variant: text?: string
src/parser/wk1.ts        STRING (0x33) handling; diagnostic orphan-string-record
src/verify/classify.ts   storedValue(cell) (exported); classify() compares text; classifySheet uses it
src/verify/value.ts      stringResult() message (no text stored)
src/verify/repair.ts     uses storedValue
src/xlsx/labels.ts       storedValue(cached): a text value becomes a text PlannedValue
src/xlsx/plan.ts         no-stored-result note reworded
mcp/lotus-oracle/tools.ts  view(): cached from storedValue; differs() compares text
```

## Parser

`parseWk1` keeps `lastFormula: Extract<Cell, {kind:"formula"}> | null`, set when a FORMULA record is stored, and cleared at the start of the handling of every other record (so "directly after" is exact). For opcode 0x33:

1. read format u8, col u16, row u16; if short, orphan warning;
2. `last` must be non-null, equal col and row, and `Number.isNaN(last.cached)`; otherwise orphan warning;
3. otherwise `last.text = latin1UpToNul(body)` and `lastFormula = null` (so a second STRING is an orphan).

The cell object is mutated before it is shared (the parser owns it until it returns). A formula without text never gets the key, so deep-equal expectations on existing parsed cells stay true. A STRING record still counts in `stats.skippedRecords` only when it is an orphan; a consumed one is not skipped. `stats` gets no new field.

A replaced duplicate: the map holds the later formula; `lastFormula` is the later one too (requirement 6) because the map set and `lastFormula` assignment happen together.

## Verification

```ts
export function storedValue(cell: FormulaCell): Value | null {
  return cell.text !== undefined ? str(cell.text) : valueFromDouble(cell.cached);
}
```

`classify(cached, outcome)` keeps its signature (the repair module calls it). New order of checks:

1. `!outcome.ok` -> unverifiable (as before).
2. `r.t === "str"`: `cached?.t === "str"` -> matched `exact` if `cached.v === r.v`, else mismatched `value-differs`; any other `cached` (null, number, ERR, NA) -> unverifiable `string-result` (requirements 10, 11, 13).
3. `r.t === "num" && r.label` -> unverifiable (U02), as before.
4. `cached === null` -> `cached-not-a-number`.
5. numbers and ERR/NA as before; anything else (including `cached.t === "str"` against a number, ERR or NA) -> mismatched, whose message already prints strings.

Dependents: `sheetContext.read` in `recalc.ts` is untouched. A formula that reads a text-result cell gets the precedent's outcome converted to `string-result`, which is independent of the stored text.

`classifySheet`'s `inputs()` shows `cached: storedValue(c)` for a formula input, the same remembered value (display only; only mismatched cells list inputs).

`CellResult.cached` is `{ t: "str", v }`, which the report, the UI's `format-value` and the MCP tool already pass through as a `Value`.

## XLSX

`storedValue(cached: Value | null)` in `src/xlsx/labels.ts` maps `{t:"str"}` to `{ kind: "text", value: sanitizeXmlText(v).text }` instead of `none`. The adapter's `plain()` already escapes a `text` value, and `{ formula, result: "Even" }` is how exceljs writes a string result. The report counts no new feature code.

## Tests

| Layer | File |
| --- | --- |
| parser | `tests/unit/parser/wk1-string.test.ts` (built bytes, the real fixture, orphans) |
| classify | `tests/unit/verify/classify.test.ts` (text cases), `tests/unit/verify/text-result.test.ts` (sheets built from bytes, dependents, repair) |
| xlsx | `tests/unit/xlsx/labels.test.ts`, `tests/unit/xlsx/plan.test.ts`, round trip in `tests/differential/xlsx` |
| report, mcp | `tests/unit/report/text-result.test.ts`, `tests/unit/mcp/lotus-oracle.test.ts` |
| property | `tests/property/parser/wk1-string.property.test.ts` (arbitrary bytes after a formula never throw) |
| differential | `tests/differential/verify/fixtures.test.ts`, `golden.json`, `manifest.json` counts |

Expected values are the fixture's bytes above and hand-built records, never what the code printed.
