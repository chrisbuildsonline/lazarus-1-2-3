# Requirements: Floppy boot (F17)

Goal: when one file is opened, a short original animation plays before the Sheet view settles. A 3.5-inch disk slides into a beige drive, a text-mode screen shows a window of the file's real cells as stored, then each formula cell rises into the modern grid as it is re-derived, green when it matches and red when it does not, and the animation ends on the match count. It lasts under four seconds, can be skipped at once, and never changes a result. This spec also adds a second real public-domain sample with human stakes on the first screen, next to the NOAA mismatch.

Terms:

- *Boot*: the whole animation and its overlay. *Phases*: Insert (disk and drive), Screen (text-mode window), Rise (cells rise and take their colour), Count (the final line).
- *Window*: the block of rows and columns of the sheet shown on the text-mode screen.
- *Sweep*: the existing one-shot verification sweep of `seance-visuals` (`useSweep.ts`, `model/sweep.ts`).
- *Opt-out*: the localStorage setting that turns the boot off.
- *Reduced motion*: `prefers-reduced-motion: reduce`.
- *Stakes sample*: the new real public-domain file of requirement 25.

## EARS requirements

### When it plays

1. WHEN exactly one file has been raised from a summon, AND the opt-out is not set, THE app SHALL play the boot over the Sheet view for that file's first sheet, once. It SHALL NOT play again for the same raised file on a tab switch, filter change, drawer open, step change or re-render, and SHALL NOT play for a batch of two or more files, for a file picked later from the batch list, or for a DBF table or a sheet with no formulas.
2. WHEN a sample is summoned ("Summon the sample", "Open a real mismatch", or the stakes sample), THE boot SHALL play on the same terms as for a dropped file.
3. The opt-out SHALL be the key `lazarus:floppy-boot` in `localStorage` with the value `off`. The app SHALL only read it. It SHALL treat a missing key, any other value, or a storage that throws as "play". The key and value SHALL be documented in the README and in `tech.md`.
4. The boot SHALL write nothing to storage, set no cookie, make no network request and load no remote asset, font or script.

### Timing

5. The boot SHALL last less than 4,000 ms from the overlay mounting to the overlay unmounting, on a normal run. The schedule SHALL be fixed constants in one module with these maxima: Insert 800 ms, Screen 700 ms, Rise 2,000 ms, Count 300 ms, which total 3,800 ms. A unit test SHALL fail if the constants total 3,900 ms or more.
6. The Rise phase SHALL use the sweep's schedule and partial-totals functions with its own duration of at most 2,000 ms, and SHALL show at most one new step per 50 ms. The sweep's own default (at most 2.5 s) SHALL be unchanged for the case where no boot plays.
7. WHEN the boot ends, in any way, THE Sheet view SHALL show the final state of the sweep (totals equal to `SheetVerification.totals`, every formula cell with its real status) and the sweep SHALL NOT run again for that sheet.

### Phases

8. Insert: an original illustration of a 3.5-inch disk (metal shutter, label, write-protect notch) slides into a beige drive with a slot and a small activity light. It SHALL be drawn as inline SVG made for this app. The disk label SHALL show the file name, shortened to at most 18 characters with an ellipsis in the middle.
9. Screen: a text-mode screen in the style of 1980s and 1990s DOS (a fixed grid of characters, bundled system monospace fonts only, a one-row title bar and a one-row status line) SHALL show the window. The window SHALL hold at most 12 rows and 8 columns at 1440 px and at most 10 rows and 4 columns at 390 px, with column letters and row numbers.
10. The window SHALL show the cells exactly as stored: a label as its text, a number as the number the file holds, and a formula cell as the number or text the file remembers for it, never the recalculated value. A formula cell SHALL NOT be shown as its formula text. Numbers SHALL use the app's `formatValue` with the cached source, and a value that does not fit its column SHALL be cut with an ellipsis, never rounded.
11. The window SHALL be chosen around the first mismatched formula cell in verify order, so that cell and its direct precedents that lie in the sheet are inside it when they fit. IF no formula cell is mismatched, THEN it SHALL start at the first formula cell in verify order, with two rows and one column of context before it where they exist. The window SHALL stay inside the sheet's used range. The choice SHALL be a pure function of the sheet and the verification.
12. Rise: the formula cells that fall inside the window SHALL lift off the text screen one by one, in verify order, and settle into their place in the modern grid, taking green when their status is Matched and rose when it is Mismatched. A cell that is Unverifiable SHALL take the slate grey, never red or green. Formula cells outside the window light up in the grid in the same order, as in the sweep. The colours SHALL be the existing status tokens, with the shape glyph and text of the status pill kept, so colour is never the only signal.
13. Count: the overlay SHALL end on one line with the engine's counts, for example "160 of 160 formulas matched" or "7 matched, 1 mismatched". The line SHALL be built from `SheetVerification.totals`. It SHALL NOT contain "!" or the word "correct".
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

22. All art SHALL be original: no Lotus, IBM or Microsoft name, logo, colour scheme, screen layout, font or other trade dress, no copy of a manufacturer's disk label, and no raster image. The drive and screen colours (beige, charcoal, a small set of text-mode colours) SHALL be tokens added to `src/ui/tokens.css` and to the token block of `design/DESIGN.md`, with their contrast pairs added to the contrast test. There SHALL be no colour literal in a component or in CSS.
23. The overlay SHALL fit 1440x900 and 390x844 with no sideways scroll, and its Skip button SHALL be at least 44 px tall on a phone.

### Test opt-out

24. The Playwright suite SHALL set the opt-out for every spec by default through `playwright.config.ts` or a shared fixture, so no existing spec waits for the boot. Only `e2e/seance-floppy-boot.spec.ts` SHALL clear it. The sweep and its specs SHALL behave exactly as before.

### The stakes sample

25. The first screen SHALL offer a third sample, next to "Summon the sample" and "Open a real mismatch": one real Lotus 1-2-3 or Symphony-era worksheet (WKS, WK1 or WK3) from a public source whose licence allows redistribution (a US federal government work, CC0 or public domain dedication). It SHALL hold at least one formula, concern something that affects people (health, safety, the environment, public money or a community), and be small enough to load as one asset. It SHALL NOT hold personal data (the `check:pii` scan passes, with no allowlist entry added for personal data).
26. The sample's directory SHALL hold `LICENSE.txt` with the source URL, the author or agency, the licence and its grounds, the date retrieved, and whether it may be redistributed (the form of the existing `LICENSE.txt` files), and `fixtures/manifest.json` SHALL hold its entry (path, format, origin `real`, `sourceUrl`, `license`, `sha256`, counts, expected values) in the form of the other real files. `check:manifest` and `check:pii` SHALL pass.
27. The sample SHALL load like the others (one GET of a build asset). Its copy on the first screen SHALL name the source and the year, and say what the data is about, in one line in the style of `mismatchSampleLine`, with no claim beyond what the file shows.
28. The sample's verification counts SHALL be measured by running the app's own pipeline and recorded in `.kiro/specs/floppy-boot/evidence.md` and in the manifest. The README and the demo SHALL quote the measured counts only.
29. IF no file meets requirement 25 and its licence can be shown, THEN the task SHALL stop and report that, and no synthetic file SHALL be offered in its place as a "real" sample.

## Out of scope

- Sound, a looping animation, a skip-forever setting in the UI, or a settings screen.
- The boot for batches, DBF tables, or a file chosen from the batch list.
- Any change to `src/parser`, `src/formula`, `src/verify`, `src/xlsx`, `src/report`, `src/macro` or `mcp/`.
- Replaying the boot on request.
- Showing recalculated values or formula text on the text screen.

## Acceptance

1. Raising `KSBASE.WK1` (opt-out cleared) plays the boot: the disk, the text screen, the rise and the line "160 of 160 formulas matched", all within 4,000 ms, then the Sheet view shows 160 matched, 0 mismatched, 0 unverifiable.
2. Raising `m21tab.wk3` shows a window that contains V44 (its precedents L44 and C44 lie in other columns and are in the window only if they fit), V44 shows the stored 0.012281069011234387, V44 rises red and the others green, and the line says 7 matched, 1 mismatched.
3. Skip, and Escape, each end the boot in one frame, with the final Sheet state and focus on the heading; the boot does not replay.
4. With `prefers-reduced-motion: reduce` there is one static frame and no running animation.
5. With the opt-out set, no overlay is rendered and every existing spec passes with no change in expectations.
6. The stakes sample is offered on the first screen, loads, verifies with the measured counts, and its `LICENSE.txt` and manifest entry pass the checks.
7. `bun run typecheck`, `bun run test` and `CI=1 bun run e2e` pass; the privacy, a11y, layout and responsive specs are unchanged.
