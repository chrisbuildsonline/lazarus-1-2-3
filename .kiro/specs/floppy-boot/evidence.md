# Evidence: Floppy boot (F17), the stakes sample

Requirement 25 asks for a third sample on the first screen: a real public-domain Lotus file with a human story. This file records the search, what was found and the two decisions: first `HIST01Z1.WK1` (values only), then `TEPBAH.WK1` (246 formulas). Requirement 29 applies throughout: no synthetic file is offered as a real sample, and every claim below is either something the owner reported or something checked in this repo.

## Who found what

Both searches were done by the owner. The results below are the owner's reports. This pass did not repeat either search and did not re-fetch any page, so candidate URLs that were not saved in the repo are not given. What was read in this pass: `fixtures/omb-deficits-1993/LICENSE.txt`, `fixtures/dol-eta-budget-1999/LICENSE.txt`, `fixtures/manifest.json`, `tests/differential/verify/golden.json`, `src/ui/io/sample.ts` and `src/ui/copy.ts`. No test suite was run.

## Criteria

From requirement 25: a real WKS, WK1 or WK3 file, redistributable (US federal government work, CC0 or public domain), at least one formula (dropped for the first choice, restored for the second), about something that affects people, small enough to load as one asset, no personal data.

## Candidates

| Candidate | Result | Why it was not chosen, or chosen |
| --- | --- | --- |
| U.S. Census Bureau government finance tables (`www2.census.gov/govs/...`) | Real, redistributable, no formulas | Public domain under 17 U.S.C. 105. Already in the repo as `fixtures/census-delaware-1992/92stlde.wk1` (Delaware state and local government revenue and expenditure, 1991-92; source `https://www2.census.gov/govs/local/92stlde.wk1`; 357 cells, 0 formulas). Values only, so it does not meet the formula criterion, and its story is a state's accounts rather than a number a person lives by. |
| CDC, *Health, United States, 1995* tables | Real, has formulas, not usable | The owner found that the formulas use opcodes this reader does not know. Every formula would be unverifiable, which would show nothing about the engine. |
| USDA and EIA pages | None found | No Lotus worksheet that could be fetched and redistributed was found on those sites. |
| archive.org, item `ECONPL_ZIP` | Found one | The February 1993 federal budget diskette; the first choice (below). Values only. |
| U.S. Department of Labor, Employment and Training Administration, `doleta.gov/budget/tepbah.wk1` | Found, chosen | The second and current choice (below): real, public domain, 246 formulas, all exact. |

The owner's list of other Department of Labor files that were looked at before `tepbah.wk1` was not given to this pass, so none is recorded here. Do not read the table as complete for the DOL site.

## Decision 1 (superseded as the sample): `HIST01Z1.WK1`

- What it is: OMB Table 1.1, "Summary of receipts, outlays, and surpluses or deficits(-): 1789-1993 (in millions of dollars)", from the diskette that shipped with President Clinton's economic plan "A Vision of Change for America", issued by the U.S. Department of Commerce in February 1993.
- Source: `https://archive.org/details/ECONPL_ZIP`, path in the item `ECONPL.ZIP`, then `HISTTABS.ZIP`, then `HIST01Z1.WK1`. Licence: US-Government-Work, 17 U.S.C. 105. Retrieved 2026-11-30. sha256 `0e09c620f1c2cdc530b4f3d9e62c62463838c3ae5237ddf12d8e3a023e4fee36`.
- Manifest entry: origin `real`, format `wk1`, 990 cells: 244 labels, 746 numbers, 0 formulas. Expected values: A1 (the title label), D103 = -290160, D104 = -327347.
- Why it was chosen then: no real file with formulas and a human story could be read. The formula criterion was dropped and the app said what it had: "No formulas" and "990 values read as stored. No formulas to check." That weakened the brief: the sample showed that the reader works on a 1993 federal file and proved nothing about formulas.
- Why it stopped being the sample: a real file with formulas was found (Decision 2). `HIST01Z1.WK1` stays in `fixtures/` and the manifest as a values-only real file. `tests/unit/fixtures/stakes-sample.test.ts` still checks its licence fields, its manifest entry (990 cells, 0 formulas) and that it parses with no error. It is still dropped in `e2e/seance-columns-and-downloads.spec.ts`, and `tests/unit/ui/model/boot.test.ts` still uses it for the window and the values line.

## Decision 2 (current sample): `TEPBAH.WK1`

- What it is: "Training and Employment Programs, Summary of Budget Authority, FY 1984 to Current (Dollars in 000's)", U.S. Department of Labor, Employment and Training Administration, as the Department published it in 2001: JTPA training, Job Corps, summer youth jobs, disaster job training and the other federal job-training programs, FY 1984 to FY 1999.
- Source: `https://web.archive.org/web/20010629133648id_/http://www.doleta.gov/budget/tepbah.wk1`, the Internet Archive's capture of 2001-06-29, byte for byte. Original URL `http://www.doleta.gov/budget/tepbah.wk1`. Committed unchanged except for the upper-case file name.
- Licence: US-Government-Work, public domain in the U.S., 17 U.S.C. 105. Redistribution allowed. Retrieved 2026-12-01. `LICENSE.txt` is in `fixtures/dol-eta-budget-1999/` and says the same, with the sha256 `92de17422288fada709faa6a049edda926e8549078ba46e037c8488f98bb3145`.
- Manifest entry (`fixtures/manifest.json`): origin `real`, format `wk1`, 1,327 cells: 399 labels, 682 numbers, 246 formulas. Expected values: A3 = "Training and Employment Programs", F13 = 2914210, J13 = 6546225.
- Verification (`tests/differential/verify/golden.json`): 246 formulas, 246 matched, 0 mismatched, 0 unverifiable, all 246 exact (`maxRelativeDifference` 0). The golden entry lists one candidate opcode among the matched formulas, `10` (0x0A, subtract), whose table entry is still `candidate`: decoding it gives an unconfirmed-opcode warning, and the matches are real but rest on that opcode. The golden counts were read, not re-run, in this pass.
- Why it is acceptable: aggregate public budget figures, no personal data (the LICENSE.txt says so; `check:pii` scans every fixture, and that scan was not run in this pass), a real file about public money that a person can relate to (job training, summer jobs for young people), and it has formulas this reader can prove. This is the file the criteria were written for.
- Where the app uses it: `SAMPLES.stakes` in `src/ui/io/sample.ts`; the ghost card "Open a 1990s jobs budget" (`stakesTitle`, meta `stakesMeta`, line `stakesSampleLine` in `src/ui/copy.ts`); the 390 case of `e2e/seance-floppy-boot.spec.ts`, which expects the boot line "246 of 246 formulas matched" and the sheet meta line to contain "U.S. Department of Labor".

## What changed in the requirement

Requirement 25 first asked for at least one formula, then (Decision 1) dropped it, and now (Decision 2) asks for it again and is met. The rule about files without formulas stays: the app says "No formulas" and never claims a verification result for them.

## Measured counts

From `fixtures/manifest.json` and `golden.json`: `TEPBAH.WK1` 1,327 cells and 246 formulas, 246 matched; `HIST01Z1.WK1` 990 cells and 0 formulas. These were read from the files in this pass, not re-measured. To repeat the measurement: `bun run lazarus fixtures/dol-eta-budget-1999/TEPBAH.WK1 --verify` and `bun run lazarus fixtures/omb-deficits-1993/HIST01Z1.WK1 --verify`.

## Not built

- The first task asked for `tests/unit/fixtures/stakes-sample.test.ts`. It exists. Its third case checks that `src/ui/io/sample.ts` imports `TEPBAH.WK1`, that the manifest entry is real with 1,327 cells and 246 formulas, and the Author line of the DOL `LICENSE.txt`. It does not check that file's sha256, source URL or retrieval date, and it does not run the engine on it (the golden test does).
- Nothing asserts that no bundled sample is values-only, so the values line (`bootValues`) is exercised by unit tests only.
