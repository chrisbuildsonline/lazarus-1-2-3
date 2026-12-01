---
inclusion: always
---

# Tech

## Stack

- TypeScript (strict), React + Vite, runs fully in the browser.
- Web Workers for parsing and recalculation. Keep the UI thread free.
- bun is the package manager and runner. Do not use npm, yarn or pnpm.
- XLSX writer: exceljs 4.4.0 (chosen). Only `src/xlsx` imports it, and only one adapter file (`src/xlsx/exceljs-adapter.ts`) does, so it can be swapped. It bundles for the browser through Vite's `browser` field in its package.json, with no alias.
- Vitest for unit, differential and property-based tests (fast-check). Playwright for e2e.
- Component tests render React with react-dom/server (renderToStaticMarkup) in the Node environment of Vitest and check the markup, so no DOM library is needed. Focus, keyboard and drag and drop are tested in Playwright.
- Accessibility: @axe-core/playwright 4.14.0 (exact) runs in e2e/seance-a11y.spec.ts with the tags wcag2a, wcag2aa, wcag21a, wcag21aa and best-practice. The bar is zero serious or critical findings, with no rule disabled.
- `mcp/lotus-oracle`: small MCP server, run with bun (`bun mcp/lotus-oracle/server.ts`), with tools for opcode lookup, verify a file, and diff two workbooks.
- Static hosting only. No backend. The live copy is https://chrisbuildsonline.github.io/lazarus-1-2-3/ (GitHub Pages, see Pages below).
- `package.json` version is 1.0.0. `vite.config.ts` injects it as `__LAZARUS_VERSION__` (the report's `tool.version`).

## Privacy constraints

- User files are read with the File API and never sent anywhere. No network calls that carry file contents or derived data.
- No analytics, no remote fonts or scripts at runtime. Bundle everything.
- LLM calls (macro explanation, unknown-opcode suggestions) go to local Ollama at `http://localhost:11434/v1` (OpenAI-compatible) or to a recorded fixture. Never a paid API. See ai-boundaries.md.
- The one allowed request that is not a same-origin GET is the optional local model at http://localhost:11434 (POST to /v1/chat/completions), sent only from the Macros view for the shown item, and allowed by the CSP connect-src 'self' http://localhost:11434.
- The app stores nothing. The one setting it reads is `localStorage["lazarus:floppy-boot"]`: the value `off` turns the floppy boot off. It is read only, in `src/ui/io/boot-setting.ts`, the one file allowed to touch `localStorage` (`tests/unit/ui/purity.test.ts`). A missing key, any other value or a storage that throws means the boot plays. `playwright.config.ts` sets it to `off` for every spec through `storageState`; `e2e/seance-floppy-boot.spec.ts` clears it.
- Approve-fix and the floppy boot involve no model and no request. Repairs are exact arithmetic in `src/verify/repair.ts` (ai-boundaries.md).

## Commands

Run everything with `bun run <script>`:

- `dev`: Vite dev server
- `build`: production build
- `typecheck`: `tsc --noEmit`
- `test`: Vitest, whole suite
- `test:watch`: Vitest watch
- `e2e`: Playwright
- `oracle`: start the lotus-oracle MCP server
- `lazarus <file> [--json] [--verify] [--xlsx out.xlsx] [--report out.json|out.html]`: inventory a file or folder (path, format, size, sha256). With `--verify` it also parses each WK1/WKS file and adds matched, mismatched and unverifiable counts. With `--xlsx` and/or `--report` (one WK1/WKS file) it writes the XLSX workbook and the provenance report (JSON or self-contained HTML, chosen by extension). Run as `bun run lazarus <file> [--json] [--verify] [--xlsx out.xlsx] [--report out.json|out.html]`.
- `verify:golden`: regenerate `tests/differential/verify/golden.json` (measured verification counts of the real fixtures).
- `check:diff`: run `tests/differential`.
- `check:manifest`: run `tests/unit/fixtures/manifest.test.ts` and `gen-fixtures.test.ts`.
- `check:opcodes`: run `tests/unit/formula/opcode-coverage.test.ts` and `opcodes.test.ts`.
- `check:pii`: run `tests/unit/fixtures/pii.test.ts`.

If a script does not exist yet, add it to package.json rather than calling the tool directly.

## Docker

- The default (last) Dockerfile target, `app`, runs `bun run build` and then `bun run preview`. That serves `dist/` on 0.0.0.0 at `$PORT` (default 4173, strict port).
- Run it with `docker build -t lazarus . && docker run --rm -p 4173:4173 lazarus` (`bun run docker:app`).
- The `test` and `e2e` targets run the checks (`bun run docker:test`, `bun run docker:e2e`).
- `BASE_URL=<url>` points the Playwright suite at an app that is already running, such as that container. `PORT` picks the port of the preview Playwright starts.

## Pages

- `.github/workflows/pages.yml` builds with bun 1.4.2 (`bun install --frozen-lockfile`, `bun run build`) and publishes `dist/` to https://chrisbuildsonline.github.io/lazarus-1-2-3/ on a push to `main` or by hand (`workflow_dispatch`). It runs no tests; the test gate below is run by hand.
- `vite.config.ts` sets `base: "./"`, so asset URLs are relative and the same `dist/` serves from a site root (`vite preview`, Docker) and from the repo sub-path. The CSP meta tag still applies there.

## Hooks

- `fixture-manifest-check.kiro.hook`: on fileCreated for `fixtures/**/*`, runs `bun run check:manifest`.
- `opcode-coverage-check.kiro.hook`: on fileEdited for `src/formula/**/*.ts` and `src/verify/**/*.ts`, runs `bun run check:opcodes`.
- `parser-differential-tests.kiro.hook`: on fileEdited for `src/parser/**/*.ts`, runs `bun run check:diff`.
- `fixture-pii-scan.kiro.hook`: on fileEdited for `fixtures/**/*`, runs `bun run check:pii`.

`tests/unit/kiro/hooks.test.ts` checks that every hook parses and only runs scripts that package.json has.

## Test gate

A change is done only when all of these hold:

1. A failing test came first (red), then the code that makes it pass.
2. The whole suite is green: `bun run test`.
3. `bun run typecheck` is clean.
4. For UI work, bun run build and CI=1 bun run e2e are green too.

Test types:

- Unit: record decoding, token decoding, serial dates.
- Differential: recalculated value versus cached value from the fixture. A fixture mismatch is a bug in us, or a documented `mismatched` expectation.
- Property-based (fast-check): parse/serialize round trips, RPN to Excel formula, engine arithmetic invariants, and "parser never throws on arbitrary bytes; it returns an error result".
- e2e: the app specs in e2e/: seance-sample, seance-files (drop, pickers, folder, unsupported and corrupt files), seance-drawer (grid keys, cell drawer), seance-states (statuses, filters, phone list), seance-downloads (XLSX and report read back), seance-batch, seance-worker-failure, seance-privacy (static same-origin requests only, CSP), seance-a11y (axe, focus ring, touch targets), seance-layout (1440x900 and 390x844 screenshots, no sideways scroll, no console error) and seance-responsive (no long main-thread task on a 5,000-formula sheet, under 2,000 grid cells in the DOM), seance-wk3-dbf (a WK3 drop with sheet tabs and an unverifiable formula, a DBF drop with the as-read totals, axe and screenshots at 1440 and 390 in e2e/screenshots), seance-macros (the Macros step: approve, reject and undo by mouse and keys, the JSON report read back, the phone dialog, an offline local model, axe, screenshots macros-1440.png and macros-390.png), seance-visuals-theme (the default dark theme, computed colours, no switch on the colour scheme), seance-visuals-sweep (the verification sweep on the sample, reduced motion, filter change during the sweep) and seance-visuals-circle (the summoning circle, the three drop paths, hover and drag-over, reduced motion, viewport), and demo-script (runs docs/demo-script.md scene by scene on the shipped fixtures: the sample with 160 of 160 matched, O3 in the drawer, gnome647171-1.wks with one unverifiable cell and its reason, the macros.wk1 approval queue where an approval changes no cell, and the downloads), seance-repair (approve-fix on the NOAA file: the drawer proposes C44 for V44, Approve turns V44 into Repaired while the as-found totals stay, the headline tile adds "100.0% after repair", the proof bar gets a repaired segment, the drawer shows the repaired note instead of the red Why, the XLSX and JSON report read back, Undo, Reject and the audit log, the 390 phone sheet, axe and PNGs repair-proposed and repair-approved at 1440 and 390) and seance-floppy-boot (the floppy boot with the suite's opt-out cleared: the KSBASE boot under 4,000 ms ending on "160 of 160 formulas matched" with the focus on the h1, risen colours, the finding line "V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it." and axe on the m21 file, Skip and Escape, reduced motion with Continue (the overlay stays at opacity 1, no fade-out), the opt-out key, the 1990s jobs budget (TEPBAH.WK1) at 390 ending on "246 of 246 formulas matched"; PNGs boot-rise-1440, boot-count-1440, boot-reduced-1440 and boot-stakes-390). Run them with CI=1 bun run e2e so Playwright builds and serves its own preview. Specs added by the later features (reconciled 2026-12-01): seance-mismatch (the 1991 file opens on V44 with the cause, the phone pill clears the fine print, axe at both sizes), seance-dead-cell (the boot's C, gap and C44 ghost, the pinned C column beside the row numbers, Approve raising 14.331 into C44, Undo, no overlapping cells while rising, axe and PNGs at 1440 and 390), seance-polish (the phone drawer as a bottom sheet leaving the red row in view; a long value shown as 1-2-3 showed it, `data-full`, and in full in a tooltip on hover and on keyboard focus), seance-layout-fixes (All on the 1991 file shows row 44, the budget opens at scrollLeft 0 with its program names, no number cut mid-number, "Next: a 1990s federal budget →", no progress card before the boot, the phone's Approve repair in the bottom bar) and `seance-columns-and-downloads` and `report-layout` (exist; their contents were not read for this note). Specs added in fix round 4: seance-report (the Report tab: three tabs with arrow keys, Home and End, the KSBASE report with no wrapped cell and the same content as the download, an approved repair shown in the report, the phone table scrolling inside its own surface), seance-finding (the finding held on the boot, then carried into the sheet as a banner, then the after-repair count; the banner on a phone, C44 shown as a cell, the toast off the cell sheet; reduced motion shows the figure at once) and seance-navigation (Back, the wordmark and Open another file all go home, at 1440 and 390). Not covered by any spec: Escape closing the desktop drawer with the focus outside the grid, the "Repaired" live text, the scroll-on-open rule on a filter change (lists in the seance-ui, floppy-boot and approve-fix `tasks.md`).
- The unit tests of the two features: `tests/unit/verify/repair.test.ts`, `tests/unit/ui/model/repairs.test.ts`, `tests/unit/xlsx/repairs.test.ts`, `tests/unit/report/repairs.test.ts` (approve-fix) and `tests/unit/ui/model/boot.test.ts` (floppy boot: phases, window, count line). The specs' property, differential, markup and hook tests that were not written are listed in the two `tasks.md` files.
- Docs: tests/unit/docs/placeholders.test.ts fails if README.md, docs/*.md or design/*.md keeps a fill-in placeholder, or if the demo script or docs/devpost.md claims an approval turns a cell green.

## Conventions

- Parsers are pure functions over `Uint8Array`/`DataView`, little-endian, bounds-checked. They return results with diagnostics instead of throwing on malformed input.
- Numeric comparison tolerance lives in one place in `src/verify` and is documented in the report.
- Prefer small modules and explicit types. No `any` without a comment saying why.

## Agent

The custom agent `lazarus` (`.kiro/agents/lazarus.json`) has the lotus-oracle MCP server and loads the product, tech, structure, ai-boundaries and lotus-format steering files. Start it with `kiro-cli chat --agent lazarus`. Its first version ran `bun run lazarus fixtures --verify` on agentSpawn to start a session with the verified counts; that output never reached the model in two `--no-interactive` runs (`docs/kiro-runs/hook-agent-spawn.txt` and `hook-agent-spawn-2.txt`), so run `bun run lazarus fixtures --verify`, or call `verify_file`, to get the counts. Its `allowedTools` are `fs_read` and the lotus-oracle tools.

The agent is now a feature builder (spec, failing tests, code, checks). Hook output never reaches the model, so its three hooks only log, using git and coreutils and nothing from the repo (no bun, node, npm or bunx). Each appends one line to `docs/kiro-runs/hook-log.txt`: `agentSpawn` writes a UTC timestamp, the hook name and the short git HEAD; `postToolUse` on `fs_write` and `stop` write a UTC timestamp, the hook name and the last line of `git diff --stat`. No hook runs repo code, so none can sidestep the command allowlist. The manifest check stays available as the allowlisted command `bun run check:manifest`, which the agent runs on purpose. `fs_write` may write `src/`, `tests/unit/ui/`, `tests/unit/report/`, `tests/unit/macro/`, `tests/unit/verify/`, `tests/unit/parser/`, `tests/property/`, `tests/differential/`, `e2e/` and `.kiro/specs/`, and is denied `package.json`, `bun.lock`, the tsconfig, vite, vitest and playwright configs, `scripts/`, `.github/`, `.kiro/agents/`, `.kiro/settings/`, `fixtures/` and `tests/unit/fixtures/`. The exact `execute_bash` command list lives in `toolsSettings` of `.kiro/agents/lazarus.json`. Besides the typecheck, test and check scripts, it allows `bunx vitest run tests/unit/ui`, `tests/unit/report`, `tests/unit/macro`, `tests/unit/verify` and `tests/unit/parser`, two Playwright commands for the report specs, and `CI=1 PORT=4393 bunx playwright test .`, which runs the whole e2e suite. Limits: the allowlists are guard rails, not a sandbox. The agent can write code under `src/` and `tests/` and may run the test runners, which execute that code, so a bad spec or an injected instruction can still run arbitrary code as the user. Run kiro-cli in a throwaway container when a spec is not trusted. In the `--no-interactive` runs, `postToolUse` and `stop` fired and `agentSpawn` never wrote a line (`docs/kiro-runs/hook-log.txt` has `postToolUse fs_write` and `stop` lines and no `agentSpawn` line; `docs/kiro-runs/agent-hooks-fired.txt` is the run that checked it). The log shows that a hook ran, not that the model saw anything; `postToolUse` fires after any `fs_write`, including one that fires several times in the same second; the log is not rotated.
