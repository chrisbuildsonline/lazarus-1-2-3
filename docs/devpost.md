# Devpost write-up

The text for the Devpost form. Every number here was measured with `bun run lazarus fixtures --verify` and is the same as in the README ("Measured on the fixture corpus"). `tests/unit/docs/placeholders.test.ts` fails if a fill-in placeholder is left in this file or any other write-up.

**This 1991 number no longer checks out.** Cell V44 of a 1991 NOAA worksheet remembers 0.0122, but the input it was computed from is gone, so its own formula can't give that number today: the stored result is stale.
Lazarus 1-2-3 opens old Lotus 1-2-3 files in the browser and checks every formula against the number the file remembers, so whoever has to rely on such a file (we have executors, auditors and archivists in mind, though we have not tested it with them) can see which figures still stand.

Try it: https://chrisbuildsonline.github.io/lazarus-1-2-3/ (press "Open the 1991 file"). Code: https://github.com/chrisbuildsonline/lazarus-1-2-3

## Inspiration

From the mid 1980s to the mid 1990s, Lotus 1-2-3 was where accountants, clerks, small governments and scientists kept their numbers, and those files still sit on floppies, old file servers and in executors' boxes. Opening them is not the hard part: LibreOffice reads WK1 and WK3 files. The hard part is knowing whether what you see is right. A converter shows the numbers; it does not tell you whether each formula still produces the number on the page. When the file is evidence in an estate, an audit or a grant review, silently wrong is worse than unreadable. We wanted a resurrection you can prove.

## What it does

- **Opens with the finding.** "Open the 1991 file" boots a real NOAA sediment-core worksheet from 1991 (Ala Wai Canal, Honolulu, public domain). A disk slides into a drive, the stored cells come up on a text screen with column C beside V, and C44 shows as a flickering dashed ghost: the file lost it. Each formula rises as it is re-derived. Seven turn green. V44 turns red last: it divides by C44, so its own inputs can't produce the 0.0122 it remembers. V44 turns red first; the count line and the finding follow a third of a second later and stay 1.5 s, then ride into the sheet as a banner over the grid. Under 4 seconds; Skip and Escape end it; reduced motion gets one still frame.
- **Proves every formula.** It parses WK1, WKS and WK3 worksheets and dBase tables from the bytes, rebuilds each formula for Excel, recalculates the sheet with its own engine and compares every result with the stored value. Each formula cell is matched, mismatched or unverifiable, with a reason.
- **Proposes a fix, and a person decides.** For V44 the engine works out the one value of C44 that gives back what the file remembers (C44 = L44 / V44 = 0.176 / 0.012281069011234387 = 14.331) by undoing the formula's arithmetic. No model, no guess; it checks that no other cell changes and shows the neighbours in the column (13.158, 14.688). The card says plainly that the match is built in, so it does not prove the cell ever held that value.
- **The dead cell comes back.** Approve, and 14.331 rises into C44 (pinned beside V44 in the grid) and the ghost turns solid green. V44 turns green as Repaired (never "Matched"), the proof bar gets a repaired segment, and the figure beside 87.5% counts up to "100.0% after repair". The as-found figures never change.
- **Leaves you with proof.** An XLSX with each formula and the value the file remembered (the restored C44 carries a note), and a provenance report in HTML or JSON with the file's SHA-256, every status and reason, and an audit log of every approve, reject and undo. The Report tab shows the same report in the app.
- **Real files with stakes.** Besides the NOAA file: a 1980s soil survey (160 of 160 formulas proven), the U.S. Department of Labor's job-training budget for FY 1984 to 1999 (246 formulas, most of them @SUM totals of Job Corps, summer jobs and disaster job training, all proven; it opens on its first @SUM total), and OMB's deficit table from a February 1993 federal diskette, which holds values only and is shown as read.
- **Macros are listed, never run.** Brace keystrokes and slash commands become plain steps that a person approves or rejects. A model only explains them in words (a recorded explanation, or a local Ollama if running) and never sees a cell value.
- **Private by construction.** Everything runs in the browser; the file never leaves your machine, and the page's Content-Security-Policy blocks any other origin.

Measured on the corpus of 20 files (11 real files from public sources, 9 synthetic test files): 8,322 cells and 1,266 formulas; 1,263 matched, 1 mismatched, 2 unverifiable. The seven real Lotus files with formulas hold 1,235 of them: 1,234 recalculate to the number or text the file stored, and the one that does not is V44. We went looking for a second real mismatch in money files: 101 archived Labor Department budget files with 6,852 formulas had none (0 mismatched, 9 unverifiable), so we claim only the one. The same search found two hard-typed totals, both in `02DW.WK1`: numbers typed beside `@SUM` totals that still agree today, which is a risk to flag, not an error.

## How we built it

A TypeScript parser reads the WK1/WKS and WK3 records and DBF tables, choosing the reader from the bytes. A formula module decodes the Lotus RPN tokens (the Release 3 table read from LibreOffice's and Gnumeric's Lotus filters) and prints an Excel formula. A small deterministic engine recalculates the sheet only to verify it, with cycle detection and one documented tolerance. The repair module inverts + - * / along the path to the one empty input and re-runs the engine to check. An XLSX writer keeps the remembered values, and a report module writes the provenance report. The React app runs parsing, verification and hashing in a Web Worker. A small MCP server, lotus-oracle, gives Kiro the same parser and engine.

## How we used Kiro, and who built what

Two tools built Lazarus 1-2-3, and we want the split to be plain:

- **Kiro (kiro-cli) wrote the specs and everything in `.kiro/`** (the first 13 specs, Nov 14 to 27, have no transcripts: we kept none before Nov 30, so for those it rests on our word and the commit order), and **built 8 of the 22 features end to end**: spec, failing tests, code, and the checks, with the unedited transcripts in `docs/kiro-runs/` (https://github.com/chrisbuildsonline/lazarus-1-2-3/tree/main/docs/kiro-runs).
  - *The dead cell comes back* (`kiro-builds-dead-cell.txt`): C44 as a ghost on the boot screen and pinned beside V44 in the grid, solid green after Approve; Kiro also fixed three boot bugs a reviewer had found. 8 tasks, 54 tool calls.
  - *Cross-sheet WK3 references* (`kiro-builds-cross-sheet.txt`): decoded, printed, recalculated across sheets with cycle detection, written to the XLSX. 8 tasks, 50 tool calls.
  - *Text results* (`kiro-builds-text-results.txt`): the parser keeps the text a formula stored and the verifier compares it; the last unverifiable real formula now matches. 7 tasks, 49 tool calls.
  - *The Report tab* (`kiro-builds-report-tab.txt`, `kiro-report-tab-finish.txt`), through our custom agent: the provenance report in the app, with a formula table that never wraps a cell. The first run's Playwright command was refused by the allowlist (it typed it with backslashes); a person ran the suite and reported one wrong test, and the second run fixed it and ran Playwright itself. 8 tasks, 115 tool calls.
  - *What-if on the typed totals* (`kiro-builds-what-if.txt`, `8b8e037`): change one state's figure in the browser and watch the sum move while the typed total stays, in red once they disagree; labelled a simulation, it never touches the file. The allowlist refused Kiro's typecheck (a `cd` prefix), so Claude Code ran the checks and placed the panel.
  - *Stored column widths* (`kiro-builds-column-widths.txt`, `521a2a0`): the grid draws each column at the width the file stored (the COLW1 record), so a 2002 state total shows as 1,272,032,000 instead of 1.2720E9. 6 tasks.
  - *Release 2 menu tree* (`d2c37f6`): `/PPR` reads Print > Printer > Range, each entry citing a manual page. *Hard-typed totals* (`8dc77e9`): a typed number beside `@SUM` totals is flagged; over 101 archived Labor Department files it found two, both in `02DW.WK1`. Both from short prompts, with Kiro writing its own spec.
- **Claude Code built the other 14 features** against Kiro's specs, test first: the parsers, the formula translator, the verification engine, the XLSX writer and report, the app, the macro queue, the MCP server, the repair and the floppy boot. It also ran the gates, reviewed Kiro's changes, wrote the docs and made the images.
- **In lines** (`git blame` on the code as it is now): Kiro wrote all of `.kiro/` and 7,348 of the 44,445 lines of code and tests (16.5%); Claude Code wrote the other 37,097, plus the docs and images. The table is in the README.
- After features were built, Kiro read the code and brought its specs back in line (`spec-reconcile-*.txt`); in one of those runs it caught a real bug in the HTML report, which was then fixed.

The rest of the Kiro setup:
- **MCP on the real files.** `.kiro/settings/mcp.json` starts our own server, lotus-oracle. In `docs/kiro-runs/mcp-lotus-oracle.txt` Kiro calls `verify_file` on the NOAA file, `opcode_lookup` and `diff_workbooks`, and quotes V44's stored 0.012281069011234387 and recalculated ERR from the tool instead of doing arithmetic.
- **Steering.** `ai-boundaries.md` (always included) says the model never computes, rounds or edits a number; `lotus-format.md` applies to parser, formula and fixture files; `design.md` to the UI.
- **Which Kiro.** Kiro CLI only (`kiro-cli` 2.33.0, `chat --no-interactive`); the Kiro IDE was not used. **Kiro powers: not used.**
- **Hooks.** The four files in `.kiro/hooks/` are IDE file-save hooks (differential tests, opcode coverage, fixture manifest, personal-data scan). They never fire in the CLI, so their commands were run by hand (`docs/kiro-runs/hook-*.txt`) and in every test gate. The custom CLI agent `.kiro/agents/lazarus.json` has its own hooks: `postToolUse` after each file write and `stop` at the end append a line to `docs/kiro-runs/hook-log.txt` (kiro-cli hides hook output, so the log is the proof). They use git and coreutils only. Its `agentSpawn` hook is configured but never ran in non-interactive mode.
- **Guard rails.** The agent runs only an exact list of commands and cannot write `package.json`, test or build configs, `scripts/`, the fixtures or its own agent file. That is a guard rail, not a sandbox: an agent that writes tests and runs them can run code, so run kiro-cli in a throwaway container for a spec you do not trust.
- **Property-based testing: yes.** 19 fast-check files in `tests/property/`: every reader, the formula decoder, the verifier, cross-sheet decoding, repair proposals, the XLSX writer and the HTML report.

## Challenges

The format is old but not simple: compact token streams, Lotus's own date serials (including 1900-02-29, a day that never existed), and text results kept in records of their own. Finding real files we may share was the second challenge: every file in the corpus has a clear licence (CC0, U.S. government work, MPL-2.0 or MIT) and a `LICENSE.txt`. The third was keeping the model away from the arithmetic, so every number on screen comes from code.

## Accomplishments

Correctness is a visible feature, not a claim. 1,234 of the 1,235 formulas in the seven real Lotus files of the fixture corpus recalculate to what the file stored (the 6,852 formulas of the 101 archived budget files we searched are counted separately: none mismatched), and the one that does not is shown red with its cause, a proposed repair and a human decision, never painted green. The app needs no account, no upload and no key. The checks are 2,362 unit, property and differential tests and 144 Playwright tests, one of which runs the demo script scene by scene (`e2e/demo-script.spec.ts`).

## What we learned

Fence the model in: let it read and explain, and let deterministic code decide what is true. Specs suit binary formats well, because acceptance criteria written per record and per opcode become tests almost one to one. And Kiro is at its best on a well-specified, well-tested codebase: given the steering and a failing-test-first brief, it built a parser feature end to end.

## What's next

Quattro Pro and Symphony readers, cell formats for WK3 files, and a signed provenance report for a whole folder.

---

Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated with or endorsed by IBM.
