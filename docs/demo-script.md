# Demo script (under 3 minutes)

Every app scene below is something the app does today on the files in `fixtures/`. `e2e/demo-script.spec.ts` runs the app scenes in this order, reading its expected numbers from `tests/differential/verify/golden.json`, `fixtures/manifest.json` and the engine run on each fixture, so the script cannot promise what the app does not do. The Kiro scene is recorded by the person in the Kiro IDE and in a terminal; the transcripts of the same runs are in `docs/kiro-runs/`.

Open https://chrisbuildsonline.github.io/lazarus-1-2-3/, or run `bun run build && bun run preview`, or in Docker `docker build -t lazarus . && docker run --rm -p 4173:4173 lazarus`, and open http://localhost:4173.

Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated. Keep their logos and screens out of the video.

**0:00-0:05. Hook.** The first screen, in large type: "This 1991 file remembers a number its own inputs can't produce."
> Voiceover: An executor settling an estate. An auditor signing off a grant. They open a 1990s spreadsheet, and one number is quietly wrong.

**0:05-0:35. The 1991 file boots, and one cell won't.** Press "Open the 1991 file" (NOAA sediment core M21, Ala Wai Canal, Honolulu, 1991, public domain). A disk slides into a drive and a text-mode screen shows the stored cells. Column C sits next to V: C44 is a dashed ghost that flickers, the input the file lost. The formulas rise; seven turn green; V44 rises last and turns red. The screen says "V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it." The sheet opens on V44 with C44 pinned next to it, still a ghost, and the drawer says why: `L44/C44` gives ERR because the file no longer holds C44.
> Lazarus 1-2-3 rebuilds every formula and checks it against the number the file remembers. Other tools will open this file. None of them tell you that this number can't be produced.

**0:35-1:05. The dead cell comes back.** In the drawer: "Proposed repair: Restore C44 = 14.331", worked out as `C44 = L44 / V44 = 0.176 / 0.012281069011234387` by undoing the formula's arithmetic, with the neighbours C45 13.158 and C46 14.688, and the caveat that the match is built in, so it proves nothing about what C44 once held. Press "Approve repair". 14.331 rises into C44; the ghost turns solid green. V44 turns green as Repaired, never "Matched". The headline keeps 87.5% as found and adds "100.0% after repair". Download the report: the decision is in its audit log.
> No model and no guess. One number explains the file, the arithmetic is on screen, and a person decides. The file as found is never changed.

**1:05-1:35. Proof at scale, briefly.** "Summon the sample": a 1980s soil survey, 160 of 160 formulas proven. Then "Open a 1990s jobs budget": the U.S. Department of Labor's job-training budget, FY 1984 to 1999, 246 @SUM totals of Job Corps, summer jobs and disaster job training, all proven. Then the Macros tab of the macro sample: four macros listed as steps, never run. Then the XLSX and the report download.
> This is the file where money lives: a federal budget, every total re-derived.

**1:35-2:30. Kiro (recorded by the person).** Three cuts:
1. A hook firing in the Kiro IDE: save `src/verify/repair.ts`; the "Opcode coverage check" hook (`.kiro/hooks/opcode-coverage-check.kiro.hook`) runs `bun run check:opcodes` and its tests pass in the IDE's hook panel.
2. An MCP call: in a terminal, `kiro-cli chat --agent lazarus`, ask about the NOAA file; Kiro calls `@lotus-oracle/verify_file` and quotes V44's stored 0.012281069011234387 and recalculated ERR from the tool (`docs/kiro-runs/mcp-lotus-oracle.txt` is the same run as text).
3. Kiro building: scroll `docs/kiro-runs/kiro-builds-dead-cell.txt` and `kiro-builds-text-results.txt`, where kiro-cli wrote the spec, the tests and the code for the ghost cell and for text results.
> Kiro wrote a spec for every feature, built several of them end to end, and checks the real files through our own MCP server instead of guessing.

**2:30-2:45. End card.** "Lazarus 1-2-3. Dead files, living proof." The URL, and the line "Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated."
