---
inclusion: fileMatch
fileMatchPattern: "{src/ui/**,index.html,e2e/**,**/*.css}"
---

# Design: the seance

The look is a calm, soft, spacious dark dashboard, lit by candles. It is never a generic admin kit and never a cartoon Halloween theme. The exact tokens, contrast ratios and layouts are in `design/DESIGN.md`; the F15 spec is `.kiro/specs/seance-visuals/`.

## Canvas and surfaces

- Dark by default, with no toggle and no switch on `prefers-color-scheme`. Canvas: violet-black `#0d0b14`. Surfaces: `#17141f`. Sunken inset areas (code blocks, inner rows): `#211d2c`.
- Content sits on floating surfaces (cards, panels, the sheet grid).
- Corner radius 16 to 20px on surfaces. Smaller inner elements may use 10 to 12px.
- Soft shadows with a wide blur and a slight vertical offset, in near-black with enough alpha to read on the dark canvas. No hard borders; use a hairline only where needed.
- Generous padding and whitespace. Avoid dense table chrome.
- The downloadable HTML report is the exception: it keeps a light paper palette, because it gets printed and browsers drop dark backgrounds when printing. It uses the same token names, with the paper block of DESIGN.md section 2.

## Colour

- Text: bone `#efeaf6`. Muted text: `#a59fb7`.
- Primary action: candle wax `#f4e9d4` with dark ink `#15111c` and a warm candle glow as its shadow.
- One accent, spectral violet: ring `#9d8cff`, ink `#b9adff`, soft fill `#2a2448`. It marks focus, selection, the rings of the summoning circle and the candle glow only.
- Status: Matched is ectoplasm green (mark `#4fe39a`, pill `#86f0b4` on `#11291f`). Mismatched is rose (mark `#ff6b86`, pill `#ffa3b5` on `#3a1622`). Unverifiable is slate (mark `#8f89a3`, pill `#bdb7cc` on `#25222f`).
- Every text pair meets WCAG AA 4.5. Every graphic and focus ring meets 3.0. The computed ratios are listed in DESIGN.md and checked by a unit test. Do not change a token without recomputing.
- Define colours as CSS variables in one tokens file. No ad hoc hex values in components.

## Type

- One clean sans (system or a bundled font; no remote fonts).
- Large titles and large numbers are the focal point: the matched count, the percentage verified, the cell value in detail view. Labels stay small and muted.
- Use tabular figures for numbers.

## Primary action

- One candle-wax pill button per view (e.g. "Raise this file", "Download XLSX"). Everything else is a quiet text or ghost button.

## Status pills

Short, tinted, pill-shaped, with text and a shape glyph as well as colour (never colour alone):

- matched: ectoplasm green tint, "Matched"
- mismatched: rose tint, "Mismatched"
- unverifiable: slate tint, "Unverifiable"

Use the same pills in the grid, the report, and the approval queue.

## Seance touches (restrained)

- Candle glow: a faint warm radial glow behind the drop zone, the candles of the summoning circle, and the primary pill.
- Summoning circle: the drop zone shows two thin violet rings, a ring of Lotus 1-2-3 function names as runes (`@SUM`, `@IF`, `@VLOOKUP`, ...), five candle points and the file glyph in the centre. It is decoration (`aria-hidden`), and the drop zone stays one button with the same accessible name. Hover and drag-over brighten the candles and turn the rune ring by a few degrees, once. Runes and rings use solid token colours so their contrast stays measurable.
- Ghost cells: unverifiable or not-yet-raised cells render as ghosts (muted ink, dotted underline, marker bar) and solidify when verified. Ghost effects never put opacity on a real value.
- Verification sweep: when a raised file first appears, formula cells light up one by one in verify order (green matched, rose mismatched, grey unverifiable) while the totals count up from zero to the engine's numbers. It is presentation only: cell labels carry the real status from the first frame, it ends with totals equal to the engine totals, it lasts at most about 2.5 seconds, and it never repeats for the same sheet. The grid opens scrolled just far enough to show the formula columns, but stays at the left edge when the first formula column is in view from there, so label columns (the program names of the budget) are not scrolled away (`initialScrollLeft` in `src/ui/model/sweep.ts`).
- Small, quiet copy touches ("Raise", "Resurrected") are fine. No skulls, bats, drip fonts, or orange-and-black themes.

## The first screen and the boot lead with the finding

- The Summon view opens on the finding: an eyebrow ("For auditors, archivists and executors"), the h1 "This 1991 file remembers a number its own inputs can't produce.", one subtitle that names who pays for a silently wrong file ("When a 1990s spreadsheet is silently wrong, an estate, an audit or a grant review pays for it. Lazarus 1-2-3 checks every formula against the number the file remembers."), and then the one candle-wax pill, "Open the 1991 file". It opens `m21tab.wk3` on V44. "Summon the sample" and "Open a 1990s jobs budget" are ghost cards under it, never a second primary. On a phone the pill is sticky below the privacy line. The first screen ends with the limits line and a trademark line ("Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated."), which stay clear of the sticky pill. After the 1991 finding, the Sheet view's link row offers "Next: a 1990s federal budget →", which raises `TEPBAH.WK1`.
- The floppy boot ends on the finding when a formula is mismatched: the mismatched cells rise last (rose, with a left mark), the count line reads "7 of 8 formulas matched, 1 mismatched", and a second line in the rose tint says "V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it." With no mismatch the boot ends on the count line alone. The text screen shows numbers fitted to 7 characters (the screen only; every check uses the stored double). It ends two empty rows after the file's last row and is not padded to 12 (desktop) or 9 (phone) rows. C44, the dead input, is a dashed ghost reading "gone" that flickers three times, and a dashed gap marker stands between columns that are not neighbours in the sheet.
- The grid shows a number longer than its column as 1-2-3's General format did (`fitNumber` in `src/ui/model/fit-number.ts`, `COLUMN_CHARS = 8` in `grid-model.ts`): fewer digits, never cut mid-number and never an ellipsis. Only the screen is shortened; the sheet, the checks, the XLSX and the report keep the stored double. The cell's accessible name holds the shown text and every stored digit ("O3, 0.251538, stored 0.25153768659966846, Matched"), hover and keyboard focus show the full value in a tooltip (Escape dismisses it without moving focus), and the drawer shows it in full. A label that is too long is still cut by an ellipsis and peeks the same way.
- On opening a sheet or changing the filter, the grid scrolls to the open cell, or to the first formula row, when it is below the fold ("All" on the 1991 file opens on row 44, not on 43 empty rows). A cell the view opens on sits in the top half of the grid with four rows above it, so the budget sample (`TEPBAH.WK1`, opened on F13, its first @SUM total, with the drawer open) shows its totals and their column heads.
- The boot's schedule is insert 600, screen 400, rise 1,500 and count 1,400 ms (`BOOT` in `src/ui/model/boot.ts`, 3,900 ms in all). The count phase holds the finding on screen.
- The finding is carried into the sheet: `FindingBanner.tsx` is a note (`role="note"`, labelled "Finding") over the grid with a short shine when it arrives, and it shows once the verification sweep has finished counting. After an approved repair it turns green and reads "Repaired by you". On a phone it also shows the lost input (C44) as a cell, because the grid there is a list.
- After an approved repair the after-repair figure counts up from 87.5% to 100.0% (`tickAt`, 900 ms); under reduced motion it is shown at once.
- With a file raised the wordmark is a link home and, off a phone, a ghost "Open another file" button sits in the top bar; Back returns home.
- On a phone the toasts drop from the top, and "Next: a 1990s federal budget →" sits on its own line (no separator dangles).
- The Summon view's main button has a border beam (three passes after load, then at rest), and the first screen's eyebrow, title, subtitle, pill and sample cards blur-fade in one after another. Neither runs under reduced motion (`app.css`: `.summon__beam` and the `blur-fade` rules are switched off in the reduced-motion block).
- Dead-cell: the dead input's column is pinned beside the row numbers while the grid scrolls sideways, and the ghost has the name "C44, empty. Input of V44 that the file no longer holds." On Approve the cell turns solid green with the restored value.
- Drawer: on desktop Escape closes the drawer wherever the focus is, unless a modal is open (the floppy boot's Escape is the boot's). On a phone a proposed repair puts "Approve repair" in the sheet's bottom bar beside "Back to list". After an approved repair the drawer lists the restored input with its value (the input row is marked restored), the diagnostics lead with "Repaired by your approval." and then the as-found code, and the screen-reader status reads "Cell V44 details open, Repaired".
- Under reduced motion the overlay is one still frame: it has no fade-out (a zeroed fade would leave it invisible), no running animation, and "Continue" in place of "Skip".
- After an approved repair the totals tile shows the as-found figure with "100.0% after repair" beside it, the proof bar gets a hatched green segment so a repaired cell never reads as plain Matched, and the drawer swaps the red "Why" for a green as-found note.
- A left-aligned label in the grid runs on over the empty cells to its right, as 1-2-3 showed it (at most 8 columns).
- Still missing in this section: no e2e presses Escape with the focus outside the grid and the drawer (the Escape tests start in the grid); no test reads the "Repaired" screen-reader status; no unit test pins the drawer's restored input row or the diagnostics order of a repaired cell beyond `drawer-model.test.ts` line 153 (the first diagnostic); the phone bottom bar is covered for Approve only, not for Reject; the peek and General format have no phone case (the phone shows the status list, not the grid).

## Motion and accessibility

- Short, gentle transitions (150 to 250ms). The sweep is the one longer motion (at most 2.5 s, one time). No animation loops, no flicker, no pulsing.
- Respect `prefers-reduced-motion`: no sweep (the final state at once), no turning runes, no moving glyph, no running animation on the Sheet view. Candle brightness may change at once.
- Keyboard reachable everywhere, visible focus ring in the accent colour (2px gap in the surface colour, then 2px of accent), labelled controls.
- The approval queue must be fully operable by keyboard.
- Axe stays at zero serious or critical findings in the dark theme at 1440 and 390, with no rule disabled.
