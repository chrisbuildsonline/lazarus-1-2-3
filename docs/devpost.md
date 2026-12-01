# Devpost write-up

The text for the Devpost form. Every number here was measured with `bun run lazarus fixtures --verify` and is the same as in the README ("Measured on the fixture corpus"). `tests/unit/docs/placeholders.test.ts` fails if a fill-in placeholder is left in this file or any other write-up.

**This 1991 file remembers a number its own inputs can't produce.**
When a 1990s spreadsheet is silently wrong, someone pays: heirs divide an estate on its totals, an auditor signs off its figures, a grant review cites its results.
Lazarus 1-2-3 opens those Lotus 1-2-3 files in your browser and proves, formula by formula, whether each one still gives the number the file remembers, for the auditor, archivist or executor who has to trust it.

Try it: https://chrisbuildsonline.github.io/lazarus-1-2-3/ (press "Open the 1991 file"). Code: https://github.com/chrisbuildsonline/lazarus-1-2-3

## Inspiration

From the mid 1980s to the mid 1990s, Lotus 1-2-3 was where accountants, clerks, small governments and scientists kept their numbers, and those files still sit on floppies, old file servers and in executors' boxes. Opening them is not the hard part: LibreOffice reads WK1 and WK3, and older Excel converters did too. The hard part is knowing whether what you see is right. A converter shows the numbers; it does not tell you whether each formula still produces the number on the page. When the file is evidence in an estate, an audit or a grant review, silently wrong is worse than unreadable. We wanted a resurrection you can prove.

## What it does

- **Opens with the finding.** "Open the 1991 file" boots a real NOAA sediment-core worksheet from 1991 (Ala Wai Canal, Honolulu, public domain). A disk slides into a drive, the stored cells come up on a text screen with column C beside V, and C44 shows as a flickering dashed ghost: the file lost it. Each formula rises as it is re-derived. Seven turn green. V44 turns red last: it divides by C44, so its own inputs can't produce the 0.0122 it remembers. Under 4 seconds; Skip and Escape end it; reduced motion gets one still frame.
- **Proves every formula.** It parses WK1, WKS and WK3 worksheets and dBase tables from the bytes, rebuilds each formula for Excel, recalculates the sheet with its own engine and compares every result with the stored value. Each formula cell is matched, mismatched or unverifiable, with a reason.
- **Proposes a fix, and a person decides.** For V44 the engine works out the one value of C44 that gives back what the file remembers (C44 = L44 / V44 = 0.176 / 0.012281069011234387 = 14.331) by undoing the formula's arithmetic. No model, no guess; it checks that no other cell changes and shows the neighbours in the column (13.158, 14.688). The card says plainly that the match is built in, so it does not prove the cell ever held that value.
- **The dead cell comes back.** Approve, and 14.331 rises into C44 (pinned beside V44 in the grid) and the ghost turns solid green. V44 turns green as Repaired (never "Matched"), the proof bar gets a repaired segment, and 87.5% reads "100.0% after repair". The as-found figures never change.
- **Leaves you with proof.** An XLSX with each formula and the value the file remembered (the restored C44 carries a note), and a provenance report in HTML or JSON with the file's SHA-256, every status and reason, and an audit log of every approve, reject and undo.
- **Real files with stakes.** Besides the NOAA file: a 1980s soil survey (160 of 160 formulas proven), the U.S. Department of Labor's job-training budget for FY 1984 to 1999 (246 formulas, most of them @SUM totals of Job Corps, summer jobs and disaster job training, all proven), and OMB's deficit table from a February 1993 federal diskette, which holds values only and is shown as read.
- **Macros are listed, never run.** Brace keystrokes and slash commands become plain steps that a person approves or rejects. A model only explains them in words (a recorded explanation, or a local Ollama if running) and never sees a cell value.
- **Private by construction.** Everything runs in the browser; the file never leaves your machine, and the page's Content-Security-Policy blocks any other origin.

Measured on the corpus of 19 files (10 real files from public sources, 9 synthetic test files): 7,992 cells and 1,134 formulas; 1,131 matched, 1 mismatched, 2 unverifiable. The six real Lotus files with formulas hold 1,103 of them: 1,102 recalculate to the number or text the file stored, and the one that does not is V44.

## How we built it

A TypeScript parser reads the WK1/WKS and WK3 records and DBF tables, choosing the reader from the bytes. A formula module decodes the Lotus RPN tokens (the Release 3 table read from LibreOffice's and Gnumeric's Lotus filters) and prints an Excel formula. A small deterministic engine recalculates the sheet only to verify it, with cycle detection and one documented tolerance. The repair module inverts + - * / along the path to the one empty input and re-runs the engine to check. An XLSX writer keeps the remembered values, and a report module writes the provenance report. The React app runs parsing, verification and hashing in a Web Worker. A small MCP server, lotus-oracle, gives Kiro the same parser and engine.

## How we used Kiro, and who built what

Two tools built Lazarus 1-2-3, and we want the split to be plain:

- **Kiro (kiro-cli) wrote all 17 specs and everything in `.kiro/`, and built 3 of the 17 features end to end**: spec, failing tests, code, and the checks, with the unedited transcripts in `docs/kiro-runs/` (https://github.com/chrisbuildsonline/lazarus-1-2-3/tree/main/docs/kiro-runs).
  - *The dead cell comes back* (`kiro-builds-dead-cell.txt`): C44 as a ghost on the boot screen and pinned beside V44 in the grid, solid green after Approve; Kiro also fixed three boot bugs a reviewer had found. 8 tasks, 54 tool calls.
  - *Cross-sheet WK3 references* (`kiro-builds-cross-sheet.txt`): decoded, printed, recalculated across sheets with cycle detection, written to the XLSX. 8 tasks, 50 tool calls.
  - *Text results* (`kiro-builds-text-results.txt`): the parser keeps the text a formula stored and the verifier compares it; the last unverifiable real formula now matches. 7 tasks, 49 tool calls.
- **Claude Code built the other 14 features** against Kiro's specs, test first: the parsers, the formula translator, the verification engine, the XLSX writer and report, the app, the macro queue, the MCP server, the repair and the floppy boot. It also ran the gates, reviewed Kiro's changes, wrote the docs and made the images.
- After features were built, Kiro read the code and brought its specs back in line (`spec-reconcile-*.txt`); in one of those runs it caught a real bug in the HTML report, which was then fixed.

The rest of the Kiro setup:
- **MCP on the real files.** `.kiro/settings/mcp.json` starts our own server, lotus-oracle. In `docs/kiro-runs/mcp-lotus-oracle.txt` Kiro calls `verify_file` on the NOAA file, `opcode_lookup` and `diff_workbooks`, and quotes V44's stored 0.012281069011234387 and recalculated ERR from the tool instead of doing arithmetic.
- **Steering.** `ai-boundaries.md` (always included) says the model never computes, rounds or edits a number; `lotus-format.md` applies to parser, formula and fixture files; `design.md` to the UI.
- **Hooks.** Four IDE agent hooks run the differential tests, opcode coverage, fixture manifest and personal-data scan when those files change; their commands, run by hand, are in `docs/kiro-runs/hook-*.txt`.
- **A custom CLI agent.** `.kiro/agents/lazarus.json` bundles the MCP server, steering and a postToolUse hook that checks the fixture manifest after every write. Its agentSpawn hook did not reach the model in non-interactive runs; the agent said so plainly instead of inventing numbers.
- **Property-based testing.** fast-check suites throw arbitrary and mutated bytes at every reader, the translator, the verifier, the repair module, cross-sheet decoding and the XLSX writer.

## Challenges

The format is old but not simple: compact token streams, Lotus's own date serials (including 1900-02-29, a day that never existed), and text results kept in records of their own. Finding real files we may share was the second challenge: every file in the corpus has a clear licence (CC0, U.S. government work, MPL-2.0 or MIT) and a `LICENSE.txt`. The third was keeping the model away from the arithmetic, so every number on screen comes from code.

## Accomplishments

Correctness is a visible feature, not a claim. 1,102 of the 1,103 formulas in the real Lotus files recalculate to what the file stored, and the one that does not is shown red with its cause, a proposed repair and a human decision, never painted green. The app needs no account, no upload and no key. The checks are 2,302 unit, property and differential tests and a Playwright suite that also runs the demo, scene by scene.

## What we learned

Fence the model in: let it read and explain, and let deterministic code decide what is true. Specs suit binary formats well, because acceptance criteria written per record and per opcode become tests almost one to one. And Kiro is at its best on a well-specified, well-tested codebase: given the steering and a failing-test-first brief, it built a parser feature end to end.

## What's next

Reading the text results of WK3 formulas, the Release 2 menu tree for slash commands, Quattro Pro and Symphony readers, and a signed provenance report for a whole folder.

---

Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated with or endorsed by IBM.
