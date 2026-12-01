# Requirements: the Report tab

Today a raised file has two steps, Sheet and Macros. The provenance report exists only as a download (`src/report`, loaded by `src/ui/io/downloads.ts`). A person who has to trust a file cannot read the report before saving it. This feature adds a third step, Report, that shows the report as it stands and holds the three downloads.

Terms. **The report** is the `ProvenanceReport` that `buildReport` in `src/report/build.ts` returns for the raised file, the person's macro decisions and the person's repair log. **As it stands** means built from those three inputs at the moment the tab is shown, so an approval made in another step is in it. **The step panel** is the `<main id="step-panel">` of the shown step.

## Step tab

1. WHEN a file is raised, THE app SHALL show three step tabs in this order: Sheet, Macros, Report. The Report tab has no count.
2. THE step tabs SHALL be one tab list with a roving tabindex: the selected tab has `aria-selected="true"` and `tabindex="0"`, the others `tabindex="-1"`, and each has `aria-controls="step-panel"`.
3. WHEN a tab has focus AND the person presses ArrowRight, ArrowLeft, Home or End, THE app SHALL select the next, previous, first or last tab, wrapping at the ends, and keep the focus on the selected tab.
4. WHEN the person selects Report, THE app SHALL show the Report view for the selected file, set `document.title` to `Report · <file name> · Lazarus 1-2-3`, show one `h1` with the text "Report", and move the focus to that h1 unless the focus is on a step tab.
5. WHEN the person selects another file of a batch, THE app SHALL return to the Sheet step, as it does today.
6. THE top bar SHALL name the view "Report" on a phone while the Report view is shown.

## The report as it stands

7. THE Report view SHALL build its report with the same `buildReport` call and the same inputs as the HTML and JSON downloads, through one function in `src/ui/io/downloads.ts`, so the view and the downloads cannot differ.
8. THE Report view SHALL load `src/report` only by `import()` inside `src/ui/io/downloads.ts`. No other file of `src/ui` or `src/workers` imports `src/report` or `src/xlsx`, and `tests/unit/ui/purity.test.ts` stays unchanged and green.
9. WHILE the report is being built, THE Report view SHALL show the line "Building the report…" as a status.
10. IF the raised file has no SHA-256 (the browser could not fingerprint it), THEN THE Report view SHALL show the same reason the report downloads show (`COPY.noFingerprint`) in place of the report, and the XLSX download SHALL stay available.
11. WHEN the person approves, rejects or undoes a macro item or a repair, THE Report view SHALL show the report rebuilt from the new decisions the next time it is shown, and WHILE it is shown SHALL rebuild it when its inputs change.
12. THE Report view SHALL NOT change, round or recalculate any value. Values are printed from the report as `String(n)` (every stored digit, no thousands separator inside a cell value), `ERR`, `NA`, a quoted string, or `none`. Only counts, the size and the percentage are grouped or truncated, as the app does elsewhere.

## Content

13. THE Report view SHALL show the file facts: file name, format, size as "50,381 bytes" with thousands separators, SHA-256 in full, tool name and version, and the tolerance as "relative R, absolute A".
14. THE Report view SHALL show the as-found totals: the verified percentage (tenths, rounded down, so 100.0% means every formula matched), or "No formulas" when there are none, the matched, mismatched and unverifiable counts, and the sentence "Stored values were not changed."
15. WHEN the report has a `repairs` section, THE Report view SHALL add, beside the as-found percentage, the figure "<p>% after repair" (matched plus repaired, over formulas, tenths rounded down), and SHALL show a Repairs section with each repair (cell, restored input and value, how it was solved, the recheck, the remembered value, its state and the time it was decided), the after-repair counts and the audit log in order. The as-found counts SHALL NOT change.
16. WHEN a repair is approved, THE row of its cell in the formula table SHALL keep its as-found status and carry a "Repaired by you" marker next to it, never the word "Matched".
17. THE Report view SHALL show the unsupported features and the unknown opcodes, each as a list with its cell addresses, or "None" when the list is empty.
18. WHEN the report has a `macros` section, THE Report view SHALL show each macro or unknown opcode with its kind, title, the person's decision (Waiting, Approved by you, Rejected) and the time of it, its cells and its steps, and the line "Macros were not run." The model's explanation SHALL be labelled "Explanation (local model, unchecked)" and shown as text.
19. WHEN the report lists sheets (a WK3 workbook or a DBF table), THE Report view SHALL list each sheet with its format and counts and its plain wording.
20. THE Report view SHALL show the table of every formula of the report, one row per `ReportRow`, in report order, with the columns Cell, Lotus formula, Excel formula, Stored, Recalculated, Status and Reason. WHEN the report has no rows, THE Report view SHALL say "No formulas to list." in place of the table.

## The table

21. THE formula table SHALL NOT wrap any cell: addresses, formulas, values, statuses and reasons each stay on one line (`white-space: nowrap`).
22. THE formula table SHALL scroll sideways inside its own surface when it is wider than the surface, and the page SHALL NOT scroll sideways because of it.
23. THE Cell column SHALL stay visible while the table scrolls sideways (sticky at the left edge, on an opaque surface colour), and the header row SHALL stay readable with it.
24. THE table SHALL have an accessible name, its column headers SHALL be `th scope="col"`, and its scrollable surface SHALL be focusable (`tabindex="0"`, `role="region"`, labelled) so a keyboard can scroll it.

## Downloads

25. THE Report view SHALL offer "Download report (HTML)", "JSON" and "Download XLSX", each built by `buildDownload` as on the Sheet step, with the same "Preparing…" state and the same toasts.
26. WHILE the Report view is shown, THE top bar SHALL NOT show a second "Download XLSX" button, so each of the three names exists once on the page.
27. THE downloads on the Sheet and Macros steps SHALL stay as they are.

## The downloaded HTML report

28. THE downloaded HTML report's formula table SHALL NOT wrap any cell on a screen wider than 640px (`white-space: nowrap` on its cells), and SHALL scroll sideways inside its `.scroll` box.
29. At 640px and below, THE downloaded HTML report SHALL keep its phone layout: the table as a status list, with cells that wrap (`white-space: normal`). `e2e/report-layout.spec.ts` stays green.
30. A report with no macros and no repairs SHALL keep its current extra bytes: the change adds rules to the one `<style>` block and nothing else.

## Layout and access

31. At 1440x900 and at 390x844, THE page SHALL NOT scroll sideways on the Report view (`documentElement.scrollWidth <= clientWidth`).
32. THE Report view SHALL have no axe violation of impact serious or critical at both sizes, with the tags wcag2a, wcag2aa, wcag21a, wcag21aa and best-practice and no rule disabled.
33. THE Report view SHALL use tokens only for colour, radius, shadow, font, motion and spacing (`tests/unit/ui/css-tokens.test.ts`), and every class it renders SHALL be styled in `app.css`.
34. THE Report view SHALL have no animation, so reduced motion changes nothing in it.
35. All user-facing strings of the Report view SHALL live in `src/ui/copy.ts`, in plain words with no exclamation mark.

## Privacy

36. THE Report view SHALL make no network request and use no storage. The report is built in the page from the raised file.
