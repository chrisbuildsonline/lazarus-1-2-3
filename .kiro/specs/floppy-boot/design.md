# Design: Floppy boot (F17)

Brought up to date with the code on 2026-12-01 (first on 2026-11-30). Where the first design differed from what was built, this file now says what was built and why it matters (see "Differences from the first design").

## Layout

```
src/ui/
  model/boot.ts             BOOT phase constants, phaseAt, risenAt, bootWindow, fitNumber, countLine, findingLine (pure)
  io/boot-setting.ts        BOOT_SETTING = "lazarus:floppy-boot", shouldPlayBoot(storage) (read only)
  hooks/useBoot.ts          the clock: one requestAnimationFrame loop, Escape, reduced-motion timer
  components/BootOverlay.tsx    the dialog: drive, text screen, status line, finding line, Skip / Continue
  components/FloppyDrive.tsx    original SVG: drive, disk, shutter, light (aria-hidden)
  components/SheetView.tsx  `quiet` prop: no sweep while the boot is armed or playing
  App.tsx                   boot state ("off" | "armed" | "done"), arm(count), focus on end
  io/sample.ts              SampleKind gains "stakes" (TEPBAH.WK1, ?url&no-inline)
  components/SummonView.tsx the third sample card, "Open a 1990s jobs budget", under the one primary pill
  copy.ts                   boot strings, bootFinding and bootFindingEmpty, stakesTitle, stakesMeta, stakesSampleLine
  styles/app.css            overlay rules (existing tokens only); the fade-out only under no-preference
fixtures/dol-eta-budget-1999/ TEPBAH.WK1 and LICENSE.txt (the third sample)
fixtures/omb-deficits-1993/ HIST01Z1.WK1 and LICENSE.txt (the first choice; now a values-only corpus file)
fixtures/manifest.json      one new entry
playwright.config.ts        storageState sets the opt-out for every spec
e2e/
  seance-floppy-boot.spec.ts, screenshots/boot-rise-1440.png, boot-count-1440.png,
  boot-reduced-1440.png, boot-stakes-390.png
tests/unit/ui/model/boot.test.ts
```

Dependency rules: `src/ui/model/boot.ts` imports no React and no DOM (`tests/unit/ui/purity.test.ts`). The one file that touches `localStorage` is `src/ui/io/boot-setting.ts`, and `purity.test.ts` allows `localStorage` there for reads only (no `setItem`, `removeItem` or `clear`). No change to `parser`, `formula`, `verify`, `xlsx`, `report`, `macro`, `workers` or `mcp/`.

## Timing

```ts
export const BOOT = { insertMs: 600, screenMs: 400, riseMs: 1500, countMs: 1400 } as const;
// BOOT_TOTAL_MS = 3900; BOOT_STATIC_MS = 2000 (reduced motion); BOOT_FRAME_MS = 50
```

The total is 3,900 ms, under the 4,000 ms cap. Count is 1,400 ms: the phase holds the finding card (fix round 3), so the line can be read. `phaseAt(t)` and `risenAt(t, n)` are pure functions of elapsed time, so the unit test walks time without a clock: phases change at 600, 1,000, 2,500 and 3,900 ms; `risenAt` is 0 before the Rise phase, never decreases, and is `n` at its end, with at most one step per 50 ms.

`useBoot(reduced, onEnd)` keeps one `performance.now()` origin and one `requestAnimationFrame` loop that sets the time in 50 ms steps, and calls `onEnd` at 3,900 ms. A `keydown` listener ends the boot on Escape. Under reduced motion no loop starts, the time is set to the total (the final frame) and a 2,000 ms timeout ends it. The effect's cleanup cancels the frame, the timer and the listener, so unmounting leaves nothing behind. CSS transitions and one-shot animations use `--dur-*` tokens, none infinite (`animation: ... 1`), and reduced motion zeroes them.

The Rise phase does not reuse the sweep's `planSweep`. It raises the window's formula cells with `risenAt`, and the status line's running count uses `partialTotals` from `model/sweep.ts`. The sweep itself is not started while the boot is armed or playing (`SheetView` `quiet`), so the Sheet view opens in its final state when the boot ends.

## Window

```ts
bootWindow(sheet: WireSheet, results: readonly CellResult[], maxCols = 8, maxRows = 12): BootWindow
// BootWindow = { cols: number[]; rows: number[]; cells: BootCell[]; formulas: number; gaps: number[]; ghosts: BootGhost[] }
```

Anchor: the first `mismatched` result in verify order; otherwise the first result; with no result, the top left of the used range. `span(at, lo, count, before)` picks `count` consecutive indexes: from `lo` when the anchor is within the first `count` of the used range, else starting `before` indexes ahead of the anchor (two rows). Columns are clamped to the used range (a wide sheet scrolls there). Rows are clamped to the file: after `span`, rows past `lastUsedRow + PAD_ROWS` (`PAD_ROWS = 2`) are cut, so a short sheet shows at most two empty rows after its last row, as the dead-cell spec says (the m21 file holds rows 44 to 46 and the screen shows rows 44 to 48; a sheet longer than the window keeps the full row count). The overlay asks for 8 by 12 on a desktop and 4 by 9 on a phone. The window does not look at precedents, except the dead cell's empty inputs: `deadCell(results)` (`src/ui/model/dead-cell.ts`) gives them, the columns not already in the window (at most 2) go in front of it (the formula columns give up the room), `gaps` lists the columns a gap marker follows and `ghosts` the dead inputs inside the window. For `m21tab.wk3` at 1440 the columns are C, then P to V, and C44 is a ghost.

Rise order is verify order with the mismatched cells moved to the end, so the boot ends on the cell the file cannot prove: `rank` is assigned after that sort, and V44 has the last rank (`boot.test.ts`).

`fitNumber(n, width = 7)` gives a number as a 1-2-3 column of that width showed it in General format: `String(n)` when it fits, else the shortest exponent or precision form that fits. It is applied on the screen only (numbers and a formula's remembered number); the sheet, the checks and the files use the stored double.

`findingLine(results)` returns null unless a formula is mismatched with a numeric remembered value; else `COPY.bootFindingEmpty(cell, fitNumber(v, 10), inputs)` when the engine lists empty inputs ("V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it.") or `COPY.bootFinding(cell, value)`. `BootOverlay` renders it as `boot__finding` inside the same `role="status"` element as the count line, once the Count phase is final.

Each `BootCell` has the text as stored (a label's text; a number or a formula's remembered number through `fitNumber`; a remembered text or error through `formatValue(cached, "cached")`), its alignment, a `span` (a label runs on over empty cells to its right), and for formula cells their `rank` in verify order inside the window (mismatched last) and their real `status`. `rank` and `status` drive the rise colour only.

## Overlay

```
<div class="boot" role="dialog" aria-modal="true" aria-label="Raising KSBASE.WK1" data-phase=...>
  <div aria-hidden> floor, FloppyDrive, text screen (title bar, window grid, status bar) </div>
  <p class="boot__count" role="status">   // empty until the Count phase, then countLine(totals, values)
  <button>Skip</button>                    // "Continue" under reduced motion; focused on mount
</div>
```

`App.tsx` renders the page container with `inert` while `booting` (boot armed, a file raised, exactly one file in the batch). Focus: Skip on mount. On end, an effect focuses the phone cell sheet's close button when the view opened on a cell (the mismatch sample), else the Sheet `h1`. `countLine` gives "160 of 160 formulas matched", "7 of 8 formulas matched, 1 mismatched" (with ", n unverifiable" when there are any) or, with no formulas, "990 values read as stored. No formulas to check." `findingLine` adds the red second line when a formula is mismatched. The status bar of the screen shows the file's byte count and, while it rises, "n matched · n mismatched" from `partialTotals`.

Reduced motion (`useMatchMedia(REDUCED_MOTION)`): the final frame at once (every formula of the window risen, the count line and the finding shown), Continue instead of Skip, and the 2,000 ms timeout. The overlay does not fade out under reduced motion: `.boot[data-phase="count"] { animation: boot-out ... }` sits inside `@media (prefers-reduced-motion: no-preference)` in `app.css`. Before, the fade ran there too, and because reduced motion zeroes the durations it ended at once and hid the still frame.

## Art and tokens

The drive is a rounded box with a bezel, a slot, a grille, an eject mark and a light, built from SVG paths and rects. The disk is a rounded square with a chamfered corner, a label, a sliding shutter, a window and a write-protect notch. The disk label shows the file name cut after 13 characters when longer than 14. The text screen is a panel with a title bar (`A:\NAME`), a header row of column letters, a gutter of row numbers, the cells, scan lines and a status bar, in `--font-mono`.

No new tokens: every fill, stroke and text colour in the overlay is an existing token (see requirement 22). A unit test scanning the new components and CSS for forbidden words, `<image`, `url(`, `http`, `@font-face` and colour literals was planned and not written.

## Opt-out

```ts
export const BOOT_SETTING = "lazarus:floppy-boot";
export function shouldPlayBoot(storage = globalThis.localStorage): boolean // false only when getItem(BOOT_SETTING) === "off"; a throw or no storage gives true
```

`App.tsx` calls it in `arm(count)` once per summon: the boot is armed only when exactly one file is summoned and the setting allows it. `playwright.config.ts` sets `use.storageState` with `origins: [{ origin, localStorage: [{ name: "lazarus:floppy-boot", value: "off" }] }]`, where the origin comes from the same `BASE_URL` and `PORT` logic as the config. `e2e/seance-floppy-boot.spec.ts` overrides it with `test.use({ storageState: { cookies: [], origins: [] } })`. The app writes nothing: `purity.test.ts` flags any use of `localStorage` under `src/ui` except in `src/ui/io/boot-setting.ts`, and there it flags `setItem`, `removeItem` and `clear`.

## The stakes sample

`SampleKind = "proof" | "mismatch" | "stakes" | "macros"`. `SAMPLES.stakes = { name: "TEPBAH.WK1", url }`, imported with `?url&no-inline` from `fixtures/dol-eta-budget-1999/TEPBAH.WK1`. The first screen shows it as the second ghost card under the one primary pill ("Open a 1990s jobs budget", meta "TEPBAH.WK1 · U.S. job training, FY 1984-99 · 246 formulas"), and `stakesSampleLine` names the source and the years. The first screen's order is: the pill "Open the 1991 file" (`SAMPLES.mismatch`, opened on V44), then "Summon the sample" (`SAMPLES.proof`) and the jobs budget (`SAMPLES.stakes`, opened on F13, its first @SUM total, filter "All").

The file is the U.S. Department of Labor, Employment and Training Administration's "Training and Employment Programs, Summary of Budget Authority, FY 1984 to Current (Dollars in 000's)", as published in 2001 (Internet Archive capture of `doleta.gov/budget/tepbah.wk1`, public domain under 17 U.S.C. 105). It has 1,327 cells and 246 formulas, most of them @SUM totals, and all 246 match exactly. `evidence.md` records the candidates and the two decisions: the values-only OMB table first, then this file once it was found. `HIST01Z1.WK1` stays in the corpus, and the app still says what a file without formulas has: the Sheet view shows "No formulas" with the values read as stored, and the boot ends on "990 values read as stored. No formulas to check." (`bootValues`).

## Unit tests (built)

`tests/unit/ui/model/boot.test.ts`:

- the phases total under 4,000 ms and change at 600, 1,000, 2,500 and 3,900 ms; `risenAt` is 0 before the Rise phase, never decreases, and is 160 at its end;
- the window of `m21tab.wk3` holds V44 with the stored value fitted to the screen (`0.01228`), status mismatched and the last rank, and shows 5 rows (44 to 48, the file's three and two empty ones), not 12;
- the window of KSBASE starts at the top left with ranked formulas; the window of `HIST01Z1.WK1` (values only) has no ranks and its title label spans four columns;
- `fitNumber` keeps what fits and shortens the rest to 7 characters; `findingLine` gives the V44 sentence for m21 and null for KSBASE;
- `countLine` for KSBASE, m21 and the values-only file.

The unit test of the m21 count line (`boot.test.ts`, "the count line") expects "7 of 8 formulas matched, 1 mismatched" with a comma, while `countLine` and the e2e spec use " · ". The comma and the dot differ; this was found by reading the files, not by running the suite, and which side is stale is not established. Run `bun run test` and fix whichever side is wrong.

Not written: `boot-setting`, the pure `useBoot` core, `BootOverlay` and `FloppyDrive` markup tests, the forbidden-word and colour-literal scan, the `SAMPLES.stakes` and `SummonView` tests, and `app-state`/`sweep` tests for boot state (the state lives in `App.tsx` and `sweep.ts` was not changed). `purity.test.ts` covers the setting file's `localStorage` use.

## e2e (`e2e/seance-floppy-boot.spec.ts`, built)

1. 1440, KSBASE.WK1 with the opt-out cleared: the dialog is labelled "Raising KSBASE.WK1", Skip is focused, the page is `inert`, the art is `aria-hidden`; the elapsed time from the dialog appearing to it going is under 4,000 ms (measured with a `MutationObserver` on the page's clock); the status line reads "160 of 160 formulas matched"; then the `h1` is focused and the totals say 160, 0, 0; no unlit sweep cell remains. Screenshots `boot-rise-1440.png` and `boot-count-1440.png`.
2. 1440, "Open the 1991 file" under reduced motion: one risen mismatched cell and seven matched, the count line "7 of 8 formulas matched, 1 mismatched", the finding line "V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it.", axe with no serious or critical finding. (That V44 rises last is pinned in `boot.test.ts`, not in e2e.)
3. Skip and Escape each end the boot within 300 ms, with the heading (or V44's drawer) holding focus.
4. Reduced motion on KSBASE: the count line at once, Continue focused, the overlay and the screen at opacity 1 (no fade-out), no running animation of non-zero duration, Continue ends it. Screenshot `boot-reduced-1440.png`.
5. The opt-out key set in `localStorage` turns the boot off.
6. 390, "Open a 1990s jobs budget" (TEPBAH.WK1): the dialog fits (no sideways scroll), Skip is at least 44 px tall, the line is "246 of 246 formulas matched", then the sheet's meta line shows "U.S. Department of Labor". Screenshot `boot-stakes-390.png`.

Not written: a batch of two files or a DBF file playing no boot, and an axe run at 390.

## Differences from the first design

- One module (`model/boot.ts`) holds the plan, the window and the count line; the setting lives in `io/boot-setting.ts`. The first design had `boot-plan.ts`, `boot-window.ts` and `boot-setting.ts` under `model/`, plus a `TextScreen.tsx`; the text screen is inside `BootOverlay.tsx`.
- Boot state is `useState` in `App.tsx`, not in the reducer, and `SheetView` takes a `quiet` prop instead of `useSweep` taking a start time and duration. `sweep.ts` and `useSweep.ts` are unchanged.
- No new colour tokens. The first design added `--drive-*` and `--dos-*` and called the overlay a palette exception.
- Timings are 600, 400, 1,500 and 1,400 ms (3,900), not 800, 700, 2,000 and 300 (3,800). The first build used 700, 500, 1,800 and 900 ms (also 3,900); fix round 3 moved 700 ms from the disk, the screen and the rise to the Count phase, so the finding card holds longer.
- The window holds the dead cell's empty input columns (dead-cell spec) but not other precedents, a phone window is 4 columns by 9 rows, and a window ends two empty rows after the file's last row instead of filling its row count (the first design and the first build filled it with empty rows; dead-cell requirement 7 replaced that, 2026-12-01).
- The mismatched cells rise last and a red finding line follows the count line; the first design ended on the count alone.
- The screen fits numbers to 7 characters (`fitNumber`, now in `src/ui/model/fit-number.ts` and re-exported by `boot.ts`; the grid uses the same function at 8 characters, `COLUMN_CHARS`); the first design clipped and never rounded. Only the screen is shortened: the checks, the sheet, the XLSX and the report keep the stored double.
- The overlay does not fade out under reduced motion.
- The third sample changed from a values-only table (`HIST01Z1.WK1`, "Open a 1993 budget disk") to a file with 246 exact formulas (`TEPBAH.WK1`, "Open a 1990s jobs budget"). The values line stays in the code for files without formulas, and no bundled sample shows it.

## Decisions and alternatives

- Unverifiable cells rise grey, not red: `product.md` keeps three states, and red would say "wrong" about a cell the engine cannot judge. This is a deliberate difference from the wording "red when it does not".
- The text screen shows stored values only: it is the "before", the grid is the "after". Showing the recalculated value there would blur what is remembered and what is raised.
- The opt-out is read from `localStorage` and never written: the app creates no storage (`seance-visuals` forbade it), and a test can still switch the boot off.
- The sample is named in the spec now that a file was found and its licence checked (`evidence.md`). The first design named none, because guessing a file and its licence from memory would break the fixtures rule.
- The boot ends on the finding because the first screen leads with it: the pill opens the 1991 file, and the animation that follows must not end on a green count that hides the one red cell.
