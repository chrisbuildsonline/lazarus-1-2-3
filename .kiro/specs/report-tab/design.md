# Design: the Report tab

Requirement numbers refer to `requirements.md`.

## Where the report comes from (req 7, 8)

`src/ui/io/downloads.ts` is the one UI file that may `import()` `src/report`. It gets one new export and one refactor:

```ts
/** The report of a raised file as it stands, or the reason there is none. */
export async function buildReportData(raised, version, queue?, repairs = emptyLog): Promise<{ ok: true; report: ReportData } | { ok: false; reason: string }>
```

`buildDownload` calls a private `reportFor(raised, version, queue, repairs)` for both report kinds, and `buildReportData` calls the same function, so the inputs (`scalars`, `fields`, `oneSheet`, `repairExport`, `toReportItems`) are written once. `ReportData` is declared in `src/ui/model/report-view.ts` as the structural subset of `ProvenanceReport` the view reads. `downloads.ts` returns the real report typed as `ReportData`, so the compiler checks that the report still has what the view needs. `src/ui` never names a type from `src/report` (`import type` counts as a static import for the purity test).

The hook `src/ui/hooks/useReport.ts` calls `import("../io/downloads.ts")` and then `buildReportData` in an effect keyed on `[file, queue, repairs, enabled]`. It ignores an answer that arrives after its inputs changed. It returns `{ state: "loading" | "ready" | "none", report?, reason? }`. It only runs while the Report step is shown (`enabled`), so the Sheet and Macros steps pay nothing. The file passed is the raised file as found (as the downloads do), never `withRepairs`'s copy.

## Pure view model (req 12 to 20)

`src/ui/model/report-view.ts` has no React and no DOM. `reportView(report: ReportData): ReportView` returns strings and flags only:

- `facts`: label and value pairs (File, Format, Size, SHA-256, Tool, Tolerance). Size is `${formatNumber(n)} bytes`.
- `headline`: `{ pct: string | null, after: string | null, counts, line, kept }`. The percentage uses `percentVerified` and `formatTenths` of `model/totals.ts`; the after-repair figure uses the same function on `{ ...totals, matched: matched + repaired }`.
- `sheets`: one line per report sheet (name, format, counts, wording, fields).
- `repairs`: null, or `{ notice, items, afterLine, log }` from `report.repairs`, in the order stored.
- `features`, `opcodes`: `{ label, detail }` lists; an empty list stays empty and the view prints "None".
- `macros`: null, or the items with the decision label (`Waiting`, `Approved by you`, `Rejected`).
- `rows`: `{ address, lotus, excel, stored, recalculated, status, reason, repaired }`. A row is `repaired` when `report.repairs.items` has an approved item whose cell matches the row address (`Sheet!Cell` when the report has more than one sheet, as `html.ts` does).

Value text is one function `valueText(v: Value | null)`: `num` is `String(v.v)`, `str` is `"text"`, `err` is `ERR`, `na` is `NA`, null is `none`. This is the text of `html.ts`, so the view and the page agree, and nothing is rounded.

## Components (req 1 to 6, 9, 10, 13 to 26)

- `StepTabs.tsx`: `Step = "sheet" | "macros" | "report"`, `STEPS` gets `report`, the label is `COPY.tabReport`. Arrow handling is unchanged.
- `ReportView.tsx`: `<main id={STEP_PANEL} className="report">` with the h1 (`COPY.reportViewTitle`), the step tabs on a phone, a lede with the file name, the downloads (`actions` ReactNode from App), and then sections, each a `.surface` with an h2: File, Totals, Sheets (when present), Repairs (when present), Macros (when present), Unsupported features and unknown opcodes, Every formula. The table sits in `<div class="report-table" role="region" aria-label tabindex="0">`. The status pill is the existing `StatusPill`; a repaired row adds `<StatusPill status="matched" repaired>` beside the as-found pill.
- `App.tsx`: `const report = file && selected && queue && state.step === "report"`. It renders `ReportStep` with `useReport`. The page title is `COPY.reportPageTitle(file.name)`; the top bar's view name is `COPY.viewReport`; `primary` is undefined on this step (req 26). The three download buttons are made by the existing `downloadButton` helper and passed in.
- `app-state.ts`: `step: "sheet" | "macros" | "report"`. Nothing else changes: `setStep` and `selectFile` already work for any step.

## Styles (req 21 to 24, 33, 34)

New block at the end of `app.css`, tokens only:

```css
.report { display: flex; flex-direction: column; gap: var(--space-6); padding-top: var(--space-4); min-width: 0; }
.report-table { overflow-x: auto; ... }                 /* the surface scrolls, not the page */
.report-table table { border-collapse: separate; border-spacing: 0; }
.report-table th, .report-table td { white-space: nowrap; ... }
.report-table th:first-child, .report-table td:first-child { position: sticky; left: 0; background: var(--surface); }
```

The header row is sticky at the top of the scroll box only when the box has a bounded height (`max-height: 72vh`, `overflow: auto`), so the page does not grow with 5,000 rows. `z-index` of the corner cell is above the body cells. No animation, no transition.

## The downloaded page (req 28 to 30)

`src/report/html.ts` CSS gains, outside the phone media query, `#cells td { white-space: nowrap; }` and, inside `@media (max-width: 640px)`, `#cells td { white-space: normal; }` after the existing `#cells td` block. The `.scroll` box already scrolls sideways. The base `td.num` rule stays. Nothing else in the page changes, so a report's bytes change only by the two rules.

## The scroll cue (added after the 1440 screenshot review)

The table scrolls sideways inside its surface at 1440 too, with the Reason column cut at the right edge. Chosen: a right-edge fade, shown only while there is more to scroll. The other option (letting Reason wrap at 1440) was rejected because requirement 21 says no cell wraps, and the e2e `noCellWraps` check relies on it.

- `ReportView.tsx` wraps the region in `<div class="report-table-wrap" data-more="false">`. A small component `ScrollTable` measures the region (`scrollWidth > clientWidth` and `scrollLeft + clientWidth < scrollWidth - 1`) on mount, on `scroll` and through a `ResizeObserver`, and sets `data-more` to `true` or `false`. It starts `false`, so the server-rendered markup has no fade.
- `app.css`: `.report-table-wrap` is `position: relative`. Its `::after` is 48px wide, `position: absolute` on the right edge, `pointer-events: none`, a `linear-gradient` from `transparent` to `var(--surface)`, `opacity: 0`; `[data-more="true"]::after` sets `opacity: 1`. No transition, tokens only. The fade is decoration; the region keeps its label and `tabindex`, so keyboard users scroll it with the arrow keys.
- Tests: `report-css.test.ts` (the rules), `report-view.test.tsx` (the wrapper and `data-more="false"` in static markup), `seance-report.spec.ts` (at 1440 on KSBASE: `data-more` is `true` and the fade's computed opacity is 1, at the right end both go to `false` and 0, back at the left it is `true`).

## The Sheets line

The line of each sheet reads `Sheet A: 8 formulas, 7 matched, 1 mismatched, 0 unverifiable` (`COPY.reportSheetLine(name, ...)`). The format is in the File section and in the sheet's wording line, so it is no longer repeated, and the bare sheet name no longer runs into it. Test: `report-view.test.ts` and `report-view.test.tsx`.

## Rows are not virtualised

The table renders every row. The corpus' largest report is a few hundred rows; a 5,000-formula file gives about 35,000 cells. That is accepted for this version. The rows carry no `content-visibility`: it changes column widths as rows scroll into view, which would make the sticky Cell column and the sideways scroll jump. If a big file proves slow, virtualising is a later feature (see "Not done").

## Not done

- Inputs of a row (the list under Reason in the downloaded page) are not shown in the tab; the Sheet drawer and the download have them.
- No virtualised table, no search or filter in the table.
- `product.md` and `structure.md` said "no Report tab" when this was written; they were corrected on 2026-12-01 (the README is outside `.kiro`).

## Tests

| Layer | File | Covers |
| --- | --- | --- |
| unit | `tests/unit/ui/components/step-tabs.test.tsx` | three tabs, order, roving tabindex, no count on Report (req 1, 2) |
| unit | `tests/unit/ui/model/app-state.test.ts` | `setStep` to report, `selectFile` back to sheet (req 5) |
| unit | `tests/unit/ui/copy.test.ts` | new strings, no exclamation mark (req 35) |
| unit | `tests/unit/ui/report-data.test.ts` | `buildReportData` equals the JSON download's report; repairs and macros in it; no-hash reason (req 7, 10, 11) |
| unit | `tests/unit/ui/model/report-view.test.ts` | facts, percentages, after-repair, rows, repaired marker, value text equals `html.ts` (req 12 to 20) |
| unit | `tests/unit/ui/components/report-view.test.tsx` | markup: h1, sections, table headers, region, no wrap classes, `None`, loading, no-hash (req 4, 9, 10, 17, 20, 24, 26) |
| unit | `tests/unit/ui/report-css.test.ts` | nowrap, overflow-x, sticky first column, no animation, classes defined (req 21 to 24, 33, 34) |
| unit | `tests/unit/report/html-nowrap.test.ts` | nowrap outside the media query, normal inside it (req 28, 29, 30) |
| e2e | `e2e/seance-report.spec.ts` | keyboard, title, content on KSBASE and on m21 after an approval, downloads, no sideways scroll, axe, screenshots (req 3 to 5, 15, 16, 21 to 25, 31, 32) |
| unchanged | `tests/unit/ui/purity.test.ts`, `css-tokens.test.ts`, `e2e/report-layout.spec.ts`, `e2e/seance-downloads.spec.ts` | req 8, 29, 33 |
