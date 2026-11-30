# Requirements: Floppy boot (F17)

Goal: when one file is opened, a short original animation plays before the Sheet view settles. A 3.5-inch disk slides into a beige drive, a text-mode screen shows a window of the file's real cells as stored, then each formula cell rises into the modern grid as it is re-derived, green when it matches and red when it does not, and the animation ends on the match count. It lasts under four seconds (3,900 ms), can be skipped at once, and never changes a result. This spec also adds a third sample on the first screen, next to the soil survey and the NOAA mismatch: a real public-domain 1993 federal budget table. It has no formulas, and the app says so (`evidence.md` records the search and the decision).

Terms:

- *Boot*: the whole animation and its overlay. *Phases*: Insert (disk and drive), Screen (text-mode window), Rise (cells rise and take their colour), Count (the final line).
- *Window*: the block of rows and columns of the sheet shown on the text-mode screen.
- *Sweep*: the existing one-shot verification sweep of `seance-visuals` (`useSweep.ts`, `model/sweep.ts`).
- *Opt-out*: the localStorage setting that turns the boot off.
- *Reduced motion*: `prefers-reduced-motion: reduce`.
- *Stakes sample*: the real public-domain file of requirement 25, `fixtures/omb-deficits-1993/HIST01Z1.WK1`.

## EARS requirements

### When it plays

1. WHEN exactly one file has been raised from a summon, AND the opt-out is not set, THE app SHALL play the boot over the Sheet view for that file's first sheet, once. It SHALL NOT play again for the same raised file on a tab switch, filter change, drawer open, step change or re-render, and SHALL NOT play for a batch of two or more files or for a file picked later from the batch list. A file with no formulas (the stakes sample) SHALL play and end on the values line of requirement 13. (As built, `App.tsx` arms the boot when exactly one file is summoned and does not look at the format, so a DBF table plays too; no test pins that.) While the boot is armed or playing, the verification sweep SHALL NOT run (`SheetView` `quiet`).
2. WHEN a sample is summoned ("Summon the sample", "Open a real mismatch", or the stakes sample), THE boot SHALL play on the same terms as for a dropped file.
3. The opt-out SHALL be the key `lazarus:floppy-boot` in `localStorage` with the value `off`. The app SHALL only read it. It SHALL treat a missing key, any other value, or a storage that throws as "play". The key and value SHALL be documented in the README and in `tech.md`.
4. The boot SHALL write nothing to storage, set no cookie, make no network request and load no remote asset, font or script.

### Timing

5. The boot SHALL last less than 4,000 ms from the overlay mounting to the overlay unmounting, on a normal run. The schedule SHALL be fixed constants in one module (`BOOT` in `src/ui/model/boot.ts`): Insert 700 ms, Screen 500 ms, Rise 1,800 ms, Count 900 ms, which total 3,900 ms (`BOOT_TOTAL_MS`). The Count phase is long enough to read the line. A unit test SHALL fail if the constants total 4,000 ms or more (`tests/unit/ui/model/boot.test.ts`; phase boundaries at 700, 1,200, 3,000 and 3,900 ms). Under reduced motion the static frame stays `BOOT_STATIC_MS` = 2,000 ms.
6. The Rise phase SHALL raise the formula cells of the window in verify order, with `risenAt(t, n)` from `src/ui/model/boot.ts`, at most one new step per `BOOT_FRAME_MS` = 50 ms. The status line's partial totals SHALL come from `partialTotals` in `src/ui/model/sweep.ts`. The boot does not call `planSweep`, and `src/ui/model/sweep.ts` is unchanged (its default of at most 2.5 s applies when no boot plays).
7. WHEN the boot ends, in any way, THE Sheet view SHALL show the final state (totals equal to `SheetVerification.totals`, every formula cell with its real status). The sweep SHALL NOT run for that file: it is held off while the boot is armed or playing, and the sheet opens already final.

### Phases

8. Insert: an original illustration of a 3.5-inch disk (metal shutter, label, write-protect notch) slides into a drive with a slot and a small activity light that comes on once the disk is in. It SHALL be drawn as inline SVG made for this app (`FloppyDrive.tsx`). The disk label SHALL show the file name, cut after 13 characters with an ellipsis when it is longer than 14. The text screen's title bar reads `A:\` and the file name in capitals.
9. Screen: a text-mode screen (a title bar, a status line with the file's size in bytes and the running count, bundled system monospace fonts only, scan lines) SHALL show the window. The window SHALL hold at most 12 rows and 8 columns at 1440 px and at most 9 rows and 4 columns on a phone, with column letters and row numbers, and never more than the sheet's used range.
10. The window SHALL show the cells exactly as stored: a label as its text, a number as the number the file holds, and a formula cell as the number or text the file remembers for it, never the recalculated value. A formula cell SHALL NOT be shown as its formula text. A formula's remembered value SHALL use the app's `formatValue` with the cached source and a number the file holds SHALL use `formatNumber`. A label runs on over the empty cells to its right (as on a DOS screen) and stops at the next occupied cell; a value wider than its column is clipped, never rounded.
11. The window SHALL be chosen around the first mismatched formula cell in verify order. IF no formula cell is mismatched, THEN it is chosen around the first formula cell in verify order, and IF there is none, THEN it starts at the top left of the used range. The anchor column SHALL sit at the middle of the window's columns and the anchor row two rows from its top, where the used range allows; at the edge of the used range the window starts there. The window does not try to include the anchor's precedents (V44 and C44 are 19 columns apart). The choice SHALL be a pure function of the sheet and the verification (`bootWindow` in `src/ui/model/boot.ts`).
12. Rise: the formula cells that fall inside the window SHALL lift off the text screen one by one, in verify order, and take green when their status is Matched and rose when it is Mismatched. A cell that is Unverifiable SHALL take the slate grey, never red or green. The boot's own tint comes from the existing status tokens, and the cell keeps its text and, for Mismatched, a left mark, so colour is never the only signal. (Formula cells outside the window are not drawn on the overlay; the Sheet view under it is already in its final state.)
13. Count: the overlay SHALL end on one line built from `SheetVerification.totals` by `countLine`: "160 of 160 formulas matched" when all match, "7 of 8 formulas matched · 1 mismatched" otherwise (with ", n unverifiable" when there are any), and for a file with no formulas "990 values read as stored. No formulas to check." The line SHALL NOT contain "!" or the word "correct". It is the one `role="status"` element of the dialog and is empty until the Count phase.
14. The overlay SHALL NOT show any number that is not either a stored value from the file or an engine total. No figure shown while it plays SHALL decrease.

### Controls and accessibility

15. The overlay SHALL have a visible Skip button, reachable first by Tab and holding focus when the boot starts, and the Escape key SHALL end the boot at once. Skip and Escape SHALL end it on the same frame, with the final state of requirement 7, without a transition.
16. The overlay SHALL be a labelled dialog (`role="dialog"`, `aria-modal="true"`, an accessible name that says the file is being raised). The art SHALL be `aria-hidden`. While it shows, the Sheet view SHALL be `inert`. WHEN it ends, focus SHALL move to the Sheet view's heading, and a screen reader SHALL hear one polite status with the Count line.
17. The sheet's cell labels and the totals' screen-reader text SHALL carry the real statuses and engine totals from the first frame, as in the sweep.
18. WHILE reduced motion is on, THE boot SHALL show one static final frame: the disk in the drive, the text screen with the window, every formula cell of the window already in its final colour, and the Count line. Nothing SHALL move, no CSS or Web animation SHALL run, and the Skip button SHALL read "Continue". The frame SHALL end on Continue, on Escape, or after 2,000 ms.
19. WHEN the user starts another summon, changes the file, or the page unmounts the view during the boot, THE boot SHALL end at once, cancel its frame requests and timers, and leave no listener behind.
20. The boot SHALL NOT loop, flicker, pulse or play sound. Every text pair SHALL have a WCAG contrast of at least 4.5 and every graphic pair at least 3.0, computed by the existing token contrast test. Axe SHALL report no serious or critical violation with the overlay shown, at 1440 and 390, with no rule disabled.
21. The boot SHALL NOT produce a console error, warning or page error.

### Look and original art

22. All art SHALL be original: no Lotus, IBM or Microsoft name, logo, colour scheme, screen layout, font or other trade dress, no copy of a manufacturer's disk label, and no raster image. As built, the overlay adds no colour tokens: the drive, the disk and the text screen use the app's existing tokens (`--primary` for the drive case, `--accent-soft` and `--text` for the disk, `--canvas` and `--surface` for the screen, the status tokens for the risen cells), so the contrast pairs already in the token test cover them and `design/DESIGN.md` and `src/ui/tokens.css` are unchanged. The overlay is therefore not a palette exception. There SHALL be no colour literal in a component or in CSS.
23. The overlay SHALL fit 1440x900 and 390x844 with no sideways scroll, and its Skip button SHALL be at least 44 px tall on a phone.

### Test opt-out

24. The Playwright suite SHALL set the opt-out for every spec by default through `playwright.config.ts` or a shared fixture, so no existing spec waits for the boot. Only `e2e/seance-floppy-boot.spec.ts` SHALL clear it. The sweep and its specs SHALL behave exactly as before.

### The stakes sample

25. The first screen SHALL offer a third sample, "Open a 1993 budget disk", next to "Summon the sample" and "Open a real mismatch": one real Lotus 1-2-3 worksheet (WKS, WK1 or WK3) from a public source whose licence allows redistribution (a US federal government work, CC0 or public domain dedication), that concerns something that affects people (public money), is small enough to load as one asset, and holds no personal data (the `check:pii` scan passes, with no allowlist entry added for personal data). It is NOT required to hold a formula. WHEN it holds none, THE app SHALL say so: the Sheet view shows "No formulas" and the number of values read as stored, and the boot ends on the values line of requirement 13. It SHALL NOT claim a verification result for a file with no formulas.
26. The sample's directory SHALL hold `LICENSE.txt` with the source URL, the author or agency, the licence and its grounds, the date retrieved, and whether it may be redistributed (the form of the existing `LICENSE.txt` files), and `fixtures/manifest.json` SHALL hold its entry (path, format, origin `real`, `sourceUrl`, `license`, `sha256`, counts, expected values) in the form of the other real files. `check:manifest` and `check:pii` SHALL pass. The chosen file is `fixtures/omb-deficits-1993/HIST01Z1.WK1` (OMB Table 1.1, 1789 to 1993, from the February 1993 federal budget diskette, archive.org item ECONPL_ZIP, 17 U.S.C. 105).
27. The sample SHALL load like the others (one GET of a build asset, `SAMPLES.stakes` in `src/ui/io/sample.ts`). Its copy on the first screen SHALL name the source and the year, and say what the data is about, in one line in the style of `mismatchSampleLine` (`stakesSampleLine` in `src/ui/copy.ts`), with no claim beyond what the file shows.
28. The sample's counts SHALL be measured, not written from memory: 990 cells (244 labels, 746 numbers) and 0 formulas, recorded in `fixtures/manifest.json` and in `evidence.md`. The README and the demo SHALL quote the measured counts only, and SHALL NOT call this sample verified or matched.
29. IF no file meets requirement 25 and its licence can be shown, THEN the task SHALL stop and report that, and no synthetic file SHALL be offered in its place as a "real" sample. (The search found no real file with formulas and a human story that this reader can verify; `evidence.md` records the candidates and why the values-only budget table was chosen.)

## Out of scope

- Sound, a looping animation, a skip-forever setting in the UI, or a settings screen.
- The boot for batches, DBF tables, or a file chosen from the batch list.
- Any change to `src/parser`, `src/formula`, `src/verify`, `src/xlsx`, `src/report`, `src/macro` or `mcp/`.
- Replaying the boot on request.
- Showing recalculated values or formula text on the text screen.

## Acceptance

1. Raising `KSBASE.WK1` (opt-out cleared) plays the boot: the disk, the text screen, the rise and the line "160 of 160 formulas matched", all within 3,900 ms (the test bound is 4,000), then the Sheet view shows 160 matched, 0 mismatched, 0 unverifiable.
2. Raising `m21tab.wk3` shows a window around V44 (its precedent C44 is 19 columns away and is not in the window), V44 shows the stored 0.012281069011234387, V44 rises rose and the other seven formulas green, and the line says "7 of 8 formulas matched · 1 mismatched".
3. Skip, and Escape, each end the boot in one frame, with the final Sheet state and focus on the heading; the boot does not replay.
4. With `prefers-reduced-motion: reduce` there is one static frame and no running animation.
5. With the opt-out set, no overlay is rendered and every existing spec passes with no change in expectations.
6. The stakes sample is offered on the first screen, loads, reads as 990 values with no formulas (the Sheet view and the boot line say so), and its `LICENSE.txt` and manifest entry pass the checks.
7. `bun run typecheck`, `bun run test` and `CI=1 bun run e2e` pass; the privacy, a11y, layout and responsive specs are unchanged.
