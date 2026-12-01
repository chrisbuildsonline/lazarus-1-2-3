# Demo script (under 3 minutes)

Every scene below is something the app does today on the files in `fixtures/`. Scenes 1 to 7 are run in that order by `e2e/demo-script.spec.ts`, which reads its expected numbers from `tests/differential/verify/golden.json`, `fixtures/manifest.json` and the verification engine run on the fixture itself. If the app and this script drift apart, that test fails.

Open https://chrisbuildsonline.github.io/lazarus-1-2-3/, or run the app with `bun run build && bun run preview`, or in Docker with `docker build -t lazarus . && docker run --rm -p 4173:4173 lazarus`, and open http://localhost:4173.

**0:00-0:10. Scene 1: the finding.** The first screen says, in large type: "This 1991 file remembers a number its own inputs can't produce." Over it: "For auditors, archivists and executors". Nothing is uploaded: files are read in the browser.
> You inherit a box of old spreadsheets. Before you trust one, you want to know whether its numbers still add up.

**0:10-0:35. Scene 2: the file boots, and one cell won't.** Press "Open the 1991 file". `fixtures/noaa-ala-wai-m21/m21tab.wk3`, a real Lotus 1-2-3 Release 3 worksheet of a sediment core from the Ala Wai Canal (NOAA, 1991, public domain), boots in under 4 seconds: a disk slides into a beige drive, a text-mode screen shows the stored cells, and the formulas rise. Seven turn green. V44 rises last and turns red, and the screen says "V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it." The sheet opens filtered to Mismatched: 7 matched, 1 mismatched, V44 red, its drawer open. Remembered `0.012281069011234387`, raised `ERR`, and under "Why": the formula `L44/C44` gives ERR because the file no longer holds C44.
> LibreOffice will open this file and show you 0.0122. It won't tell you that no input left in the file can produce it. Lazarus 1-2-3 recalculates every formula and shows you this one in red, with the reason.

**0:35-1:00. Scene 3: approve the fix.** Under "Why", the card "Proposed repair": Restore C44 = 14.331, `C44 = L44 / V44 = 0.176 / 0.012281069011234387`, then Approve repair and Reject, then how it was worked out (by undoing the formula's arithmetic), C45 13.158 and C46 14.688 in the same column, and a caveat that the match is built in, so it does not prove the cell ever held that value. Press "Approve repair". V44 turns green with a check mark, marked Repaired, never Matched; the drawer now reads "Raised, with C44 restored" and tells the as-found story in green. Under the totals: 87.5% stays as found, with "100.0% after repair" next to it, a hatched green segment in the proof bar, and "1 repaired by you. After repair: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable."
> No model, no guess. The engine proposes the one number that explains it, shows its arithmetic, and a person decides. The file as found is never changed.

**1:00-1:20. Scene 4: the proof.** Back on the first screen, press "Summon the sample". `KSBASE.WK1`, a real soil survey (openpreserve format corpus, CC0), shows 100.0% verified: 160 matched, 0 mismatched, 0 unverifiable. Click O3: the Lotus formula next to the Excel one, and the value the file remembers next to the value raised, both `0.25153768659966846`.
> Every one of the 160 formulas is rebuilt from the bytes and recalculated by deterministic code.

**1:20-1:35. Scene 5: text results and a 1990s budget.** Drop `fixtures/libreoffice-wks-functions/gnome647171-1.wks`: 4 of 4 matched, including A5, an `@IF` that returns text, compared with the text "Even" the file stored. Then "Open a 1990s jobs budget": the U.S. Department of Labor's job-training budget, FY 1984 to 1999, 246 of 246 formulas matched, most of them @SUM totals.
> The text-result reader was built by Kiro, end to end, from its own spec.

**1:35-1:55. Scene 6: macros.** Drop `fixtures/macros/macros.wk1` (synthetic). The Macros tab shows 4 items waiting. The first macro reads as steps, starting with "Go to A1", next to an explanation labelled "recorded fixture". Press Approve: "3 waiting · 1 approved". Back on the Sheet tab nothing has changed.
> Macros are never run. They become plain steps a person approves or rejects.

**1:55-2:10. Scene 7: downloads.** Press "Download XLSX" and "Download report (HTML)". The workbook keeps every formula with the value the file remembered. The report lists what was proven and what was not, with the file's SHA-256 and the decisions.
> You leave with a modern workbook and a record you can hand to someone else.

**2:10-2:45. Scene 8: Kiro (outside the app, about 30 seconds).** Three cuts, each from a real run in `docs/kiro-runs/`:
1. A hook firing: save `src/verify/repair.ts` in the Kiro IDE; the "Opcode coverage check" hook (`.kiro/hooks/opcode-coverage-check.kiro.hook`) runs `bun run check:opcodes` and its 16 tests pass (`hook-opcode-coverage.txt`).
2. An MCP tool call: `kiro-cli chat --agent lazarus` asks for the NOAA file; Kiro calls `@lotus-oracle/verify_file`, `opcode_lookup` and `diff_workbooks`, and quotes V44's stored 0.012281069011234387 and recalculated ERR from the tool (`mcp-lotus-oracle.txt`).
3. Kiro building: the run that wrote `.kiro/specs/text-results/`, then the tests and the parser change, ending on gnome647171-1.wks going from 3 to 4 of 4 matched (`kiro-builds-text-results.txt`).
> Kiro wrote the spec for every feature, checks the real files through our own MCP server, and built one feature end to end. Steering keeps every model away from the arithmetic. Lazarus 1-2-3: dead files, living proof.
