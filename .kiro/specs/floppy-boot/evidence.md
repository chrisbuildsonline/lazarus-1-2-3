# Evidence: Floppy boot (F17), the stakes sample

Requirement 25 asked for a third sample on the first screen: a real public-domain Lotus file with a human story. This file records the search, what was found and the decision. It follows requirement 29: no synthetic file is offered as a real sample, and every claim below is either something the owner's search reported or something checked in this repo.

## Who found what

The search was done by the owner before this spec was brought up to date. The results below are the owner's report. This pass did not repeat the search and did not re-fetch any page, so candidate URLs that were not saved in the repo are not given here. The one file that was chosen was read in this pass: `fixtures/omb-deficits-1993/LICENSE.txt` and `fixtures/manifest.json`.

## Criteria

From requirement 25 as first written: a real WKS, WK1 or WK3 file, redistributable (US federal government work, CC0 or public domain), at least one formula, about something that affects people, small enough to load as one asset, no personal data.

## Candidates

| Candidate | Result | Why it was not chosen, or chosen |
| --- | --- | --- |
| U.S. Census Bureau government finance tables (`www2.census.gov/govs/...`) | Real, redistributable, no formulas | Public domain under 17 U.S.C. 105. Already in the repo as `fixtures/census-delaware-1992/92stlde.wk1` (Delaware state and local government revenue and expenditure, 1991-92; source `https://www2.census.gov/govs/local/92stlde.wk1`; 357 cells, 0 formulas). Values only, so it does not meet the formula criterion, and its story is a state's accounts rather than a number a person lives by. |
| CDC, *Health, United States, 1995* tables | Real, has formulas, not usable | The owner found that the formulas use opcodes this reader does not know. Every formula would be unverifiable, which would show nothing about the engine. |
| USDA and EIA pages | None found | No Lotus worksheet that could be fetched and redistributed was found on those sites. |
| archive.org | Found one | Item `ECONPL_ZIP`, the February 1993 federal budget diskette (see below). |

Nothing was found that has both formulas and a human story and can be read by this reader.

## Decision

The third sample is `fixtures/omb-deficits-1993/HIST01Z1.WK1`.

- What it is: OMB Table 1.1, "Summary of receipts, outlays, and surpluses or deficits(-): 1789-1993 (in millions of dollars)", from the diskette that shipped with President Clinton's economic plan "A Vision of Change for America", issued by the U.S. Department of Commerce in February 1993.
- Source: `https://archive.org/details/ECONPL_ZIP`, path in the item `ECONPL.ZIP`, then `HISTTABS.ZIP`, then `HIST01Z1.WK1`.
- Licence: US-Government-Work, public domain in the U.S. under 17 U.S.C. 105. Redistribution allowed. Retrieved 2026-11-30. `LICENSE.txt` is in the fixture directory and says the same, with the sha256.
- sha256: `0e09c620f1c2cdc530b4f3d9e62c62463838c3ae5237ddf12d8e3a023e4fee36`.
- Manifest entry (`fixtures/manifest.json`): origin `real`, format `wk1`, 990 cells: 244 labels, 746 numbers, 0 formulas. Expected values: A1 (the title label), D103 = -290160, D104 = -327347.
- Why it is acceptable: aggregate public finance figures, no personal data. It is a real file from a real government diskette, about the public's money.

## What changed in the requirement

The file has no formulas: the table was saved as values. The formula criterion is dropped for the stakes sample. Requirement 25 now asks for a real public-domain file with a human story and says the app states that the file has no formulas to check. The app does: the Sheet view shows "No formulas" and the number of values read as stored, and the boot ends on "990 values read as stored. No formulas to check." (`bootValues` in `src/ui/copy.ts`; `e2e/seance-floppy-boot.spec.ts`, the 390 case). This is a known weakening of the brief: the sample shows that the reader works on a 1993 federal file, and it proves nothing about formulas. The formula proof stays with KSBASE.WK1 (160 of 160 matched) and the NOAA file (7 of 8).

## Measured counts

Cells: 990, from the manifest and from `tests/unit/ui/model/boot.test.ts` ("a file without formulas": the title label in A1 runs on over four columns, B9 reads `1,160`). Formulas: 0, so matched, mismatched and unverifiable are all 0 and there is no percentage. These were not re-measured in this pass; run `bun run lazarus fixtures/omb-deficits-1993/HIST01Z1.WK1 --verify` to repeat the measurement.

## Not built

The task asked for `tests/unit/fixtures/stakes-sample.test.ts`. It does not exist. `tests/unit/fixtures/manifest.test.ts` checks the manifest entry, the sha256, the counts and the LICENSE for every fixture, `check:pii` scans it, and `boot.test.ts` raises it through the worker pipeline, but nothing asserts `SAMPLES.stakes` points at this file.
