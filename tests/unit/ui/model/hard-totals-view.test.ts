// The Typed totals view model (hard-typed-totals requirements 15, 16, 18): strings from findings, no React, no DOM,
// nothing rounded (every stored digit, as the report shows them).
import { describe, expect, it } from "vitest";
import { COPY } from "../../../../src/ui/copy.ts";
import { NOTE_MAX, typedTotalsView } from "../../../../src/ui/model/hard-totals-view.ts";
import type { HardTotalFinding } from "../../../../src/verify/index.ts";

const finding = (address: string, over: Partial<HardTotalFinding> = {}): HardTotalFinding => ({
  address,
  col: 1,
  row: 3,
  value: 64,
  axis: "column",
  range: "B1:B3",
  expected: "SUM(B1:B3)",
  neighbour: "A4",
  peers: 2,
  sum: 60,
  agrees: false,
  message: `${address} is a typed number, 64.`,
  ...over,
});

describe("typedTotalsView", () => {
  it("is null without findings, so nothing is shown", () => {
    expect(typedTotalsView([])).toBeNull();
  });

  it("one finding: the singular intro, what it holds and what its cells add up to, and that the counts are unchanged", () => {
    const v = typedTotalsView([finding("B4")])!;
    expect(v.title).toBe("Typed totals");
    expect(v.intro).toBe("1 typed number sits where the cells beside it are @SUM totals.");
    expect(v.unchanged).toBe("The counts above are unchanged.");
    expect(v.limits).toBe(COPY.hardTotalsLimits);
    expect(v.items).toEqual([
      { key: "B4", title: "B4", text: "B4 holds 64. B1:B3 adds up to 60 today.", state: "Differs from the sum", tone: "differs", stands: "Stands in for SUM(B1:B3). Touches A4, one of 2 @SUM totals on its line." },
    ]);
    expect(v.more).toBeNull();
  });

  it("says Agrees today when the number is within tolerance of the sum", () => {
    const v = typedTotalsView([finding("B4", { value: 60, agrees: true })])!;
    expect(v.items[0]).toMatchObject({ state: "Agrees today", tone: "agrees" });
  });

  it("several findings: the plural intro", () => {
    expect(typedTotalsView([finding("B4"), finding("B9")])!.intro).toBe("2 typed numbers sit where the cells beside them are @SUM totals.");
  });

  it("lists at most five and says how many more are in the Report tab", () => {
    expect(NOTE_MAX).toBe(5);
    const many = ["B4", "B5", "B6", "B7", "B8", "B9", "B10"].map((a) => finding(a));
    const v = typedTotalsView(many)!;
    expect(v.items.map((i) => i.title)).toEqual(["B4", "B5", "B6", "B7", "B8"]);
    expect(v.more).toBe("and 2 more in the Report tab");
    expect(typedTotalsView(many, many.length)!.items).toHaveLength(7);
    expect(typedTotalsView(many, many.length)!.more).toBeNull();
  });

  it("prints every stored digit and rounds nothing", () => {
    const v = typedTotalsView([finding("B4", { value: 0.3, sum: 0.1 + 0.2 })])!;
    expect(v.items[0]!.text).toBe("B4 holds 0.3. B1:B3 adds up to 0.30000000000000004 today.");
  });

  it("groups thousands as the grid and the drawer do, still every digit (fix round 4)", () => {
    const v = typedTotalsView([finding("C64", { value: 1272032000, sum: 1272032000, agrees: true })])!;
    expect(v.items[0]!.text).toBe("C64 holds 1,272,032,000. B1:B3 adds up to 1,272,032,000 today.");
  });

  it("names the sheet when findings carry one, as the report does", () => {
    const v = typedTotalsView([{ ...finding("B4"), sheet: "Budget" }])!;
    expect(v.items[0]).toMatchObject({ key: "Budget!B4", title: "Budget!B4" });
  });
});

describe("the words", () => {
  it("are plain: no exclamation mark and never 'correct', and the limits say what is and is not recognised", () => {
    const words = [COPY.hardTotalsTitle, COPY.hardTotalsKind, COPY.hardTotalsUnchanged, COPY.hardTotalsReportUnchanged, COPY.hardTotalsLimits, COPY.hardTotalsAgrees, COPY.hardTotalsDiffers, COPY.hardTotalsIntro(1), COPY.hardTotalsIntro(3), COPY.hardTotalsMore(2), COPY.hardTotalsItem("A1", "1", "A2:A3", "2"), COPY.hardTotalsStands("SUM(A2:A3)", "B1", 2)];
    for (const w of words) {
      expect(w).not.toContain("!");
      expect(w).not.toMatch(/correct|error|wrong/i);
    }
    expect(COPY.hardTotalsLimits).toContain("Only a plain @SUM of cells in one column or row, next to its figures, is recognised.");
    expect(COPY.hardTotalsReportUnchanged).toBe("The counts and stored values above are unchanged.");
  });
});
