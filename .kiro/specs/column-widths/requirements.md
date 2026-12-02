# Requirements: column widths

Show each grid column at the width the file stored for it, as 1-2-3 did. Today every column is 112 px, so a label typed across columns is cut at the column edge ("On-Bud | get" in `HIST01Z1.WK1`) and a wide number is shortened ("1.2720E9" for C64 of `02DW.WK1`, whose column holds 1,272,032,000).

Scope: WK1 and WKS files, the browser grid. WK3 and DBF store no width record this reader reads, so they keep the default width. The XLSX writer, the report, the boot screen and the phone status list are not changed.

## Reader

1. The WK1/WKS reader reads COLW1 (opcode 0x0008, 3 bytes: column u16, width u8, in characters) into `Sheet.columnWidths`, a plain object from 0-based column to width.
2. It reads WINDOW1 (opcode 0x0007), the u16 at body bytes 6-7, as the file's default column width into `Sheet.defaultColumnWidth`.
3. A COLW1 with fewer than 3 body bytes, or a WINDOW1 with fewer than 8, gives a `short-record` error diagnostic and no width.
4. A width of 0 (COLW1 or WINDOW1), or a WINDOW1 width above 255, is not stored and gives a `bad-column-width` warning. A COLW1 width is a u8, so it cannot exceed 255.
5. When a column has two COLW1 records the later wins, as with duplicate cells.
6. A file with no such record has neither field (the keys are absent). The two records no longer count as skipped records. COLW2 (0x000A, window 2) stays skipped.
7. The reader never throws on these records; every read is bounds-checked (property tests already cover arbitrary bytes).
8. Both fields cross the worker boundary: `sheetToWire` copies them when present and `sheetFromWire` returns them.

## Grid

9. A column is `round(chars x 112 / 9)` px wide, where chars is its stored width, else the default width of the file, else 9. A file with no width record looks exactly as before (9 characters is 112 px).
10. Column headers, cells, a label's run-over, pinned columns, the opening scroll position, keyboard reveal, the "columns to the left" chip and the virtual window all use those widths. Nothing assumes a column is 112 px.
11. A label runs over the empty cells to its right as before (at most 8 columns); its box is the sum of the widths of the columns it covers.
12. A number is shown whole when it fits its column: a column of `w` characters holds `w - 1` (one for the status mark, as today's 9 holds 8), and a whole number may use one more for its separators. Otherwise it is shortened as before (`short`), with every stored digit kept in `text`, the cell's name, the tooltip and the drawer.
13. No stored value, status or count changes. This is presentation only (ai-boundaries.md).

## Evidence in the real files

14. `HIST01Z1.WK1`: A is 13, B and C 11, D to G 12, default 9. `02DW.WK1`: C 17, D 15, E 13, default 9. `TEPBAH.WK1`: E 33, default 5. `testLotus123.wks`: no COLW1, default 9.
15. In `02DW.WK1` C64 shows `1,272,032,000` in the grid, with no `short`.
