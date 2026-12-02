# Design: column widths

## Where the width record comes from

- **COLW1, opcode 8 (0x08), body 3 bytes: bytes 0-1 column, byte 2 width.** Lotus, "Worksheet File Format", Electronic Edition December 1984, record COLW1: `design/refs/lotus/WSFF2-mettalogic.TXT` (section COLW1, "In 1-2-3, this record contains the width of a column Window 1"), and the quick reference in `design/refs/lotus/WSFF1-mettalogic.TXT` ("COLW1 8 3 Column width, window 1"). COLW2 (0x0A) is the same layout for window 2 and is not read.
- **WINDOW1, opcode 7, bytes 6-7 "column width".** Same document, record WINDOW1. The document does not say this is the worksheet's default width. The real files do: it is 9 in the files whose COLW1 records are mostly different (`HIST01Z1`, `02DW`, `92stlde`, `KSBASE`) and 5 in `TEPBAH.WK1`, which has no COLW1 for its columns 39 and 40 (0-based) and a block of 2-character spacer columns. This is one document plus the fixtures, so it is a working reading: if the file has no WINDOW1 the default is 9, the 1-2-3 default.
- Probe, run on the fixtures with a throwaway test reading the raw records (output kept in `evidence` below).

## Evidence (probe output)

```
HIST01Z1.WK1   WINDOW1 width 9   COLW1 0:13 1:11 2:11 3:12 4:12 5:12 6:12 7:11 8:11 9:9
02DW.WK1       WINDOW1 width 9   COLW1 2:17 3:15 4:13
TEPBAH.WK1     WINDOW1 width 5   COLW1 0:2 1:2 2:2 3:2 4:33 5:10 6:2 7:11 ... 41:9
KSBASE.WK1     WINDOW1 width 9   COLW1 0:5 1:12 2:7 3:8 4:2 5:5 6:6 7:4 8:5
92stlde.wk1    WINDOW1 width 9   COLW1 0:35 1:13 2:12 3:12
testLotus123.wks  WINDOW1 width 9   no COLW1
No file holds a COLW2.
```

## Parser

`src/parser/sheet.ts`: `Sheet.columnWidths?: Record<number, number>` and `Sheet.defaultColumnWidth?: number`.
`src/parser/wk1.ts`: two more branches, `WINDOW1 = 0x0007` and `COLW1 = 0x0008`. `src/parser/diagnostics.ts`: code `bad-column-width`. `src/workers/verify-protocol.ts`: `sheetToWire` adds the fields only when present.

## View model

`src/ui/model/col-widths.ts` (pure, imports `layout.ts` only):

- `DEFAULT_CHARS = 9`, `columnPx(chars) = Math.round(chars * LAYOUT.colWidth / 9)`.
- `buildColumns(count, widths?, defaultChars?)` returns `{ count, chars(col), px(col), total }`.
- `leftEdges(widths: number[]): number[]` prefix sums (length n + 1), for the grid's slots.
- `windowByEdges({ edges, scroll, viewport, overscan })`: the `{ start, end }` of slots that touch the viewport, plus overscan. Same result as `windowRange` when every width is equal.
- `openScrollLeft(edges, firstSlot, lastSlot, bodyWidth)`: where the grid opens sideways. When the formula block is wider than the body and its first column is in view, 0 (as `initialScrollLeft` did: the budget keeps its program names, `e2e/seance-layout-fixes.spec.ts`). Otherwise the least scroll that shows the last formula column, never past the first column's left edge. The only change from `initialScrollLeft` is the case where the block fits but its last column is cut: with KSBASE's real widths N was in view and O (the sample's O3) was cut, which `e2e/seance-visuals-sweep.spec.ts` rejects. `initialScrollLeft` stays in `sweep.ts`, unused by the grid.
- `slotsScrolledOut(edges, scroll)`: how many slots start left of the scroll offset (the chip).

`src/ui/model/grid-model.ts`: `GridModel.columns` (from the sheet's two fields); the number-fit rule takes the column's chars (`chars - 1`, at least 1) instead of the constant `COLUMN_CHARS`, which stays exported as the default.

`src/ui/components/Grid.tsx`: the slot edges replace `slot * LAYOUT.colWidth`; each header and cell gets an inline `width` (and a pinned one an inline `left`), a label's width is the sum over its covered columns. `LAYOUT.colWidth` remains the 9-character width and the CSS fallback.

## Not done

- XLSX `<cols>` widths, the report, the boot screen and WK3 widths.
