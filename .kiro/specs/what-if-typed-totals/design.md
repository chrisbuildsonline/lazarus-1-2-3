# Design: What-if for typed totals

## Where it lives

```
src/verify/hard-totals.ts        `figure` is now exported (one word); nothing else changes
src/verify/what-if.ts            whatIfFigures(sheet, finding), whatIf(figures, typed, edit)   (pure; parser and verify only)
src/verify/index.ts              re-exports them
src/ui/copy.ts                   whatIf* strings
src/ui/model/what-if-view.ts     parseEdit, whatIfView: strings and tone, no React, no DOM
src/ui/components/WhatIfPanel.tsx  the panel; local useState only
src/ui/components/SheetView.tsx  renders the panel under HardTotalsNote
```

No worker, report, XLSX, repair or app-state change. The panel reads `current.sheet` and `current.hardTotals`,
which the Sheet view already has.

## Model

```ts
type WhatIfFigure = { address: string; value: number; label?: string };
whatIfFigures(sheet, { range, axis }): WhatIfFigure[]
// finding.range is "F15:F17, F22:F25": split on commas, each part "A1" or "A1:B2", walked in order;
// a cell counts when `figure(cell)` (hard-totals) gives a finite number.
// label: the first label cell of the figure's row (column axis) or column (row axis), if any.

whatIf(figures, typed, edit: { address: string; value: number } | null): {
  sum: number; typed: number; difference: number; agrees: boolean; changed: boolean;
}
// sum adds the figures in order, with the edited one replaced. Unknown address, non-finite value or null
// means no edit. changed = an edit that differs from the stored figure. agrees = withinTolerance(typed, sum).
// difference = typed - sum. The inputs are never mutated.
```

Without an edit the sum is added in the same order as `findHardTotals` does, so it equals `finding.sum`.

## View model

`parseEdit(text)`: trimmed non-empty text with `Number(text)` finite gives the number, otherwise null.
`whatIfView(finding, figures, editText, figureAddress)` returns the strings of the result block: the typed line
("C64 stays 1,272,032,000"), the would-be line ("SUM(C5:C63) would give 1,272,032,001"), the difference,
the state (`Agrees today` / `Differs from the sum`, the words of the Typed totals note) and a tone.
Numbers go through `formatNumber`, which prints every digit.

## Panel

A `section` labelled "What if" with the simulation line, the selects, a text input (`inputMode="decimal"`),
a Reset button and the result in an `aria-live="polite"` region. State is `useState` in the component and the
panel is keyed by sheet, so a sheet or file change resets it. It reuses the existing `typed-totals` classes and
the `data-tone` attribute (red for "differs"), so no new CSS.

## Not done

No cell marker in the grid, no what-if on a total's own @SUM neighbour, no saving of the scenario.
