import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWorkbook } from "../../../src/parser/index.ts";

// floppy-boot requirements 25 to 29: the third sample is a real public-domain file with its source,
// licence and manifest entry. It holds values only, and the app says so.
const DIR = "fixtures/omb-deficits-1993";

describe("the stakes sample", () => {
  const license = readFileSync(`${DIR}/LICENSE.txt`, "utf8");
  const manifest = JSON.parse(readFileSync("fixtures/manifest.json", "utf8")) as { fixtures: { path: string; origin: string; sourceUrl: string; license: string; counts: { cells: number; formulas: number } }[] };
  const entry = manifest.fixtures.find((f) => f.path === `${DIR}/HIST01Z1.WK1`)!;

  it("has its source, author, licence, retrieval date and redistribution line", () => {
    expect(license).toMatch(/^Source: https:\/\/archive\.org\/details\/ECONPL_ZIP$/m);
    expect(license).toMatch(/^Author: U\.S\. Office of Management and Budget/m);
    expect(license).toMatch(/^License: US-Government-Work \(public domain in the U\.S\., 17 U\.S\.C\. 105\)$/m);
    expect(license).toMatch(/^Retrieved: \d{4}-\d{2}-\d{2}$/m);
    expect(license).toMatch(/^Redistribution: allowed$/m);
  });

  it("is a real file in the manifest, parses with no error, and holds 990 cells and no formula", () => {
    expect(entry).toMatchObject({ origin: "real", sourceUrl: "https://archive.org/details/ECONPL_ZIP", counts: { cells: 990, formulas: 0 } });
    const { workbook, diagnostics } = parseWorkbook(new Uint8Array(readFileSync(entry.path)));
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([]);
    expect(workbook.sheets[0]!.sheet.cells.size).toBe(990);
  });

  it("is in the corpus; the app's third sample is now the DOL job-training budget, which has formulas", () => {
    const sample = readFileSync("src/ui/io/sample.ts", "utf8");
    expect(sample).toContain("fixtures/dol-eta-budget-1999/TEPBAH.WK1?url&no-inline");
    const dol = manifest.fixtures.find((f) => f.path === "fixtures/dol-eta-budget-1999/TEPBAH.WK1")!;
    expect(dol).toMatchObject({ origin: "real", counts: { cells: 1327, formulas: 246 } });
    expect(readFileSync("fixtures/dol-eta-budget-1999/LICENSE.txt", "utf8")).toMatch(/^Author: U\.S\. Department of Labor, Employment and Training Administration$/m);
  });
});
