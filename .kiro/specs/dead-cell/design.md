# Design: The dead cell (F23)

## Layout

```
src/ui/
  copy.ts                      deadGhost ("gone"), deadInput(address, cell) (the grid cell's name)
  model/dead-cell.ts           deadCell(results): the first mismatched cell with empty inputs, and those inputs (pure)
  model/pinned.ts              pinned columns as slots: pinnedCols, slotOf, colOfSlot, hiddenLetters (pure)
  model/boot.ts                bootWindow gains dead columns, gaps, ghosts, a row trim; bootPartial (pure)
  model/grid-model.ts          DisplayCell.ghost; the ghost entry and its name in cellLabel
  components/BootOverlay.tsx   tracks with gap markers, ghost cell, inner text span, bootPartial in the status bar
  components/Grid.tsx          `pinned` prop: pinned header and pinned cells, slot-based window
  components/SheetView.tsx     computes the pinned columns from deadCell and passes them to Grid
  styles/app.css               ghost, gap, pinned and restored rules (tokens only)
tests/unit/ui/model/dead-cell.test.ts, pinned.test.ts, boot.test.ts (more), grid-model.test.ts (more)
tests/unit/ui/components/boot-overlay.test.tsx, grid.test.tsx (more)
tests/unit/ui/dead-cell-css.test.ts   the CSS promises: finite flicker, no transform on a boot cell's animation, reduced motion
e2e/seance-dead-cell.spec.ts
```

No change under `src/verify`, `src/parser`, `src/formula`, `src/report`, `src/xlsx`, and none to `drawer-model.ts`, `Drawer.tsx`, `TotalsSurface.tsx`, `SummonView.tsx` or the docs.

## The dead cell

```ts
type DeadCell = { cell: string; col: number; row: number; inputs: { address: string; col: number; row: number }[] };
deadCell(results: readonly CellResult[]): DeadCell | null
```

Take the first result with status `mismatched`. Its `inputs` rows of kind `empty` (at most 3) become the dead inputs; the column and row come from the result's own address by `parseA1`-style parsing of the letters (the same letters `columnLetters` makes). With no empty input the answer is null. Only the first mismatched cell counts, as in `findingLine`, so the boot, the grid and the finding sentence talk about the same cell. The function reads `CellResult` only.

## Boot window

`bootWindow(sheet, results, maxCols, maxRows)` keeps its signature and result and adds `gaps: number[]` and `ghosts: BootGhost[]`.

Columns: compute the formula window as before (`colStart` rule, now with a count). `missing` = the dead input columns (at most 2, ascending, unique) that the window does not hold. When `missing` is not empty, recompute the window with `maxCols - missing.length` columns and put the missing columns in front, in sheet order (`[...missing, ...main].sort`). For m21tab.wk3: used columns 2 to 21 (C to V), so main with 8 columns is O to V; C is missing, so main has 7 columns, P to V, and the window is C, P to V. A gap follows column `cols[i]` when `cols[i+1] - cols[i] > 1`; `gaps` lists those columns (here `[2]`).

Rows: the span is chosen as before (from the used range's first row when the anchor is near the top, else two rows before the anchor). Then rows after `lastUsedRow + 2` are cut, where `lastUsedRow` is the largest row of any cell in the sheet. m21tab.wk3 has rows 44 to 46 (0-based 43 to 45), so the rows are 43 to 47 (0-based), displayed 44 to 48. A sheet longer than the window is not cut.

Ghosts: for each dead input whose column and row are inside the window and that holds no cell, `{ address, col, row, cell }`. `formulas`, `rank` and `status` are unchanged.

`bootPartial(results, totals, risen)`: orders the results like the rise (verify order, mismatched moved to the end, `bootOrder`) and returns `partialTotals(ordered, totals, risen)`. The overlay passes `risenAt(t, results.length)`. With the same order and both reaching their last step only when the Rise phase ends (`risenAt` never gives n before then), the status line shows a mismatch only when the window's last-ranked cell has risen. A unit test walks t in 50 ms steps on m21tab.wk3 and checks that the status line's mismatched count is 1 exactly when V44's window rank is below the window's risen count.

## Overlay

The sheet is a CSS grid. Its tracks are the row-number track, then one track per window column (`minmax(0, 1fr)`) and one narrow track (`var(--space-3)`) after each column of `gaps`. `BootOverlay` builds the `gridTemplateColumns` string and a map from column to track. A gap marker is a `span.boot__gap` in its track from row 1 to the last row, `aria-hidden`. The ghost is a `span.boot__cell.boot__ghost` in its cell's slot with the text from `COPY.deadGhost`. The text of every cell sits in `span.boot__text`.

Cells stay in their slots (requirement 8): the rise animation (`boot-rise`) moves `.boot__text` inside the cell, whose `overflow: hidden` keeps it inside its box. The cell itself gets no transform. The finding cell's pulse (`boot-finding`) used a scale and a drop shadow; it now pulses an inset outline. The matched glow (an outer box shadow) is replaced by an inside outline for the same reason.

Ghost flicker: `.boot:not([data-phase="insert"]) .boot__ghost { animation: boot-ghost calc(var(--dur-slow) * 2) steps(1, end) 3; }` with keyframes that put the outline colour on at 0% and transparent at 50%. Three iterations of 500 ms. After them the base style (outline on) holds. Under reduced motion the durations are 0 and a rule sets `animation: none`.

## Grid: pinned columns

Pins are the dead input columns (`pinnedCols`: unique, ascending, at most 2) passed to `Grid` as `pinned`. `Grid` ignores them when every column of the sheet fits its width. The rest of the columns are *slots*: `slotOf(pins, col)` is `col` minus the number of pins below it, `colOfSlot(pins, slot)` is its inverse.

Layout: `.grid__row` and `.grid__head` become `display: flex`. After the row header (or the corner) comes `.grid__pins`: `position: sticky; left: var(--grid-rowhead)`, `width` = pins x column width, an opaque surface background and a right edge. Pinned cells are absolutely placed inside it at `translateX(k * colWidth)`. Unpinned cells keep `position: absolute`, but their x is `rowHeaderWidth + pinWidth + slot * colWidth` (the row's first `pinWidth` pixels are the in-flow pinned box). So at scroll 0 nothing hides under the pins, and a column scrolled left passes under the opaque pinned box.

Window: `colWindow` runs over slots (`count = cols - pins`), with `viewport = bodyWidth - pinWidth`. The window's slots are mapped back to columns with `colOfSlot`, and the focused column is added when it is not pinned (`withIndex` as before). `reveal` uses the slot for an unpinned column and does nothing sideways for a pinned one. The opening scroll uses the formula columns that are not pinned, as slots, over `clientWidth - rowHeaderWidth - pinWidth`. The chip's hidden columns are the unpinned columns of the slots before `ceil(scroll.left / colWidth)`, written by `hiddenLetters` ("A–B, D–N", a run of one is a letter, `A–D` as before). Its `left` is moved past the pins.

`aria-colindex` stays `col + 2` for every cell. The DOM order puts the pinned cells first in each row; the sheet position, not the DOM position, names a cell, as it already does for a virtual window.

No pins: `pinned` is empty, the pins box is not rendered, slots equal columns, and the markup and positions are the same as before.

## Ghost in the grid

`buildGridModel` takes `deadCell(file.verification.cells)`. For each dead input without a cell in the sheet, it adds a display entry `{ kind: "empty", text: "", align: "right", status: null, ghost: dead.cell }`, before labels' spill is computed, so a label does not run over it. `cellLabel` gives `COPY.deadInput(address, cell)`: "C44, empty. Input of V44 that the file no longer holds." `Grid` adds `cell--ghost` to such a cell. After an approval the sheet holds the number cell (`withRepairs`) and the entry is not made, so `cell--restored` applies instead.

## Restored cell

`.cell--restored` becomes solid: `--status-matched-bg`, a 1.5px solid `--status-matched-mark` outline inside the box, and the matched ink. `.cell--restored .cell__value` plays `restored-rise` once (`translateY` from `var(--space-4)` to none; the value box has `overflow: hidden`, so it stays in the cell), and the cell plays `restored-glow` once (a box shadow from `--glow-matched`). Neither animates the cell's own `transform`, which positions it. Durations are `--dur-slow` multiples (500 ms at most), zero under reduced motion, and a reduced-motion rule sets `animation: none`.

## Decisions

- Pin by reordering (pinned first, the rest by slot) instead of overlaying a sticky box over the natural position: an overlay would hide the leftmost columns at scroll 0.
- One dead cell only. The first mismatched cell is the one the product leads with (`findingLine`).
- The ghost's word is "gone": the column letter and row number are on the screen next to it, so "C44" is not repeated, and the finding line names the cell in full.
- The grid's ghost does not flicker: a flicker on every remount of a virtual cell would be noise, and the boot has already told the story.
- The status line counts all formula cells, the window shows some of them; both use one order so neither gets ahead of the other.
