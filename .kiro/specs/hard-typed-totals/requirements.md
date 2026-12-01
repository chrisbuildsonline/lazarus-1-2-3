# Requirements: hard-typed totals

A hard-typed total is a plain number typed into a cell where the cells beside it hold `@SUM` formulas. In an old budget sheet it is an audit risk: the number looked like a total when it was typed, but it does not move when the numbers in its rows or column change, so it can be stale and nothing in the file says so. The matched, mismatched and unverifiable counts cannot see it, because a typed number is not a formula and has nothing to verify.

This feature finds those cells and reports them as a finding about the file. It reads the sheet as it was found, changes no stored value and no count, and says plainly what it cannot know.

## Definitions

- **Sum total**: a formula cell whose whole formula is one `@SUM` and whose arguments are only cells and ranges of its own sheet that lie in the formula's own column (a column total) or in its own row (a row total). Together the arguments cover at least two cells, all on one side of the formula, and the nearest covered cell is directly next to it. `@SUM(F5..F12)` in F13 is a column total (figures above); `@SUM(F18..F22)` in F17 is a column total (figures below); `@SUM(F15..F17,F22..F25)` in F14 is one too; `@SUM(B2..E2)` in F2 is a row total. Anything else (`@SUM(A1..A3)+5`, a range with a gap between it and the formula, an argument that is a formula or a number, a range on another sheet) is not a sum total.
- **Covered positions**: the rows (column total) or columns (row total) its arguments cover.
- **Totals line**: the row of a column total (the cells in that row), or the column of a row total.
- **Typed number**: a NUMBER or INTEGER cell with a finite value. Labels, formulas and empty cells are not.
- **Finding**: a typed number in a totals line that passes every rule in requirements 4 to 9.

## Requirements

1. `findHardTotals(sheet)` in `src/verify/hard-totals.ts` takes a parsed `Sheet` and returns the findings in row-major order, at most one per cell. It only reads the sheet. It is exported from `src/verify/index.ts`.
2. Each finding carries: the cell address, column and row; the typed value as stored; the axis (`column`: a total for figures in its own column, `row`: for figures in its own row); the cells it should add up (`F5:F12`, or `F15:F17, F22:F25` for several runs); the Excel text of the sum it stands in for (`SUM(F5:F12)`, `SUM(F15:F17,F22:F25)`); the address of the sum total it touches; the number of sum totals on its totals line; what those cells add up to now (`sum`, added from the stored values, never from a recalculation of this cell); whether the typed value is within the one tolerance of that sum (`agrees`); and a plain-language message.
3. A WK3 sheet is read the same way, using the Release 3 decoder, one sheet at a time. A sheet with no sum total, and a DBF table, give no findings.

### How false alarms are limited

A typed number is flagged only when every one of these holds. Each rule removes a class of ordinary typed numbers.

4. **Two peers.** The totals line holds at least two sum totals of the same axis. One lone `@SUM` beside a typed number is not enough: a sheet that has a single total is not showing a pattern.
5. **Touching.** Walking outward from the typed number along its totals line, the first thing that is not a typed number or an empty cell is a sum total of that line. The walk may pass at most two other typed numbers and at most one empty cell (the gap column of a layout that puts a total in every second column). A typed number far from every `@SUM`, or with a label or another formula between it and the nearest total, is not flagged.
6. **Same figures.** In the typed number's own column (column axis) or row (row axis), the cells at the touching total's covered positions hold no label and no stored ERR or NA or other non-number, and at least two of them hold a number (a NUMBER, an INTEGER, or a formula with a finite stored number). Empty cells are allowed, because `@SUM` counts them as nothing. A label in the figures means the line is not a plain column of figures. Year headers and percentage rows have no figures in those positions, so they do not trigger it.
7. **Adjacent totals only.** A sum total counts only when its figures begin directly next to it (see the definition). A total separated from its figures by a blank row is not recognised (a known miss, see requirement 13).
8. **Something to go stale.** A typed 0 over figures that add up to 0 is not flagged: nothing in it can go stale.
9. **One reading.** A cell that fits on both axes is reported once, on the column axis.

### What a finding means, and does not

10. The message says what was seen, not what is wrong. When the typed value is within tolerance of the sum it says it agrees today but will not follow a change. When it differs it names both numbers. It never says the cell is an error, and never says "correct".
11. Findings do not change any stored value, any `CellResult`, any total, matched, mismatched or unverifiable count, the percentage verified, the XLSX, or a repair proposal. The totals and `verifyWorkbook` output of every fixture are identical with and without the feature. A test checks it on every real fixture.
12. No model is involved. The sum is added by the engine from stored values (ai-boundaries.md).
13. Limits, stated in the report and the app: only a plain `@SUM` of cells in one column or row of the same sheet, next to its figures; a total built as `+A1+A2`, a nested or `@SUM(...)+x` total, `@SUBTOTAL`-style patterns, and a totals line broken by a label are not looked for; a typed number that is a deliberate input is flagged if it fits the pattern, which is why the wording is a finding to look at, and a person decides.

### Where it shows

14. The raise worker computes the findings per sheet and returns them on the sheet only when there is at least one (`RaisedSheet.hardTotals`), so a file without findings is byte-identical on the wire to before.
15. The Sheet view shows a note labelled "Typed totals" under the totals when the shown sheet has findings. It lists up to five (cell, typed value, what the range adds up to now, whether they agree) and says how many more. It states that the counts above are unchanged. It never changes the proof bar, the percentage or the filters. It is a list, so it reads the same on a phone.
16. The Report tab has a "Typed totals" section, only when there are findings, listing every finding with its sheet, the same limits sentence and the line that the counts and stored values are unchanged.
17. The provenance report, in JSON (`hardTotals`, an array, only when there are findings) and in HTML (a "Typed totals" section after Repairs, only then), carries every finding. A report without findings is byte-identical to the report before this feature.
18. All user-facing words are in `src/ui/copy.ts`; report words are kept in step with `src/report/html.ts`. The note passes the repo's copy rules (no "correct", no exclamation mark) and the accessibility checks.
19. Everything is deterministic: the same sheet gives the same findings in the same order, whatever order the cells were inserted in.

### Evidence on real files

20. On the real fixtures the detector finds what is there, and says so when that is nothing. A test takes the real budget `TEPBAH.WK1`, types over one of its `@SUM` totals with the number that cell remembers (what a person who hard-typed a total would have done), and requires that cell to be found, and that nothing is found in the file as it is. This proves the detector can see the real encodings and that the real files raise no alarm.

### Tests (test first)

21. Unit: each rule above, with a passing and a failing case; the axes; totals above and below; multi-range totals; WK3; no mutation of the sheet.
22. Property: never throws on arbitrary sheets; findings are unique cells, are all typed numbers, and the result does not depend on cell insertion order.
23. Differential: on every real and synthetic fixture the totals and every `CellResult` are the same with and without findings, and the finding counts on the real fixtures are pinned (requirement 20 included).
24. Report: JSON and HTML sections, escaping, and byte-identical output without findings.
25. UI: the view model, the note, the Report tab section, copy and CSS token rules.
26. e2e: a file with a typed total shows the note, the report section and unchanged counts, at 1440 and 390, with axe clean.
