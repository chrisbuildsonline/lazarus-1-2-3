# Requirements: The dead cell (F23)

Goal: make the finding about `fixtures/noaa-ala-wai-m21/m21tab.wk3` visible. V44 = L44/C44 remembers `0.012281069011234387`, but the file holds no C44. Today nobody sees that: the boot window shows columns O to V and the Sheet grid opens scrolled to the formula columns, with A to O behind a chip. This feature draws C44 as a *ghost* (a dashed outline where a value used to be) next to V44, in the boot and in the grid, and lets an approved repair bring a value back into it. It is presentation only: it changes no value, status or total, and uses no model.

Terms:

- *Dead cell*: the first mismatched formula cell in verify order (`CellResult`, status `mismatched`) whose `inputs` hold at least one row of kind `empty`. For m21tab.wk3 it is V44, and its dead input is C44. `deadCell(results)` in `src/ui/model/dead-cell.ts` is the one function that decides it.
- *Dead input*: an `empty` row of the dead cell's `inputs`, at most 3, in the order the engine lists them.
- *Ghost*: an empty cell that is a dead input, drawn with a dashed outline and a label. Never a value.
- *Pinned column*: a column of a dead input that the grid keeps at the left of its scrolling area, right after the row numbers, like a frozen pane.
- *Gap marker*: a narrow dashed strip between two window columns that are not neighbours in the sheet.
- *Restored cell*: the dead input after an approved repair (`withRepairs`, `cell--restored`), as in approve-fix.
- *Reduced motion*: `prefers-reduced-motion: reduce`.

This spec changes three things in floppy-boot (requirements 9, 11, 13 and the "always fills its row count" rule) and one in approve-fix (requirement 19, the restored cell and the label of an empty input). Where it says so, it replaces them.

## EARS requirements

### The dead cell

1. `deadCell(results)` SHALL be pure and return null unless the first mismatched result has an `inputs` row of kind `empty`. It SHALL return the cell's address, column and row, and its dead inputs (address, column, row; at most 3). It SHALL NOT read the sheet, a clock or the DOM.
2. WHEN a file has no mismatched cell, OR its first mismatched cell has no empty input, THE boot and the grid SHALL look and behave exactly as before this feature, apart from requirement 9 and 10.

### Boot window (`src/ui/model/boot.ts`, `BootOverlay.tsx`)

3. WHEN the dead cell exists, THE boot window SHALL show the dead input columns (at most 2) next to the window of the formula columns, in sheet order. The window keeps its column count (8, or 4 on a phone), so the formula columns give up the room. For m21tab.wk3 at 1440 the columns are C, then P to V; on a phone C, then T to V. A dead input column that the formula window already holds SHALL NOT be added twice.
4. WHEN two neighbouring window columns are not neighbours in the sheet, THE overlay SHALL draw a gap marker between them (dashed, `aria-hidden`, not a column and not labelled with a letter). `bootWindow` SHALL list the window columns after which a gap follows (`gaps`).
5. THE dead input cell, when it lies inside the window, SHALL be drawn as a ghost: a dashed outline in the mismatched mark colour and the word "gone", so a reader sees which cell is gone. `bootWindow` SHALL list the ghosts (`ghosts`: address, column, row, and the dead cell they belong to).
6. WHEN the text screen first shows (Screen phase), THE ghost's outline SHALL flicker: on and off, three times, then stay on. The animation SHALL have a finite iteration count of 3 and use a duration token. Under reduced motion the ghost SHALL not animate (the outline is simply on). No other boot element SHALL flicker.
7. The window SHALL show the rows the file has around the target and at most 2 empty rows after the file's last row. A sheet that ends sooner than the window's row count SHALL NOT be padded to it. For m21tab.wk3 the file's cells are in rows 44 to 46, so the screen shows rows 44 to 48 (five rows: three with cells, two empty). This replaces the "always fills 12 rows" rule of floppy-boot requirement 9. A sheet with more rows than the window keeps the full row count.
8. WHILE cells rise, EACH cell SHALL stay inside its own slot of the text screen. No cell's box SHALL move or grow so that it overlaps another cell's box during the Rise or Count phase: the text may move inside its cell, the cell may not. (A rising cell's translate and the finding cell's scale used to cover a neighbour.)
9. THE status line's running counts SHALL agree with what has risen. They SHALL use the same order as the window's rise (verify order with the mismatched cells last) over all formula cells, so "1 mismatched" appears no sooner than the mismatched cell has risen in the window, and the counts end on the engine's totals. This replaces floppy-boot requirement 6's use of verify order for the status line.
10. The finding line and the count line SHALL stay as floppy-boot requirement 13 says. The ghost is on the screen; the sentence about C44 stays the one `role="status"` text.

### Sheet grid (`Grid.tsx`, `grid-model.ts`, `SheetView.tsx`)

11. WHEN the dead cell exists, THE grid SHALL pin the dead input columns (at most 2, ascending): the pinned columns are drawn first, right after the row numbers, and stay there while the grid scrolls sideways. The other columns follow in sheet order and scroll under the pinned ones' right edge, never under them. For m21tab.wk3 C44 sits next to the row numbers while V44 is in view. A pinned column has its letter in the pinned header. A sheet whose columns all fit in the grid has nothing to scroll sideways, so nothing is pinned (the ghost still shows).
12. THE pinned columns SHALL be outside the virtual column window: the window covers the other columns only, by their position among them (their *slot*). Rows keep their virtual window. The DOM SHALL still hold fewer than 2,000 grid cells on a full 8,192 by 256 sheet.
13. THE grid SHALL keep `aria-rowcount` and `aria-colcount` and give every cell its sheet position as `aria-colindex` (column number plus 2) and `aria-rowindex`, pinned or not.
14. Keyboard navigation SHALL move by sheet position as before. Moving into a pinned column SHALL NOT scroll the grid sideways. Moving to another column SHALL scroll just far enough to show it beside the pinned columns, never under them.
15. THE grid SHALL still open scrolled just far enough to show the formula columns, using the room that is left beside the pinned columns. The chip that names columns scrolled out of view SHALL name only columns that are neither pinned nor visible ("A–B, D–N"), and SHALL sit to the right of the pinned header.
16. THE dead input cell SHALL be drawn as the same ghost as in the boot (dashed outline in the mismatched mark colour, no value, no flicker in the grid), with the accessible name "C44, empty. Input of V44 that the file no longer holds." It SHALL be a normal grid cell (focusable, in the tab order rules of the grid) and SHALL NOT open the drawer. This replaces the name "C44, empty" for that one cell.
17. WHEN no repair is approved, OR it is undone, THE dead input SHALL be the ghost. WHEN the repair is approved, THE cell is the restored cell of requirement 18, and the column stays pinned.

### Approve and undo

18. WHEN a repair is approved, THE restored cell SHALL become solid: the matched background tint, a solid outline (not dashed) in the matched mark colour, its value in the matched ink, and its accessible name as approve-fix requirement 19 ("C44, restored by your approved repair, 14.331"). A short animation (at most 500 ms, played once) SHALL raise the value into the cell from below within the cell's own box, and a one-time glow SHALL settle on it. Under reduced motion there SHALL be no animation, only the final look.
19. WHEN the repair is undone, THE cell SHALL be the ghost again, at once.
20. Approving, rejecting and undoing SHALL change nothing else: the as-found totals, the statuses, the sheet bytes and the downloads follow approve-fix as before.

### Boundaries

21. New strings SHALL be in `src/ui/copy.ts`. CSS SHALL use tokens only: no colour literal, no `infinite`, no literal duration, and no new token (`tests/unit/ui/css-tokens.test.ts`).
22. `src/ui/model` files SHALL stay pure (no React, no DOM; `tests/unit/ui/purity.test.ts`). No new dependency.
23. No change to `src/parser`, `src/formula`, `src/verify`, `src/report` or `src/xlsx`. The feature reads `CellResult.inputs` as it is.
24. Axe SHALL report no serious or critical violation on the boot and the grid with the ghost, at 1440 and 390. The ghost's text and outline SHALL meet the contrast of the tokens they use (4.5 for text, 3.0 for the outline).

## Out of scope

- Ghosts for a second dead cell, or for inputs that are not empty (labels, formulas).
- Making the ghost open the drawer, or a way to type a value into it.
- Pinning columns on a phone: the phone shows the status list, not the grid.
- Changing the finding sentence or the repair copy.

## Acceptance

1. Opening `m21tab.wk3` with the boot on shows a text screen whose columns are C, a gap marker, then P to V, with five rows (44 to 48), C44 a dashed ghost reading "gone" that flickers three times, and V44 rising last. The status line says "0 matched · 0 mismatched" up to the last step and "1 mismatched" only once V44 has risen.
2. After the boot, the grid shows C44 as a dashed ghost right after the row numbers and V44 in view in the same screen, at 1440. At 390, the status list is unchanged.
3. Approve turns C44 into a solid green cell holding 14.331, and Undo turns it back into the ghost.
4. `KSBASE.WK1` and `TEPBAH.WK1` look and behave as before (no pinned column, no ghost, no gap).
5. `bun run typecheck`, `bunx vitest run tests/unit/ui` and the named Playwright specs pass.
