---
inclusion: always
---

# Product: Lazarus 1-2-3

Kiroween 2026 entry, Resurrection category. Submissions close 2026-12-04.

Lazarus 1-2-3 raises dead Lotus 1-2-3 worksheets (WKS, WK1, WK3) and dBase tables (DBF). It parses the binary records in the browser, rebuilds every formula as a modern Excel formula, and writes a clean XLSX. It then recalculates the sheet with a small deterministic engine and compares each formula result with the value cached in the original file.

## Users

The person who has to trust an old Lotus 1-2-3 file before relying on it: an auditor, an archivist or an executor first (the Summon view's eyebrow reads "For auditors, archivists and executors"), and also paralegals, lab staff and researchers re-using 1990s data. They are not spreadsheet engineers. Write UI text for them.

## The first screen leads with the finding

The Summon view opens with the finding, not with a feature list (`src/ui/copy.ts`, `src/ui/components/SummonView.tsx`):

- The h1 is "This 1991 file remembers a number its own inputs can't produce." Under the eyebrow and above a one-sentence subtitle that names who pays when a file is silently wrong and says what the tool does: "When a 1990s spreadsheet is silently wrong, an estate, an audit or a grant review pays for it. Lazarus 1-2-3 checks every formula against the number the file remembers."
- The one primary pill is "Open the 1991 file". It opens `fixtures/noaa-ala-wai-m21/m21tab.wk3` on V44, the one real formula that disagrees (V44 = L44/C44, and the file holds no C44). The drawer says why. This is the only primary action on the view.
- Two ghost cards sit under it: "Summon the sample" (`KSBASE.WK1`, 160 of 160 matched) and "Open a 1990s jobs budget" (`TEPBAH.WK1`, U.S. Department of Labor budget authority FY 1984 to 1999, 246 formulas, all exact). The drop zone, the two pickers, the privacy line and the limits line follow.
- The floppy boot ends on the same finding when a mismatch exists (see design.md).
- The first screen ends with the limits line and a trademark line ("Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated."). After the 1991 finding, the Sheet view offers "Next: a 1990s federal budget →", which opens `TEPBAH.WK1` on F13, its first @SUM total, with the drawer open, so the person goes from the one disagreement to a file where 246 formulas all match.
- The grid shows a number longer than its column the way 1-2-3's General format did (fewer digits, never cut mid-number). That is for the screen only: the cell's accessible name, the hover and focus tooltip and the drawer carry every stored digit, and the checks, the XLSX and the report use the stored double and round nothing. This is not a claim that the file was rounded.
- The drawer is a place to decide: on a desktop Escape closes it from anywhere (not while a modal is open); on a phone a proposed repair puts Approve repair in the sheet's bottom bar. After an approved repair it lists the restored input with its value, leads its diagnostics with the repair and the screen-reader status says Repaired.
- The HTML report carries the same story: an approved repair is marked on its row ("Repaired by you"), an empty input reads "empty in the file", and byte sizes are grouped ("50,381 bytes").
- The finding is carried from the boot into the sheet: a banner over the grid (`FindingBanner.tsx`, a note labelled "Finding") names the cell the file cannot prove and why. After an approved repair it turns green and says "Repaired by you". On a phone it also shows the lost input (C44) as a cell, because the grid there is a list. It waits for the verification sweep to finish counting before it shows.
- After an approved repair, the "after repair" figure counts up from the as-found percentage (87.5%) to 100.0% (`src/ui/model/ticker.ts`, `useTicker.ts`); under reduced motion it is shown at once.
- Steps: with a file raised the app has three step tabs, Sheet, Macros and Report. The Report step shows the provenance report as it stands (see `.kiro/specs/report-tab`); the downloads stay.
- Navigation: with a file raised the wordmark is a link home and, off a phone, an "Open another file" button sits in the top bar. Raising a file pushes one history entry, so the browser's Back returns to the Summon view.
- Not built: approval and repair decisions last only until the page is closed. Not covered by a test: Escape closing the drawer from outside the grid and the "Repaired" screen-reader status (see `.kiro/specs/seance-ui/tasks.md`, 43).

The mismatch is shown as a finding about the file, never as a reading error. The sample that matches everywhere stays one click away, so the tool is not read as "everything is wrong".

## The proof-first promise

Every formula cell ends in exactly one state:

- **matched**: our recalculated value equals the cached value (within the documented tolerance).
- **mismatched**: both values exist and differ. Show both, the formula, and the inputs.
- **unverifiable**: we cannot prove it (unknown opcode, unsupported @function, volatile function such as @NOW or @RAND, missing cache, external reference).

Rules that follow from this:

- Never present a conversion as "correct" without per-cell evidence. Report counts for all three states.
- Never silently drop, guess or coerce a cell. Unknown things become `unverifiable` with a reason.
- The cached value from the original file is the oracle. We do not edit it to make cells match.
- The provenance report lists what was proven, what was not, and why. It ships with the XLSX.

## In scope

- WKS/WK1 and WK3 parsing and DBF tables. DBF values are shown and written as read (a table has no formulas). A worksheet saved as values only (no formulas, such as `omb-deficits-1993/HIST01Z1.WK1`, 990 cells) reads the same way: "No formulas" and the number of values as stored, with no verification claim.
- Approve a repair: for a mismatched formula with exactly one empty input, the engine works out that input by exact arithmetic and a person approves or rejects it. The cell then shows as "Repaired", never "Matched". The as-found counts and the headline percentage do not change; the headline tile adds "100.0% after repair" next to the as-found figure (87.5% for the NOAA file), and the proof bar gets a hatched repaired segment. The repair never touches a remembered value.
- WK3 formulas are decoded with the Release 3 token table and verified like WK1 ones. A formula that reads another sheet of the same workbook is recalculated in one dependency order across the sheets (`recalcWorkbook`), printed `Name!A1` in Excel text and compared with the stored result. A formula that reads a sheet the workbook lacks, one that reads another file, one that uses a named reference and one that uses an unknown token keeps its stored result and is unverifiable.
- Formula rebuild (RPN to Excel syntax) and a deterministic recalculation engine.
- XLSX output, provenance report (in-app in the Report tab, and downloadable).
- Macros: brace keys are translated into a plain-English step list and slash commands are listed key by key, for a human to approve. Macros are never executed.
- Local-only operation: files never leave the machine.
- lotus-oracle MCP server for developer tooling.

## Out of scope

- Editing spreadsheets, or running macros.
- Charts, graphs, print settings, and WK3 3D sheets until the WK1 path is proven.
- Accounts, servers, uploads, telemetry, paid APIs.
- Claiming equivalence for volatile or unknown functions.

## Fixtures

Use only files we may redistribute. Each fixture directory carries a LICENSE note (see structure.md).
