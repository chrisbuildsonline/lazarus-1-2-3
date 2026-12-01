# Design: hard-typed totals

## Where it lives

```
src/verify/hard-totals.ts   findHardTotals(sheet): HardTotalFinding[]   (pure; imports parser, formula, verify only)
src/verify/index.ts         re-exports findHardTotals and the type
src/workers/verify-protocol.ts   raisedSheet adds RaisedSheet.hardTotals (only when non-empty)
src/report/{types,build,html}.ts ReportHardTotal, ReportInput.hardTotals, ProvenanceReport.hardTotals, the HTML section
src/ui/io/downloads.ts      reportFor passes the findings of every sheet, with the sheet name
src/ui/model/hard-totals-view.ts  pure view model for the Sheet note
src/ui/model/report-view.ts       ReportData.hardTotals and the model's `hardTotals`
src/ui/components/HardTotalsNote.tsx  the note in the Sheet view
src/ui/components/ReportView.tsx      the Report tab section
src/ui/copy.ts, src/ui/styles/app.css
```

Nothing in `classify.ts`, `recalc.ts`, `report.ts` (totals) or the XLSX writer changes. The feature is a second, independent reading of the sheet.

## What the real data looked like

The first version assumed a total sits directly below its figures, in the next column. The real budget `TEPBAH.WK1` is not like that: its totals sit above their figures (`F17 = SUM(F18:F22)`), some add several ranges (`F14 = SUM(F15:F17,F22:F25,F29:F32)`) or a lone cell and ranges (`F13 = SUM(ref, F45:F48, F51:F56)`), and the columns are F, H, J, L, N with an empty column between. The first version found no sum total in it at all. The design below follows the file, and a mutation test (requirement 20) keeps it honest.

## The finding

```ts
type HardTotalFinding = {
  address: string; col: number; row: number;
  value: number;                 // the stored number
  axis: "column" | "row";
  range: string;                 // "F5:F12", or "F15:F17, F22:F25"
  expected: string;              // "SUM(F5:F12)", "SUM(F15:F17,F22:F25)"
  neighbour: string;             // the sum total it touches, "E13"
  peers: number;                 // sum totals on the totals line
  sum: number;                   // the covered cells added up from stored values
  agrees: boolean;               // withinTolerance(value, sum)
  message: string;
};
```

## Algorithm

One generic pass over an axis. For the column axis a "line" is a column and a "position" is a row; for the row axis they swap. `cellAt(line, pos)` maps back to a cell.

1. **Index.** `cellsInRowMajorOrder(sheet)` gives the cells in a fixed order, so results do not depend on insertion order.
2. **Peers.** Each formula cell is decoded once with `decodeRpn(rpn, origin, dialectOf(sheet))`. It is a sum total on an axis when the AST is `call SUM` and every argument is a `ref` or a `range` with no `sheet`, lying in the cell's own line. The covered positions are the union of the arguments. They must number at least two, lie all on one side of the cell, and start directly next to it (`pos + 1` or `pos - 1`). Peers are grouped by position (the totals line), keyed by line.
3. **Reach.** For each typed number on a totals line with at least two peers, look outward in each direction, one line at a time. A typed number may be passed (at most two in all), and an empty cell (at most one); any other cell ends the walk, and so does reaching a peer, which is the candidate. Candidates sort by steps, then up/left before down/right.
4. **Same figures.** For the nearest candidate that passes, read the typed number's own line at the peer's covered positions. A label, or a formula or number that is not finite, rejects the candidate; empty cells are skipped; fewer than two numbers rejects it. `sum` adds the numbers in position order.
5. **Zero.** A typed 0 with sum 0 is dropped. `agrees = withinTolerance(value, sum)`.
6. **Merge.** Column axis first, then row axis for cells not already found; sort row-major.

Cost: one decode per formula cell, one pass over typed numbers on totals lines, a span of at most the peer's covered cells per finding.

## Why these rules

The rules are the false-alarm limits of requirements 4 to 9. The rejected alternatives: flagging every typed number next to a `@SUM` (budget sheets are full of them: year headers, rates, inputs beside totals); requiring the typed number to differ from the sum (a typed total that agrees today is the risk that goes stale, and hiding it would make the report depend on luck). Strictness costs misses, which the report says. Allowing one empty cell and empty cells inside the figures came from the real file, where both are normal.

## Messages

Built in `hard-totals.ts` from the numbers with `String(n)`, the same digits the report shows. The agreeing form: `F13 is a typed number, 1234. The cells beside it are @SUM totals of the figures in the same rows. F5:F12 adds up to 1234 today, but a typed number will not follow a change.` The differing form: `... adds up to 1230 today, so the typed number is 4 away from it.` The difference is computed by the engine; the wording says "away" and does not call it an error.

## Wire and report

`raisedSheet(name, sheet, verification)` calls `findHardTotals(sheet)` and spreads `{ hardTotals }` only when non-empty. `reportFor` in downloads.ts builds `hardTotals: [{ sheet, ...finding }]` across the sheets, added to `buildReport` only when non-empty. `buildReport` clones it. The JSON key `hardTotals` and the HTML section `#hard-totals` appear only then; the `MACROS_CSS` block (shared item styles) is added when the section is present.

## UI

`HardTotalsNote` sits after the totals and the finding banner in `SheetView`, only when the shown sheet has findings. It is an `aside role="note"` labelled "Typed totals" with a list, and a line "The counts above are unchanged." It uses existing tokens only. `hard-totals-view.ts` turns findings into `{ title, intro, items, more, limits }` strings. The Report tab renders the same view model, all findings, with the limits.

## Evidence

The mutation test and the pinned counts for the real fixtures are in `tests/differential/verify/hard-totals.test.ts`; the measured numbers are recorded in tasks.md.
