# Design: Floppy boot (F17)

## Layout

```
src/ui/
  model/boot-plan.ts        BOOT_PHASES constants, bootRiseMs, finalLine, shortName (pure)
  model/boot-window.ts      chooseWindow(sheet, verification, size) and windowCells (pure)
  model/boot-setting.ts     shouldPlayBoot(storage) reads `lazarus:floppy-boot` (pure over a Storage-like)
  model/sweep.ts            sweepSchedule gets an optional duration (default unchanged)
  model/app-state.ts        `boot: { fileId; phase } | null`, actions bootStarted, bootEnded
  hooks/useBoot.ts          the phase clock: one requestAnimationFrame loop, cancel on end
  hooks/useSweep.ts         accepts the boot's duration and "already ended" start
  components/BootOverlay.tsx    dialog, Skip, phases, live line
  components/FloppyDrive.tsx    original SVG: drive, disk, shutter, light (aria-hidden)
  components/TextScreen.tsx     the text-mode window (aria-hidden)
  io/sample.ts              SampleKind gains "stakes"
  copy.ts                   boot strings, stakes sample strings
  tokens.css                `--drive-*` and `--dos-*` tokens (copy of the DESIGN.md block)
  styles/app.css            overlay rules (tokens only)
fixtures/<stakes-dir>/      the sample file, LICENSE.txt (named in task 1)
fixtures/manifest.json      one new entry
design/DESIGN.md            token block and contrast pairs for the new tokens
e2e/
  seance-floppy-boot.spec.ts, screenshots/floppy-boot-1440.png, floppy-boot-390.png
  playwright.config.ts or e2e/fixtures: the opt-out for every other spec
tests/unit/ui/               boot-plan, boot-window, boot-setting, boot-overlay.test.tsx, use-boot
```

Dependency rules: everything under `src/ui/model` stays free of React and the DOM (`purity.test.ts` extended to the three new files). `useBoot` and the components use the data the raise worker already returned. No change to `verify`, `parser`, `xlsx`, `report`, `macro` or `workers`.

## Timing

```ts
export const BOOT_PHASES = { insertMs: 800, screenMs: 700, riseMs: 2000, countMs: 300 } as const; // 3800
```

`useBoot` keeps one `performance.now()` origin and one `requestAnimationFrame` loop. The phase is a pure function of elapsed time, `phaseAt(elapsed)`, so a test can walk time without a clock. The hook ends the boot when elapsed reaches the total, on Skip, on Escape, and on unmount. CSS only positions the disk and the lift by a `--boot-t` style value or by phase classes with `--dur-*` durations of at most 800 ms, with one-shot transitions and no `infinite` (the existing token-only CSS test applies).

Rise reuses `sweepSchedule` and `partialTotals` from `model/sweep.ts`. The existing signature gets an optional `durationMs` (default 2,500, so every current call and test is unchanged). `useSweep` takes a `startAtMs` and `durationMs` from the boot, so the rise and the sweep are the same sequence: the grid under the overlay lights up in the order the text-screen cells rise. When the boot ends early, `useSweep` is told to jump to the final state (the same path it uses for a filter change today) and records the sheet as swept.

## Window

```ts
chooseWindow(sheet, verification, size: { rows: number; cols: number }): { top: number; left: number; rows: number; cols: number }
```

Anchor: the first `mismatched` result in verify order; otherwise the first formula result; with no formula result there is no boot (requirement 1). The window tries to hold the anchor's precedents (`CellResult.inputs`, mismatched only) that fit; otherwise it holds the anchor with two rows and one column of context before it. It is clamped to the used range (`sheet` bounds from the parser's cell keys). For `m21tab.wk3` the anchor is V44 (column 21, row 43), so with 8 columns and 12 rows the window starts at column O or later and holds V44, not C44.

`windowCells` returns for each position `{ address, kind, text, status | null }`: `text` from `formatValue(cached, "cached")` for formula cells, the label text for labels, the number for numbers, empty for a missing cell. The status comes from `CellResult.status` and is used only for the rise colour.

## Overlay

```
<div role="dialog" aria-modal="true" aria-label="Raising KSBASE.WK1">
  <FloppyDrive aria-hidden/> <TextScreen aria-hidden/>
  <p role="status" aria-live="polite">   // empty until Count, then the Count line
  <button>Skip</button>                    // "Continue" under reduced motion
</div>
```

The Sheet view container gets `inert` while the overlay is mounted. On end, `useFocusReturn` (existing) moves focus to the Sheet `h1`. The Count line comes from `finalLine(totals)`: `160 of 160 formulas matched`, or the counts of the non-zero states joined with commas. `shortName` keeps the extension and cuts the middle with one `…`.

Reduced motion: `useMatchMedia("(prefers-reduced-motion: reduce)")` selects `phase = "final"` at mount, with a 2,000 ms timeout for the end. No rAF loop starts.

## Art and tokens

The drive is a rounded beige box with a slot, a small light and a front bevel built from SVG paths and rects. The disk is a rounded square with a sliding metal shutter, a label rectangle, a notch and a hub. The text screen is a charcoal panel with a bezel, a title bar reading the file name, a status line, and a grid of `<text>` or monospaced spans on `font-family: ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace`. The title reads "Raising ..." and the screen carries no product name. New tokens: `--drive-body`, `--drive-shade`, `--drive-slot`, `--dos-bg`, `--dos-text`, `--dos-dim`, `--dos-bar-bg`, `--dos-bar-text`. Beige and charcoal are added to the DESIGN.md block with computed contrast ratios taken from the unit test output, as `seance-visuals` did, and `tokens.css` stays a copy of that block. The overlay is the one place where the app is not dark violet; it is a deliberate, brief exception and `design.md` (steering) gets one line saying so (task 8).

A unit test scans the new components and CSS for forbidden words (`Lotus`, `IBM`, `Microsoft`, `Symphony`), for `<image`, `url(`, `http`, `@font-face`, and for colour literals.

## Opt-out

```ts
export const BOOT_KEY = "lazarus:floppy-boot";
export function shouldPlayBoot(storage: Pick<Storage, "getItem"> | null): boolean // false only when getItem(BOOT_KEY) === "off"; a throw or null storage gives true
```

`App.tsx` calls it once per summon with `window.localStorage` inside a try. Playwright: `playwright.config.ts` sets `use.storageState` with `origins: [{ origin: <baseURL>, localStorage: [{ name: "lazarus:floppy-boot", value: "off" }] }]` computed from the same `BASE_URL`/`PORT` logic the config already uses. If task 7 finds that storage state is not applied for a spec that sets its own context, a shared `test` fixture with `context.addInitScript` replaces it. The floppy spec overrides with `test.use({ storageState: { cookies: [], origins: [] } })`.

## Stakes sample

`SampleKind` gains `"stakes"`, with a `SAMPLES.stakes` entry loaded with `?url&no-inline` like the others. The first screen shows it as a third quiet sample action with one line of copy beside the mismatch line. Task 1 does the sourcing; this spec names no file, because none has been checked yet. Selection criteria are requirement 25. Where to look (leads, not findings, each to be checked for licence and for formulas before use): US federal data archives that published `.wk1`, `.wks` or `.wk3` tables in the early 1990s, such as the NOAA NGDC archive that the two Ala Wai files came from (other data sets in the same archive), EPA, USGS, CDC or Census FTP archives, and the openpreserve format corpus. `evidence.md` records for each candidate: URL, agency, licence and the exact grounds, formula count, and the decision. The chosen file is verified with the app's own pipeline (`bun run lazarus <file> --verify`) and its counts are copied to the manifest by the same means the other real files used.

## Unit tests

- `boot-plan`: phases total below 3,900; `finalLine` for 160/0/0, 7/1/0, 3/0/1, 0 formulas; `shortName` keeps the extension and caps the length.
- `boot-window`: for `m21tab.wk3` the window holds V44; for `KSBASE.WK1` it starts at the first formula; with no mismatch and a formula near the top-left the context rows are clamped to the used range; the size caps of requirement 9; a pure function of its inputs (deep-equal twice; inputs frozen).
- Stored values: every formula cell of the window shows `formatValue(cached)`, checked on a sheet whose recalculated value differs from the cached one (the m21 V44), so the screen can never show the recalculated number.
- `boot-setting`: `off` skips; missing, `on`, `OFF`, a throwing storage and `null` play.
- `useBoot` pure core (`phaseAt`, skip, escape, reduced motion final frame, 2,000 ms auto end, cancel on unmount).
- `boot-overlay.test.tsx` (markup): dialog role and name, Skip as the first focusable element, art `aria-hidden`, the status text empty before Count, "Continue" under reduced motion, no forbidden word, no colour literal.
- Sweep: with no duration the schedule is byte-equal to the current one (the existing tests pass unchanged); with 2,000 ms it ends by 2,000 and shows at most one step per 50 ms.

## e2e (`e2e/seance-floppy-boot.spec.ts`)

1. KSBASE.WK1 with the opt-out cleared: the dialog appears; the elapsed time from the dialog appearing to it disappearing is under 4,000 ms; the final status line says "160 of 160 formulas matched"; the Sheet view then shows 160, 0, 0; focus is on the `h1`; no replay after a tab switch.
2. m21tab.wk3 through "Open a real mismatch": the text screen holds the stored 0.012281069011234387 (read from the screen text), V44 ends red, the line reads 7 matched, 1 mismatched.
3. Skip with the mouse, Skip with Enter, and Escape each end it at once (the dialog is gone within one animation frame), with the totals final.
4. `emulateMedia({ reducedMotion: "reduce" })`: one static frame, `document.getAnimations()` empty, "Continue" button, auto end after about 2 s.
5. A batch of two files and a DBF file: no boot.
6. The stakes sample button is on the first screen, loads and verifies with the measured counts; the manifest and `LICENSE.txt` are read by the unit tests, not here.
7. axe at 1440 and 390 with the overlay shown, no console message of type error or warning, no `pageerror`, no request other than static GETs. Screenshots `floppy-boot-1440.png` and `floppy-boot-390.png`.

## Decisions and alternatives

- Boot and sweep share one schedule instead of two animations stacked: the rise is the sweep, so the total stays under 4 s and the cells that light up are the real ones.
- Unverifiable cells rise grey, not red: `product.md` keeps three states, and red would say "wrong" about a cell the engine cannot judge. This is a deliberate difference from the wording "red when it does not".
- Text screen shows stored values only: it is the "before", the grid is the "after". Showing the recalculated value there would blur what is remembered and what is raised.
- Opt-out read from `localStorage`, never written: no storage is created by the app (`seance-visuals` forbade it), and a test can still switch the boot off.
- No sample is named here: guessing a file and its licence from memory would break the fixtures rule (every fixture has a sourced LICENSE note). Task 1 can end with "no file qualifies" (requirement 29).
