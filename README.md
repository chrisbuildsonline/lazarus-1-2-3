# Lazarus 1-2-3

![Lazarus 1-2-3: V44 of a 1991 file rises from red ERR to green, repaired](docs/thumbnail.png)

**This 1991 file remembers a number its own inputs can't produce.** A 1990s spreadsheet that is silently wrong can cost someone: heirs who divide an estate on its totals, an auditor who signs off its figures, a researcher who re-uses its data. Lazarus 1-2-3 is meant for the person who has to trust such a file before relying on it (we built it for auditors, archivists and executors, but have not yet tested it with any). It reads the file in your browser, rebuilds every formula, recalculates it with its own engine and checks each result against the number the file remembers. Matched, mismatched or unverifiable, every formula cell says which, and why.

LibreOffice will open many WK1 and WK3 files. It does not tell you whether each formula still produces the number on the page. That is the job here: proof per cell, and a report you can hand on.

Built for [Kiroween 2026](https://kiroween.devpost.com/), category **Resurrection**. MIT licensed. No account, no upload, no key.

**Try it:** https://chrisbuildsonline.github.io/lazarus-1-2-3/ (GitHub Pages, built by `.github/workflows/pages.yml`), or in Docker:

```sh
docker build -t lazarus . && docker run --rm -p 4173:4173 lazarus
```

Open http://localhost:4173 and press **Open the 1991 file**. Then **Summon the sample** and **Open a 1990s jobs budget**. Another port: `-e PORT=8080 -p 8080:8080`.

## What it does

| | |
| --- | --- |
| ![The 1991 file boots and V44 turns red](docs/gallery/01-boot.png) | **The finding, first.** "Open the 1991 file" boots a real NOAA sediment-core worksheet from 1991 (Ala Wai Canal, Honolulu, public domain). A disk slides into a drive, the stored cells come up on a text screen and each formula rises, green when it matches. V44 rises last and turns red: it divides by C44, but C44 is gone, so its own inputs can't produce the 0.0122 it remembers. V44 turns red first; the count line and the finding follow a third of a second later and stay 1.5 s, then ride into the sheet as a banner over the grid ("Stale result: it no longer checks out"). Under 4 seconds; Skip or Escape end it; reduced motion gets one still frame. |
| ![160 of 160 formulas matched](docs/gallery/02-proof.png) | **Proof, cell by cell.** `KSBASE.WK1` (a real soil survey, CC0) shows 160 of 160 matched. Each formula cell opens a drawer with both values, the Lotus and Excel formulas and its inputs. |
| ![V44 is red: the file no longer holds C44](docs/gallery/03-mismatch.png) | **A mismatch, explained.** V44 shows red with the stored value, the recalculated ERR and the reason. It is a finding about the file, not a reading error. |
| ![Approved: V44 repaired, 100% after repair](docs/gallery/04-repair.png) | **Approve a fix, and see it pay off.** The engine works out the one value of C44 that gives back what the file remembers (C44 = L44 / V44 = 14.331) by undoing the formula's arithmetic, with no model and no guess, and checks that no other cell changes. Approve, and V44 turns green as **Repaired** (never "Matched"), the proof bar gets a repaired segment and 87.5% reads "100.0% after repair". C44 goes into the XLSX with a note, and the report keeps an audit log. The as-found figures never change. |
| ![The 1990s jobs budget: 246 of 246](docs/gallery/05-budget.png) | **A 1990s federal budget.** The U.S. Department of Labor's job-training budget, FY 1984 to 1999 (Job Corps, summer jobs, disaster job training), as the Department published it: 246 formulas, most of them @SUM totals, every one re-derived and matched. It opens on F13, its first @SUM total. |
| ![A 2002 federal allotment table: the PY 2001 state total typed by hand beside @SUM totals](e2e/screenshots/typed-total-1440.png) | **A second finding: a total typed by hand.** In the Labor Department's 2002 dislocated-worker allotment table, the PY 2001 "State Total" (C64, 1,272,032,000) is a number typed in, while the PY 2002 total beside it is an @SUM. It still adds up today, but a change to a state's figure would never reach it. The grid marks the cell with a dashed outline, a note under the totals says what it stands in for, and the counts stay 132 of 132 matched: a risk to look at, not an error. Found by the typed-total detector Kiro built, in 1 of 101 archived budget files. |
| ![Downloads: XLSX and a provenance report](docs/gallery/06-report.png) | **Leave with proof.** The XLSX keeps each formula with the value the file remembered; the provenance report (HTML or JSON) has the file's SHA-256, every formula's status and reason, your repair decisions and what could not be verified. The Report tab shows the same report in the app, its formula table on one line per cell. |

Macros (the brace keystroke language and slash commands) become plain steps that a person approves or rejects in the Macros step; they are never run. A model is used in one place only, to explain a macro in words: a recorded explanation first (labelled "recorded fixture" in the app), then a local Ollama if one is running. It never sees a cell value and never touches a number.

## Measured on the fixture corpus

Measured by running `bun run lazarus fixtures --verify` and by parsing each file with `parseWorkbook` from `src/parser`. The corpus has 20 spreadsheet files: 11 real files from public sources and 9 synthetic test files made by `scripts/gen-fixtures.ts`. Each has a `LICENSE.txt` next to it and an entry in `fixtures/manifest.json`.

| File | Format | Origin | Cells | Formulas | Matched | Mismatched | Unverifiable |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `ksbase/KSBASE.WK1` | WK1 | real | 1,250 | 160 | 160 | 0 | 0 |
| `lotus123-wks/testLotus123.wks` | WKS | real | 33 | 10 | 10 | 0 | 0 |
| `libreoffice-wks-functions/gnome647171-1.wks` | WKS | real | 7 | 4 | 4 | 0 | 0 |
| `dol-eta-budget-1999/TEPBAH.WK1` | WK1 | real | 1,327 | 246 | 246 | 0 | 0 |
| `dol-eta-dw-2002/02DW.WK1` | WK1 | real | 330 | 132 | 132 | 0 | 0 |
| `census-delaware-1992/92stlde.wk1` | WK1 | real | 357 | 0 | 0 | 0 | 0 |
| `omb-deficits-1993/HIST01Z1.WK1` | WK1 | real | 990 | 0 | 0 | 0 | 0 |
| `format-corpus-peytrend/PEYTREND.WK3` | WK3 | real | 1,034 | 0 | 0 | 0 | 0 |
| `noaa-ala-wai-m3/m3.wk3` | WK3 | real | 2,373 | 675 | 675 | 0 | 0 |
| `noaa-ala-wai-m21/m21tab.wk3` | WK3 | real | 61 | 8 | 7 | 1 | 0 |
| `natural-earth-land/ne_110m_land.dbf` | DBF | real | 381 values | 0 | 0 | 0 | 0 |
| 7 synthetic WK1 files | WK1 | synthetic | 132 | 28 | 27 | 0 | 1 |
| `wk3-sheets/wk3-sheets.wk3` | WK3 | synthetic | 18 (3 sheets) | 3 | 2 | 0 | 1 |
| `dbf-table/dbf-table.dbf` | DBF | synthetic | 29 values | 0 | 0 | 0 | 0 |
| **All 20 files** | | | **8,322** | **1,266** | **1,263** | **1** | **2** |

- `HIST01Z1.WK1` is OMB Table 1.1, U.S. receipts, outlays and deficits from 1789 to 1993, from the February 1993 federal diskette with "A Vision of Change for America" (public domain, `fixtures/omb-deficits-1993/LICENSE.txt`). It holds values only, no formulas, so there is nothing to verify: the app reads all 990 cells as stored, says so, and writes them to XLSX.
- The seven real Lotus files with formulas hold 1,235 formulas: 1,234 recalculate to the number (or text) the file stored and 1 is mismatched. A5 of `gnome647171-1.wks` returns text ("Odd" or "Even"); since the text-results feature (which Kiro built, see below) it is compared with the text the file stored, "Even", and matches.
- `TEPBAH.WK1` is the U.S. Department of Labor's "Training and Employment Programs, Summary of Budget Authority, FY 1984 to Current", as the Department published it in 2001 (public domain, `fixtures/dol-eta-budget-1999/LICENSE.txt`): 246 formulas, most of them @SUM totals of Job Corps, summer youth jobs, disaster job training and the other programs, all exact.
- **We looked for a second real finding in money files.** The Internet Archive holds 101 distinct Lotus WK1 files from the Labor Department's ETA budget pages (doleta.gov/budget, 1997 to 2005; listed with the CDX API, downloaded with `id_` snapshot URLs). Their 6,852 formulas all recalculate to what the files stored, except 9 the engine marks unverifiable; **none is mismatched**, so V44 of the NOAA file stays the one real mismatch, and we did not make one up. The typed-total detector (built by Kiro, `src/verify/hard-totals.ts`) found **2 typed totals in 1 of the 101 files**, both real: in `02dw$.wk1` (now `fixtures/dol-eta-dw-2002/02DW.WK1`), "WIA Dislocated Worker Activities State Allotments, PY 2002 vs PY 2001", the PY 2001 "State Total" (C64, 1,272,032,000) and "Outlying Area Total" (C73, 3,975,100) are numbers typed by hand, while the PY 2002 totals beside them (D64, D73) are @SUM formulas. Both still equal the sum of their column; they are a risk (a change to a state's figure would not reach the total), not an error. The prior year's file (`01dw$.wk1`) holds the same 1,272,032,000 as a plain value, so the column looks carried over. The query and the counts are in `docs/lotus-sources.md`.
- The two NOAA files are Lotus 1-2-3 Release 3 worksheets of sediment cores from the Ala Wai Canal, Hawaii (1991, NOAA NCEI data set G02887, public domain). All 675 formulas of `m3.wk3` match (484 exactly, 191 within the documented tolerance: the file stores 10-byte results). In `m21tab.wk3`, V44 is `L44/C44`, but the file holds no C44 (C45 and C46 are there), so 1-2-3 itself would give ERR today. The stored 0.01228 means C44 held about 14.33 when the sheet was last recalculated and was cleared after that. That is a real finding about the file, not a decoding error, and it stays mismatched.
- The 7 synthetic WK1 files are `basic-values`, `dates`, `formulas`, `functions`, `labels`, `macros` and `mixed`. Their 27 test formulas all match. The 28th, on A10 of `macros.wk1`, uses an opcode on purpose that the engine does not know, so it is unverifiable and goes to the approval queue.
- In the synthetic WK3 file, `Totals!C2` (A1+B1+C1) matches, and so does D2, which reads `B:B1` on another sheet (cross-sheet references, built by Kiro). E2 uses a token no table here holds (`unknown-opcode`) and keeps its stored result.
- Before WK3 formulas were decoded, all 683 formulas of the two NOAA files were unverifiable. Now 682 match and 1 is mismatched.
- DBF counts are values only, without the field-name row. A table has no formulas, so it has nothing to verify. `ne_110m_land.dbf` reads as 127 records and 3 fields (127 text, 254 numbers). `dbf-table.dbf` has 7 records, one of them deleted and left out, and 6 fields.
- All 11 WK1 and WKS files of the round-trip test (4 real, 7 synthetic) round-trip through the XLSX writer: reading the workbook back with exceljs returns every cell's value, formula text and stored result, and no extra cell (`tests/differential/xlsx/roundtrip.test.ts`).

## How Kiro was used, and who built what

![How Kiro builds a feature here: spec, agent, test first, hooks, transcript, with the lotus-oracle MCP on the real files](docs/kiro-loop.png)

```mermaid
flowchart LR
  S[".kiro/specs/&lt;feature&gt;<br/>requirements, design, tasks<br/>(written by Kiro)"] --> A["kiro-cli chat --agent lazarus<br/>steering loaded, exact command allowlist,<br/>writes only src, tests, e2e, specs"]
  A --> T["failing tests, then code<br/>typecheck, Vitest, Playwright"]
  A <--> M["lotus-oracle MCP<br/>verify_file, opcode_lookup, diff_workbooks<br/>on the real fixtures"]
  T --> H["hooks: postToolUse, stop<br/>append to docs/kiro-runs/hook-log.txt"]
  H --> R["transcript, unedited<br/>docs/kiro-runs/*.txt"]
  R --> G["reviewed, full gate, committed"]
```

Two tools built this: **Kiro** (kiro-cli) and **Claude Code**. Kiro wrote every spec and all of `.kiro/`, and built eight features end to end itself: spec, failing tests, code and checks. Claude Code built the other fourteen features against Kiro's specs, test first, ran the gates, reviewed Kiro's changes and wrote the docs. Everything in `.kiro/` was produced by kiro-cli and committed unedited (ticking a task when its gate passes is the one hand edit). The transcripts of the real runs, unedited, are in [`docs/kiro-runs/`](docs/kiro-runs/README.md).

**Which Kiro, and what was not used.**
- **Kiro CLI only** (`kiro-cli` 2.33.0, `kiro-cli chat --no-interactive`), in a terminal. The Kiro IDE was not used to build this; every transcript in `docs/kiro-runs/` is a CLI run.
- **Kiro powers: not used.**
- **Hooks.** The four files in `.kiro/hooks/` are Kiro **IDE** file-save hooks (`fileEdited` / `fileCreated` on parser, formula, engine and fixture files). They only fire inside the IDE, so in this build their commands were run by hand (`docs/kiro-runs/hook-*.txt`) and on every gate. The CLI has its own hooks: the custom agent `.kiro/agents/lazarus.json` has `agentSpawn`, `postToolUse` (after a file write) and `stop` hooks. kiro-cli does not show hook output to the model, so each one appends a line (a timestamp, the hook name, `git diff --stat`) to `docs/kiro-runs/hook-log.txt`; that file is the proof they fired. The hooks use git and coreutils only and never run repo code. In the `--no-interactive` runs here, `postToolUse` and `stop` fired (one line per file write, one at the end); `agentSpawn` never wrote a line, so it did not run in that mode. The checks the old hooks ran (the fixture manifest and so on) are now allowlisted commands the agent runs on purpose.
- **Agent guard rails.** The agent may run only an exact list of commands (typecheck, the unit and Playwright suites, the fixture checks) and may write only under `src/`, `tests/`, `e2e/` and `.kiro/specs/`; it may not write `package.json`, the lockfile, the test and build configs, `scripts/`, the fixtures, `.github/` or `.kiro/agents/`. These are guard rails, not a sandbox: an agent that writes code and runs the tests can run that code. Run kiro-cli in a throwaway container if you do not trust a spec.
- **Property-based testing: yes.** fast-check, 19 files in `tests/property/`: the WK1, WK3 and DBF readers and the STRING record reader, the formula decoder and translator, the verifier (arithmetic, functions, evaluation order, the oracle, cross-sheet references, robustness), repair proposals, the XLSX writer, the HTML report and its escaping, and the macro reader.

**The eight features Kiro built, newest first.**
- **What-if on the typed totals** ([`kiro-builds-what-if.txt`](docs/kiro-runs/kiro-builds-what-if.txt), commit `8b8e037`): on the 2002 allotment table, pick a figure a typed total stands in for (Vermont, say), type a new value, and the panel shows the sum moving while the typed total stays as typed, in red once they no longer agree. It is labelled a simulation and never touches the file, the counts, the downloads or the report. Kiro wrote the spec, the tests and the code, but the allowlist refused its typecheck (it prefixed the command with `cd`), so it ticked none of its 4 tasks; Claude Code ran the checks, placed the panel under the grid, and after juror 6 styled its controls and added a message for input that is not a number.
- **Stored column widths** ([`kiro-builds-column-widths.txt`](docs/kiro-runs/kiro-builds-column-widths.txt), commit `521a2a0`): the WK1 reader now reads the COLW1 record (and the default width from WINDOW1), and the grid draws each column at the width the file stored, so `1,272,032,000` in C64 of the 2002 allotment table shows in full instead of `1.2720E9`. Labels that the file split across columns ("On-Bud" / "get" in `HIST01Z1.WK1`) still show as two cells: the widths are right, but the grid's font and padding are not 1-2-3's. 6 of 6 tasks.
- **Release 2 menu tree** ([`kiro-builds-slash-menus.txt`](docs/kiro-runs/kiro-builds-slash-menus.txt), commit `d2c37f6`): `/PPR` reads Print > Printer > Range, each entry citing a manual page. Built from a short prompt; Kiro wrote its own spec.
- **Hard-typed totals** ([`kiro-builds-hard-typed-totals.txt`](docs/kiro-runs/kiro-builds-hard-typed-totals.txt), commit `8dc77e9`): a number typed beside `@SUM` totals is flagged in the sheet and the report. Built from a short prompt; Kiro wrote its own spec.
- **The dead cell comes back** ([`kiro-builds-dead-cell.txt`](docs/kiro-runs/kiro-builds-dead-cell.txt), commit `8584e9c`): the floppy boot shows column C beside V with C44 as a flickering dashed ghost; the grid pins the lost input next to the row numbers; on Approve, 14.331 rises into C44 and the ghost turns solid. Kiro also fixed three boot bugs a reviewer had found (empty rows, overlapping cells, a status count ahead of the rise). 8 of 8 tasks, 25 files, 54 tool calls.
- **Cross-sheet WK3 references** ([`kiro-builds-cross-sheet.txt`](docs/kiro-runs/kiro-builds-cross-sheet.txt), commit `6f9a327`): a Release 3 formula that reads another sheet is decoded, printed (`B:B1`, `'Data'!A1`), recalculated in one dependency order across sheets with cycle detection, and written to the XLSX. 8 of 8 tasks, 50 tool calls.
- **Text results** ([`kiro-builds-text-results.txt`](docs/kiro-runs/kiro-builds-text-results.txt), commit `014c4ca`): the WK1/WKS parser keeps the STRING record after a text formula, and the verifier compares it; A5 of `gnome647171-1.wks` went from unverifiable to matched. 7 of 7 tasks, 49 tool calls.
- **The Report tab** ([`kiro-builds-report-tab.txt`](docs/kiro-runs/kiro-builds-report-tab.txt) and [`kiro-report-tab-finish.txt`](docs/kiro-runs/kiro-report-tab-finish.txt), commits `3e32335` and `621a6f6`), built through the custom agent `lazarus`: a third step after Sheet and Macros with the provenance report as it stands (file facts, totals with the after-repair figure, repairs and audit log, macro decisions) and a table of every formula that never wraps a cell, scrolls inside its own surface with the Cell column sticky, and fades at the edge while there is more. The downloaded HTML report table went nowrap above 640px too. The first run could not run Playwright (it typed the allowlisted command with backslashes, and the allowlist refused it); a person ran the suite, found one wrong test (the filter chips are tabs too), and the second run fixed it, ran both Playwright commands itself and ticked 8 of 8 tasks. 115 tool calls in all; the allowlist refused 8 commands, all logged in the transcripts.

**Spec to commits.** The table gives each spec's commit and its first code commit; in all but two (noted) the spec was committed first. What the table cannot show is who typed the first 13 specs: they were written with kiro-cli between Nov 14 and Nov 27, but no transcripts were kept before Nov 30, so for those that rests on our word and the commit order. Every Kiro run since Nov 30 is saved in `docs/kiro-runs/`. Kiro brought the specs back in line with the code afterwards ([`spec-reconcile-approve-fix-floppy-boot.txt`](docs/kiro-runs/spec-reconcile-approve-fix-floppy-boot.txt), [`spec-reconcile-round2.txt`](docs/kiro-runs/spec-reconcile-round2.txt)).

| Spec (`.kiro/specs/`) | Spec commit (kiro-cli) | First code commit | Tasks ticked | Built by |
| --- | --- | --- | ---: | --- |
| `scaffold` | `b469929` | `bfeaeb9` | 10/10 | Claude Code |
| `fixtures` | `1e7ba7b` | `e48c8a6` | 17/17 | Claude Code |
| `wk1-parser` | `0d54ed9` | `37fb987` | 23/23 | Claude Code |
| `formula-translator` | `b2c13d8` | `7027f3c` | 39/39 | Claude Code |
| `verification-engine` | `05c7419` | `48ba95d` | 62/62 | Claude Code |
| `xlsx-writer` | `390715e` | `7b0ccc6` | 25/25 | Claude Code |
| `seance-ui` | `fb4d153` | `1078cc1` | 42/45 | Claude Code |
| `wk3-dbf-readers` | `62cd9f7` | `2ca3235` | 16/16 | Claude Code |
| `macro-translator` | `194fba2` | `c9da78a` | 14/14 | Claude Code |
| `lotus-oracle-mcp` | `496bc18` | `7197bb6` | 7/7 | Claude Code |
| `wk3-formulas` | `6f6b4bb` | `48212fd` (7 minutes before the spec was committed) | 15/16 | Claude Code |
| `seance-visuals` | `8598994` | `1214ed9` | 7/7 | Claude Code |
| `approve-fix` | `1b135aa` | `8533963` (written while kiro-cli was still writing this spec, committed 7 minutes before it) | 10/19 | Claude Code |
| `floppy-boot` | `1b135aa` | `4697283` | 12/20 | Claude Code |
| `text-results` | `014c4ca` | `014c4ca` (spec, tests and code in one commit) | 7/7 | **Kiro** |
| `dead-cell` | `8584e9c` | `8584e9c` (spec, tests and code in one commit) | 8/8 | **Kiro** |
| `cross-sheet` | `6f9a327` | `6f9a327` (spec, tests and code in one commit) | 8/8 | **Kiro** |
| `report-tab` | `3e32335` | `3e32335` (spec, tests and code in one commit) | 8/8 | **Kiro** |
| `menu-tree` | `d2c37f6` | `d2c37f6` (spec, tests and code in one commit) | 3/7 (the rest pass but are not ticked yet) | **Kiro** |
| `hard-typed-totals` | `8dc77e9` | `8dc77e9` (spec, tests and code in one commit) | 9/9 | **Kiro** |
| `column-widths` | `521a2a0` | `521a2a0` (spec, tests and code in one commit) | 6/6 | **Kiro** |
| `what-if-typed-totals` | `8b8e037` | `8b8e037` (spec, tests and code in one commit) | 0/4 (its typecheck was refused; the tests pass) | **Kiro** |

In all: 22 specs; Kiro built 8 features (the last four, the Release 2 menu tree in `d2c37f6`, hard-typed totals in `8dc77e9`, stored column widths in `521a2a0` and the What-if in `8b8e037`, from short prompts with its own spec), Claude Code built 14 (the open tasks of `seance-ui`, `approve-fix` and `floppy-boot` are gaps Kiro itself listed when it reconciled those specs with the code, such as markup tests).

**Who built what, in lines.** Counted with `git blame` on the files as they are now: a line counts for Kiro when it was last changed in a commit that holds a Kiro build run (`014c4ca`, `8584e9c`, `6f9a327`, `3e32335`, `621a6f6`, `d2c37f6`, `8dc77e9`, `521a2a0`, `8b8e037`). Lines Kiro wrote that were edited later count for Claude Code, so this slightly undercounts Kiro.

| Part | Lines now | Kiro | Claude Code |
| --- | ---: | ---: | ---: |
| `.kiro/` (specs, steering, hooks, agent) | 7,891 | 7,891 (100%) | 0 |
| **Code and tests** (`src`, `tests`, `e2e`, `mcp`, `scripts`) | **44,445** | **7,348 (16.5%)** | **37,097** |

The README, the Devpost text, the demo script and the images were written by Claude Code. Every `.kiro/` file was written with kiro-cli (for the specs of Nov 14 to 27 without a transcript, see above); ticking a task box is the one hand edit allowed there.

- **Steering.** `product.md`, `tech.md`, `structure.md` and `ai-boundaries.md` are always included; `ai-boundaries.md` holds the rule that the model never computes, rounds or edits a number. `lotus-format.md` (record and token notes) is included for parser, formula, MCP, test and fixture files, and `design.md` for the UI.
- **MCP.** `.kiro/settings/mcp.json` starts the project's own server, lotus-oracle, so Kiro checks a change against the real files instead of reasoning about it. In [`mcp-lotus-oracle.txt`](docs/kiro-runs/mcp-lotus-oracle.txt) Kiro calls `verify_file`, `opcode_lookup` and `diff_workbooks` and quotes the numbers they return.

### The four IDE hooks

Four agent hooks in `.kiro/hooks/`, made with kiro-cli. Each runs one `bun run` script, which you can also run by hand:

- `parser-differential-tests.kiro.hook`: when a file under `src/parser/` is saved, `bun run check:diff` runs the differential tests in `tests/differential`.
- `fixture-manifest-check.kiro.hook`: when a file is created under `fixtures/`, `bun run check:manifest` checks that every WK1, WKS, WK3 and DBF file is listed in `fixtures/manifest.json` with matching sha256 and counts and a `LICENSE.txt` next to it, and that the generated fixtures still match their generator.
- `opcode-coverage-check.kiro.hook`: when a file under `src/formula/` or `src/verify/` is saved, `bun run check:opcodes` checks that every opcode in the table decodes and translates to Excel (only `@ERR` has no Excel form), that no translator rule names a function the table lacks, that the evaluator covers exactly the table's functions, and that the WK3 table has the WK1 functions with the same numbers and marks confirmed only the tokens a real WK3 file shows.
- `fixture-pii-scan.kiro.hook`: when a file under `fixtures/` is saved, `bun run check:pii` scans every fixture for personal data, with a reviewed allowlist.

`tests/unit/kiro/hooks.test.ts` checks that every hook parses and only runs scripts that `package.json` has.

## lotus-oracle MCP server

A small stdio MCP server (`mcp/lotus-oracle/server.ts`) for developer tools. Its three tools are thin wrappers over `src/`: they parse, decode and verify with the same code as the app, call no model and make no network request. They read the files you name and never write.

- `opcode_lookup { opcode }`: a WK1/WKS formula opcode (`80` or `"0x50"`) from the opcode table: kind, name or operator, arity, `confirmed` or `candidate`, and the source. An opcode not in the table is an error result that says cells using it stay unverifiable.
- `verify_file { path }`: parses a WK1, WKS, WK3 or DBF file and recalculates its formulas. Per sheet the matched, mismatched and unverifiable counts; per formula cell the status, reason, Excel and Lotus formula, stored and recalculated value; and the parser diagnostics. Example: `{ "path": "fixtures/libreoffice-wks-functions/gnome647171-1.wks" }` gives 3 matched and 1 unverifiable of 4.
- `diff_workbooks { left, right }`: compares two files sheet by sheet (paired by position) and lists the cells only in one and the cells whose kind, value, label, stored result or Excel formula changed.

A missing, unreadable or larger than 32 MiB file, or one that is not a Lotus or dBase file, gives an error result, and the server keeps running. Only JSON-RPC goes to stdout; logs go to stderr.

Run it with `bun run oracle:mcp` (or `bun mcp/lotus-oracle/server.ts`). Kiro picks it up from `.kiro/settings/mcp.json`, which starts `bun mcp/lotus-oracle/server.ts` from the project root; give an absolute path there if your Kiro starts elsewhere. The integration test `tests/unit/mcp/lotus-oracle.test.ts` spawns the server through the SDK's stdio client and calls every tool.

## What is built


**Readers.** `src/parser` has `parseWk1` (WK1 and WKS), `parseWk3`, `parseDbf` and `parseWorkbook`, which picks the reader from the bytes, never the file name. The WK3 record layouts were read from two independent open-source readers (LibreOffice and Gnumeric). The BOF version word and the sheet-name record rest on LibreOffice alone. Sources, line by line, are in `.kiro/specs/wk3-dbf-readers/evidence.md`. `PEYTREND.WK3` (openpreserve format corpus, CC0) has no formulas; the two NOAA files have 683.

**Formulas and verification.** `src/formula` decodes the RPN tokens of a WK1/WKS formula, and of a WK3 formula with the Release 3 token table (`src/formula/opcodes-wk3.ts`, read from LibreOffice's `lotform.cxx` and Gnumeric's `lotus-formula.c`), and prints an Excel formula. `src/verify` recalculates the sheet with its own deterministic engine (cycle detection, the documented tolerance in one file) and classifies every formula cell as matched, mismatched or unverifiable with a reason. The stored values are the oracle and are never changed. A WK3 workbook gets one result per sheet. A WK3 formula is recalculated and compared like a WK1 one, also when it reads another sheet of the workbook (one dependency order across sheets, with cycle detection); a reference to a sheet the workbook lacks is unverifiable with the reason `wk3-formula-not-decoded`, and named-range and error-reference tokens stop decoding with a reason, never a guessed match.

**XLSX and report.** `src/xlsx` writes each formula with the number the file remembered, never the recalculated one, and the same input gives byte-identical output. Only `src/xlsx/exceljs-adapter.ts` imports exceljs. `src/report` builds the provenance report as JSON and as a self-contained HTML page. A WK3 workbook gets one worksheet per sheet. A DBF table is written as read: field names in row 1, deleted records left out. The writer and the report page also run in Chromium with no network request.

**Browser app** (`bun run build`, then `bun run preview`). The Summon view takes one file, several files or a whole folder (dropped, or chosen with "Choose file" and "Choose folder"), or a sample. The one primary action, "Open the 1991 file", raises the NOAA file `m21tab.wk3` and opens it on V44, the one real formula that disagrees, with the reason in the cell drawer; "Summon the sample" and "Open a 1990s jobs budget" sit under it. Parsing, verification and hashing run in a Web Worker. The Sheet view shows the percentage verified, the matched, mismatched and unverifiable counts with a proof bar, the grid with a status on every formula cell (a status list on phones), filters by status, and a cell drawer with both formulas and both values. A WK3 workbook gets one tab per sheet. A DBF table, or a worksheet saved as values only, shows "No formulas" and the number of values as read. A label runs on over the empty cells to its right, as 1-2-3 showed it. The app downloads the XLSX and the report as HTML or JSON. A batch gets a file list at the left.

Measured in the Playwright tests: the sample shows 160 matched, 0 mismatched, 0 unverifiable, 100.0% verified. Every request in a full session is a GET for the page or a file under `/assets/`, and a fetch to another origin is blocked by the page's Content-Security-Policy. axe finds no violation on any view. The longest main-thread task while a generated 5,000-formula sheet is raised was 94.0 ms and 105.0 ms in two full runs of the suite (limit 200 ms). A full 8,192-row by 256-column sheet keeps fewer than 2,000 grid cells in the page.

**Macros.** For a WK1 or WKS file, `src/macro` reads the range names (NAME records), finds the macros (a name of a backslash and one letter, such as `\0` or `\P`, plus unnamed blocks of labels that start with `{` or `/`), and splits each one into steps: brace keys such as `{GOTO}A1~` ("Go to A1") and `{CALC}` ("Press Calc (F9)"), Enter (`~`) and typed text. A slash command walks the 1-2-3 menu tree (`src/macro/menu.ts`, built by Kiro from the Release 1A manual's command trees, checked against the Release 2 quick reference and the Release 2.3 macros guide, each entry cited): `/PPRA1..D8~GQ` reads Print > Printer > Range, type "A1..D8", Enter, Print > Printer > Go, Print > Printer > Quit. A key the sourced tree does not hold still shows as "Unknown menu key".

Each macro, and each formula opcode the engine does not know, becomes an item in the approval queue of the Macros step (the tab next to Sheet). You approve or reject it with the buttons or, while the list has focus, with A, R and Z to undo. Macros are never run. Approving records your decision in the JSON and HTML reports and changes no cell, total or XLSX byte. An approved unknown opcode stays unverifiable.

A model only explains. The app first looks up a recorded explanation, then asks Ollama on `http://localhost:11434` if it is running (optional; a page not served from localhost needs `OLLAMA_ORIGINS` set to its origin), and otherwise says "Explanation unavailable: the local model is not running. The steps above are complete." The request holds the macro text and step labels or the opcode, never a cell value. `fixtures/macros/macros.wk1` has two named macros (`\0`, `\P`), one unnamed block and one unknown opcode on A10, so its queue shows four waiting items. Its `recorded-explanations.json` is text written by hand to stand in for a model and is shown as "recorded fixture". On the real fixtures the reader finds 9 range names in `KSBASE.WK1` and no macro in any of them.

**Limits**, as the app says them: "This version reads WK1, WKS and WK3 worksheets and dBase tables. WK3 formulas are checked across the sheets of the workbook; a formula that reads another file keeps its stored result. Macros in WK1 and WKS files are listed as steps for you to approve. They are never run, and macros in WK3 files are not read yet." A summon takes at most 500 files of at most 32 MiB each. Approval and repair decisions last until the page is closed (the Report tab and the downloads carry them out).

The sample behind "Summon the sample" is `fixtures/ksbase/KSBASE.WK1`, a real Lotus 1-2-3 WK1 file from openpreserve/format-corpus by Johan van der Knijff, CC0-1.0. Its source and license are in `fixtures/ksbase/LICENSE.txt`.

**Repairs.** `src/verify/repair.ts` proposes a repair only for a mismatched formula with exactly one empty input that it reads once, through `+ - * /`, unary minus and parentheses. It solves for that input by undoing each operation, recalculates the sheet with the input restored, and proposes nothing unless the formula then matches within the one tolerance and no other formula changes its status. Decisions are an append-only log per file (approve, reject, undo). The XLSX writes an approved input with a note that it was back-solved and approved; the reports add a `repairs` section with the log and the after-repair counts. Repaired cells are never counted as matched.

**Floppy boot.** `src/ui/components/BootOverlay.tsx` and `FloppyDrive.tsx` (original inline SVG, no maker's name or trade dress), timed by `src/ui/model/boot.ts`: insert 700 ms, text screen 500 ms, rise 1,800 ms, count 900 ms. A mismatched cell rises last, so the boot ends on the finding. It is a labelled modal dialog with Skip focused; the page behind it is inert. It changes no value: every number on it is stored in the file or an engine total.

## Settings

The app stores nothing. It reads one optional setting: `localStorage["lazarus:floppy-boot"] = "off"` turns the floppy boot off (the Playwright suite sets it, and `e2e/seance-floppy-boot.spec.ts` clears it).

## Quick start without Docker

Requires [bun](https://bun.sh) and Node (tested with bun 1.4.2 and Node 24; Vitest and Playwright start under Node).

```sh
git clone https://github.com/chrisbuildsonline/lazarus-1-2-3.git
cd lazarus-1-2-3
bun install
bun run lazarus fixtures --verify          # inventory and verify every fixture
bun run lazarus fixtures/ksbase/KSBASE.WK1 --xlsx ksbase.xlsx --report ksbase.html
bun run build && bun run preview           # the browser app on http://localhost:4173 (relative paths: dist/ also serves from a sub-path)
```

To run the checks: `bun run typecheck`, `bun run test`, and for the browser tests `bunx playwright install chromium` once, then `CI=1 bun run e2e`.

## Run in Docker

The app, with nothing to install but Docker and no key or account:

```sh
docker build -t lazarus . && docker run --rm -p 4173:4173 lazarus
```

Open http://localhost:4173 and press "Open the 1991 file", or "Summon the sample" (the bundled `KSBASE.WK1`), or drop in any file from `fixtures/`. The default (last) target of the `Dockerfile`, `app`, runs `bun run build` and then `bun run preview`, which serves `dist/` on `0.0.0.0` at `$PORT` (4173 unless set; the port is strict, so a taken port is an error instead of another port). `bun run docker:app` runs the same two commands.

To run the checks in Docker:

- `docker build --target test -t lazarus-1-2-3:test . && docker run --rm lazarus-1-2-3:test` (`bun run docker:test`) builds the `test` target (Node 24 slim with bun 1.4.2, user `node`) and runs `bun run typecheck && bun run test` in it.
- `docker build --target e2e -t lazarus-1-2-3:e2e . && docker run --rm --ipc=host lazarus-1-2-3:e2e` (`bun run docker:e2e`) builds the `e2e` target (Microsoft's Playwright 1.65.1 image, which has Chromium, user `pwuser`) and runs `bun run e2e` with `CI=1`, so Playwright builds and serves its own preview inside the container.
- To run the Playwright suite against a running app container instead, give its URL: `BASE_URL=http://localhost:4173 CI=1 bunx playwright test e2e/seance-sample.spec.ts`.

Every image installs from `bun.lock` with `bun install --frozen-lockfile` and runs as a non-root user, because the CLI and MCP tests make a file unreadable with `chmod 000` and expect an error, which root would not get. `tests/unit/docker/dockerfile.test.ts` checks that the targets exist, that the last one builds and serves the app on port 4173, that all run as a non-root user, that the test targets set `CI=1`, that the Playwright image matches the installed `@playwright/test`, and that these commands match `package.json`.

## Tests

2,362 unit, property and differential tests in 213 files (`bun run test`) and 144 Playwright tests in 31 files (`CI=1 bun run e2e`), all passing, plus a clean `bun run typecheck`. The unit suite and the typecheck also pass inside the Docker `test` image.

- Unit tests mirror `src/` under `tests/unit`.
- Differential tests (`tests/differential`) compare the recalculated value with the cached value of every fixture, and round-trip the XLSX.
- Property tests (`tests/property`, fast-check) check that the readers, the formula translator, the verifier, the XLSX writer and the macro reader never throw on arbitrary or mutated bytes.
- The Playwright specs in `e2e/` drive the built app in Chromium, run axe, check the request log and take the screenshots in `e2e/screenshots`. `docs/demo-script.md` is the demo, and `e2e/demo-script.spec.ts` runs its scenes.

## Stack

- TypeScript (strict), React 19 and Vite 8. The app runs fully in the browser. There is no backend: `bun run build` writes static files to `dist/`.
- Web Workers for parsing, verification and hashing.
- exceljs 4.4.0 for XLSX output, behind one adapter file.
- Vitest with fast-check, Playwright with @axe-core/playwright.
- A small stdio MCP server, lotus-oracle, on `@modelcontextprotocol/sdk`, run with bun.
- Optional: a local model (Ollama on localhost:11434, or a recorded fixture), used only to explain macros and unknown opcodes, behind the approval queue.
- A Docker image that serves the app, and two more for the checks.
- The look borrows from Magic UI (BorderBeam, ShimmerButton, RetroGrid, MagicCard, BlurFade), ported to plain CSS on the app's tokens: no Tailwind, no runtime animation library.

## Scripts

Run with `bun run <script>`:

- `dev`: Vite dev server
- `build`: production build into `dist/`
- `preview`: serve the production build on `0.0.0.0`, port `$PORT` (default 4173)
- `typecheck`: `tsc --noEmit` (strict)
- `test`: Vitest, whole suite under `tests/`
- `test:watch`: Vitest in watch mode
- `e2e`: Playwright specs under `e2e/` (builds and previews the app)
- `oracle` / `oracle:mcp`: start the lotus-oracle MCP server on stdio (see below)
- `lazarus <path> [--json] [--verify]`: inventory a file or folder, one line per file with path, format (wk1, wks, wk3, dbf or unknown), size and sha256. With `--verify` it also parses each WK1, WKS, WK3 and DBF file, recalculates its formulas and adds the matched, mismatched and unverifiable counts (stored values are never changed). Example: `bun run lazarus fixtures --verify`
- `lazarus <file> [--xlsx <out.xlsx>] [--report <out.json|out.html>]`: for one WK1, WKS, WK3 or DBF file, write the XLSX workbook and/or the provenance report (JSON or a self-contained HTML page, chosen by the extension). Both outputs are built in memory and written only when all succeed. An unreadable input, or one that is not a Lotus worksheet or dBase table, exits 1; a bad flag, a missing path, a folder, or an output that is the input exits 2. Example: `bun run lazarus fixtures/ksbase/KSBASE.WK1 --xlsx /tmp/ksbase.xlsx --report /tmp/ksbase.html`
- `verify:golden`: regenerate `tests/differential/verify/golden.json`, the measured verification counts of the real fixtures (keeps the human-written findings)
- `gen:fixtures`: regenerate the synthetic fixtures
- `check:diff`, `check:manifest`, `check:opcodes`, `check:pii`: run one slice of the test suite each (see Kiro hooks below)
- `docker:app`: build the Docker image and serve the app on port 4173
- `docker:test`, `docker:e2e`: run the checks in Docker (see below)

## Pre-existing work and sources

This repo was started on 2026-11-14, inside the submission period. No code predates it besides open-source dependencies. The WK3 token tables were read from LibreOffice's and Gnumeric's Lotus import filters (cited in `.kiro/specs/wk3-formulas/evidence.md`). Every fixture has a `LICENSE.txt` with its source and licence.

## License

MIT, see LICENSE.

Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated with or endorsed by IBM. All art in the app and the images is original.
