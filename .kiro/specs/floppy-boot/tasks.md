# Tasks: Floppy boot (F17)

Red first: write each test and watch it fail before the code that makes it pass. Run `bun run test` and `bun run typecheck` after each task, `bun run build` and `CI=1 bun run e2e` after each task that touches `src/ui`, `playwright.config.ts` or `e2e/`. Test files mirror the source path. Expected values come from `fixtures/manifest.json`, hand calculation in a comment, or an independent reading of the bytes, never from what the code under test printed. Do not edit `src/parser`, `src/formula`, `src/verify`, `src/xlsx`, `src/report`, `src/macro`, `mcp/`, `tests/differential/verify/golden.json` (never run `verify:golden`) or any existing fixture or manifest entry. Requirement numbers are from requirements.md.

Status as of 2026-12-01: a task is ticked when its code and its tests exist in the repo. This was checked by reading the files, not by running the suites. A task with a part that was not built is split: the built part is ticked, the rest stays unticked with a one-line note. Each task keeps the number it had; the letter marks the split.

## Sample

- [x] 1a. The first stakes sample. `fixtures/omb-deficits-1993/HIST01Z1.WK1`, its `LICENSE.txt` and its manifest entry (origin `real`, 990 cells, 0 formulas) exist; `tests/unit/fixtures/manifest.test.ts` and `check:pii` cover them. It was the third sample until `TEPBAH.WK1` replaced it (1c); it stays as a values-only corpus file. (Req 25 to 29)
- [x] 1b. `tests/unit/fixtures/stakes-sample.test.ts`: the OMB licence fields, its manifest entry (real, 990 cells, 0 formulas), a parse with no error diagnostic, and that `src/ui/io/sample.ts` imports `TEPBAH.WK1` with its manifest counts (1,327 cells, 246 formulas) and the DOL licence's Author line.
- [x] 1c. The current stakes sample. `fixtures/dol-eta-budget-1999/TEPBAH.WK1`, its `LICENSE.txt` (source, agency, licence, retrieval date 2026-12-01, redistribution, sha256) and its manifest entry (origin `real`, 1,327 cells, 246 formulas) exist, and `golden.json` holds 246 of 246 matched, all exact. `evidence.md` records both decisions. Still missing: the owner's list of other DOL files that were looked at (not given to the pass that wrote `evidence.md`), and a check of the DOL file's sha256 and source URL in `stakes-sample.test.ts`. (Req 25 to 29)

## Pure model

- [x] 2a. Plan, window, count line, setting. `src/ui/model/boot.ts` (`BOOT`, `phaseAt`, `risenAt`, `bootWindow`, `countLine`) and `src/ui/io/boot-setting.ts` (`shouldPlayBoot`). `tests/unit/ui/model/boot.test.ts` covers the 3,900 ms total and the phase edges, the m21 window with the stored V44 text, the KSBASE and budget windows, and the three count lines. `purity.test.ts` allows read-only `localStorage` in `boot-setting.ts` only. (Req 3, 5, 9 to 11, 13, 14)
- [x] 2c. The boot ends on the finding. `bootWindow` ranks mismatched cells last and always fills its row count (12 desktop, 9 phone) with empty rows, `fitNumber` fits screen numbers to 7 characters (the screen only), and `findingLine` gives the red second line. `tests/unit/ui/model/boot.test.ts` covers the 12 rows of the m21 window, V44's `0.01228` text and last rank, `fitNumber`'s outputs and the V44 finding line (null for KSBASE). (Req 10 to 13)
- [ ] 2d. Not verified: `boot.test.ts` expects the m21 count line "7 of 8 formulas matched, 1 mismatched" (comma) while `countLine` and the e2e spec use " · ". Found by reading; run `bun run test` and fix the stale side. Not written: a test that `findingLine` handles a mismatch with no empty input (`bootFinding`), and one that nothing but `fitNumber` shortens a number.
- [ ] 2b. `tests/unit/ui/io/boot-setting.test.ts` is written and passing (only `off` skips; missing, `on`, `OFF`, empty, `false`, a throwing storage and no storage play). Still missing: a `bootWindow` test for the 4 by 9 phone size the overlay uses (only the 8 by 12 default and one 4 by 10 call are tested).

## Clock and wiring

- [x] 3a. Boot clock and state. `src/ui/hooks/useBoot.ts` (one requestAnimationFrame loop, Escape, the reduced-motion timer, cleanup), `App.tsx` (`boot` state `off | armed | done`, `arm(count)` once per summon, `endBoot`, `inert` page, focus on end) and `SheetView` `quiet` (no sweep while the boot is armed). Covered by `e2e/seance-floppy-boot.spec.ts` (cases 1, 3, 4, 5). The first design's `sweepSchedule` duration, `app-state` boot actions and `useSweep` hand-off were replaced by this. (Req 1, 2, 6, 7, 15, 18, 19)
- [ ] 3b. A unit test of the hook (cancel on unmount, no rAF under reduced motion, Escape) was not written; `app-state.test.ts` has no boot case because the state is not in the reducer.

## Look

- [x] 4a. Art and overlay. `FloppyDrive.tsx`, `BootOverlay.tsx` (labelled modal dialog, `aria-hidden` art, Skip focused first, one `role="status"` element holding the count line and the finding line, Continue under reduced motion), the overlay rules in `app.css` (existing tokens only, one-shot animations, the fade-out only under `prefers-reduced-motion: no-preference`) and the strings in `copy.ts`. Covered by the e2e spec, including axe at 1440, the finding line, the opacity-1 check under reduced motion, the 44 px Skip at 390 and the PNGs. (Req 8 to 14, 16, 18, 20, 23)
- [ ] 4b. Markup tests (`boot-overlay.test.tsx`, `floppy-drive.test.tsx`) and the scan for forbidden words, `<image`, `url(`, `http`, `@font-face` and colour literals were not written. The new `--drive-*` and `--dos-*` tokens and their contrast pairs were dropped on purpose: the overlay uses existing tokens (requirement 22).

## Wiring and samples

- [x] 5a. Wiring. `App.tsx` renders `BootOverlay` over `SheetView` for one raised file, reads `shouldPlayBoot()` through `arm`, and ends the boot on a new summon. Covered by e2e. (Req 1, 7, 15, 16, 17, 19)
- [ ] 5b. `tests/unit/ui/components/app-boot.test.tsx` (markup of the shell with the page `inert`) was not written.
- [x] 6a. The third sample on the first screen. `SampleKind` `"stakes"` and `SAMPLES.stakes` in `src/ui/io/sample.ts` (TEPBAH.WK1), the ghost card "Open a 1990s jobs budget" in `SummonView.tsx` under the one primary pill "Open the 1991 file", with `stakesMeta`, and `stakesSampleLine` in `copy.ts`. Covered by the 390 case of the e2e spec. (Req 2, 25, 27)
- [ ] 6b. Unit tests for `summon-view`, `io/sample` and `copy` (the new line has no "!" and no "correct") were not written. Not written either: a test of the finding-first Summon view (eyebrow, h1 `summonTitle`, one primary).

## Playwright and docs

- [x] 7a. The test opt-out and the spec. `playwright.config.ts` sets `localStorage["lazarus:floppy-boot"] = "off"` through `storageState` for every spec, and `e2e/seance-floppy-boot.spec.ts` clears it and runs: the KSBASE boot under 4,000 ms with focus on the `h1`, axe, the risen colours and the finding line on the m21 file, Skip and Escape, reduced motion (the overlay and screen stay at opacity 1), the opt-out key, and the 1990s jobs budget at 390 ending on "246 of 246 formulas matched". (Req 1 to 7, 15 to 24; Acceptance 1 to 6)
- [ ] 7b. Not in the spec: a batch of two files and a DBF file playing no boot (the code arms a DBF), and axe at 390 with the overlay shown.
- [x] 8a. Steering and README. The README has a "Floppy boot" paragraph and a Settings section with the key, and quotes the budget file's 246 formulas and the values-only file's 990 cells. `product.md`, `design.md`, `tech.md` and `structure.md` list the finding-first boot, the samples, the Pages workflow and the boot files (updated 2026-12-01).
- [ ] 8b. The gate passed after the last update (`bun run typecheck`, `bun run test` with 186+ files, `CI=1 bun run e2e` with 113 tests, `check:manifest`, `check:pii`). Still missing: the README's test counts re-measured against that run, and a `bun run build` result recorded. The suites were not run when this file was updated.
