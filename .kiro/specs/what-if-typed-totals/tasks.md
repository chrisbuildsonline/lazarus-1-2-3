# Tasks: What-if for typed totals

Test first for each task. Tick a task only when its gate passes. Requirement numbers are from requirements.md.

- [ ] 1. Model: `src/verify/what-if.ts`, export `figure` from hard-totals.ts, re-export from `src/verify/index.ts`. Tests: `tests/unit/verify/what-if.test.ts`, `tests/property/verify/what-if.property.test.ts`, `tests/differential/verify/what-if.test.ts` (02DW.WK1). (Req 2, 4, 5, 8, 9, 10)
- [ ] 2. Copy and view model: `copy.ts` strings, `src/ui/model/what-if-view.ts`. Test: `tests/unit/ui/model/what-if-view.test.ts`. (Req 3, 5, 6, 11)
- [ ] 3. Panel and wiring: `WhatIfPanel.tsx`, `SheetView.tsx`. Test: `tests/unit/ui/components/what-if-panel.test.tsx` (markup). (Req 1, 2, 6, 7)
- [ ] 4. Gate: `bun run typecheck`, `bun run test`, `bun run check:opcodes`.

Not run in the session that wrote this spec: the shell was refused, so no test has been run and nothing is ticked.
