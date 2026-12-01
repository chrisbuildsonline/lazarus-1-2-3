# Tasks: the Report tab

Test first for each task: write the test, run it and see it fail, write the code, run the slice. Tick a task only when its slice passes. Requirement numbers are from requirements.md.

- [x] 1. Step model and copy: `Step` gets `report`, three tabs in `StepTabs`, `AppState.step` allows `report`, the strings in `copy.ts`. Tests: update `tests/unit/ui/components/step-tabs.test.tsx`, `tests/unit/ui/model/app-state.test.ts`, `tests/unit/ui/copy.test.ts`. (Req 1 to 6, 35)
- [x] 2. `buildReportData` in `downloads.ts`, sharing `reportFor` with `buildDownload`; the `ReportData` type. Tests: `tests/unit/ui/report-data.test.ts`; `downloads.test.ts` and `purity.test.ts` stay green. (Req 7, 8, 10, 11)
- [x] 3. The pure view model `src/ui/model/report-view.ts`. Tests: `tests/unit/ui/model/report-view.test.ts`, including that its value text equals the downloaded page's. (Req 12 to 20)
- [x] 4. `ReportView.tsx`, `useReport.ts` and the wiring in `App.tsx` (title, view name, no top-bar XLSX, three downloads). Tests: `tests/unit/ui/components/report-view.test.tsx`. (Req 4, 9, 10, 17, 20, 24 to 27)
- [x] 5. Styles in `app.css`: nowrap, own scroll, sticky Cell column, tokens only. Tests: `tests/unit/ui/report-css.test.ts`; `css-tokens.test.ts` stays green. (Req 21 to 24, 33, 34)
- [ ] 6. The downloaded page: nowrap above 640px, normal at 640px and below. Tests: `tests/unit/report/html-nowrap.test.ts`; `tests/unit/report/html.test.ts` and `e2e/report-layout.spec.ts` stay green. (Req 28 to 30) _Unit part passes; `report-layout` was not run, see the note below._
- [ ] 7. e2e: `e2e/seance-report.spec.ts` at 1440 and 390 with `report-tab-1440.png` and `report-tab-390.png`; `seance-downloads` and `report-layout` still pass. (Req 3 to 5, 15, 16, 21 to 25, 31, 32, 36) _Written, not run._
- [ ] 8. Gate: `bun run typecheck`, `bun run test`, `bun run check:opcodes`, `bun run check:manifest`, `bun run check:pii` (nothing under `src/formula`, `src/verify` or `fixtures` changed, so these three confirm that), and the two allowed Playwright commands. _Typecheck, the two vitest slices and the three checks pass. `bun run test` has one failure outside this feature and both Playwright commands were refused by the permission layer._

Note (2026-12-01): the two allowed `CI=1 PORT=4393 bunx playwright test ...` commands were refused with "tool permission approval is not supported in non-interactive mode", so tasks 6 (the e2e half), 7 and 8 stay open until someone runs them. `bun run test` fails only in `tests/unit/docs/kiro-runs.test.ts`: it reads every `.txt` in `docs/kiro-runs/` as a kiro-cli transcript, and the agent's `postToolUse` hook created `docs/kiro-runs/hook-log.txt` during this session.
