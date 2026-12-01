# Tasks: the slash-menu tree

Test first for each task: write the test, run it and see it fail, write the code, run the slice. Tick a task only when its gate passes. Requirement numbers are from requirements.md.

- [x] 1. Spec: requirements.md, design.md, evidence.md, this file. (Req 1 to 19)
- [x] 2. The tree in `src/macro/menu.ts`. Tests: `tests/unit/macro/menu-tree.test.ts`; the `menu.ts tables` block of `steps.test.ts` no longer expects an empty tree; `purity.test.ts` stays green. Gate: `bunx vitest run tests/unit/macro`. (Req 1 to 6)
- [ ] 3. The walk in `src/macro/steps.ts`. Tests: the slash cases of `tests/unit/macro/steps.test.ts`, the menu-step check in `tests/property/macro/steps.property.test.ts`. Gate: `bunx vitest run tests/unit/macro`, `bun run test`. (Req 7 to 14)
- [x] 4. The Macros step: `menuSource` in `queue-view.ts`, `copy.ts` and `MacrosView.tsx`. Tests: `tests/unit/ui/components/macros-view.test.tsx`. Gate: `bunx vitest run tests/unit/ui`. (Req 15 to 17)
- [ ] 5. e2e: `e2e/seance-menu-tree.spec.ts`. Gate: the whole e2e suite with `CI=1 PORT=4393 bunx playwright test .`. (Req 15, 16, 18)
- [ ] 6. For the person (outside this agent's write scope): run `bun run gen:fixtures` to re-key `fixtures/macros/recorded-explanations.json`, then `bun run check:manifest` and `CI=1 bun run e2e`. (Req 19)
- [ ] 7. Gate: `bun run typecheck`, `bun run test`, `bun run check:manifest`, `bun run check:pii`, `bun run check:opcodes` (no change under `src/formula`, `src/verify` or `fixtures`, so these confirm nothing moved).

Status (2026-12-01, first session). Ticked: 1, 2, 4. Not ticked, because their gates include a check that stays red until task 6 is done: 3 (`bun run test`), 5 (the whole e2e suite) and 7 (`bun run test`, `check:manifest`).

- Run: `bunx vitest run tests/unit/macro` (7 files, 95 tests) and `bunx vitest run tests/unit/ui` (56 files, 475 tests) pass; `bun run typecheck`, `bun run check:pii` and `bun run check:opcodes` pass.
- `bun run test`: 2,383 of 2,384 pass. The one failure is `tests/unit/fixtures/gen-fixtures.test.ts` "writes recorded-explanations.json the same on every run, as committed": the `\P` entry's key moves from `6af07260…` to `5443b5ad…`, and its text is unchanged (design.md "The recorded explanations"). `bun run check:manifest` fails on the same test.
- `CI=1 PORT=4393 bunx playwright test .`, two runs. Run 1: 145 of 148 passed. Run 2: 147 of 148 passed. `e2e/seance-menu-tree.spec.ts` passed both times. It was written after the code, so it never had a red run. The failure in both runs is `seance-macros.spec.ts` "flow at 1440", which sees two requests to the local model, because `\P` has no recorded text until task 6. In run 1 only, `seance-dead-cell.spec.ts` (the boot ghost's flicker) and `seance-floppy-boot.spec.ts` (the KSBASE count line) also failed. They passed in run 2, touch no macro code, and are reported, not fixed.
- Outside this agent's write scope: `.kiro/steering/lotus-format.md` still says the Release 2 menu tree was "Not found", and the README says slash commands read as "Unknown menu key" steps.
