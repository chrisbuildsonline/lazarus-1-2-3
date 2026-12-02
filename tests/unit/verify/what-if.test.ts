// What-if for typed totals (what-if-typed-totals requirements 2, 4, 5, 8, 9): the sum that would follow a changed figure.
import { describe, expect, it } from "vitest";
import { findHardTotals, whatIf, whatIfFigures } from "../../../src/verify/index.ts";
import { buildSheet, call, range, type Spec } from "../helpers/build-sheet.ts";

const sum = (from: string, to: string): Spec => ({ f: call("SUM", range(from, to)), cached: 0 });
// Labels in A, figures in B (B3 is typed by hand), @SUM totals in C and D.
const cells: Record<string, Spec> = {
  A1: "Vermont", A2: "Ohio", A3: "Total",
  B1: 1000, B2: 2000, B3: 3000,
  C1: 5, C2: 6, C3: sum("C1", "C2"),
  D1: 7, D2: 8, D3: sum("D1", "D2"),
};
const setup = () => {
  const sheet = buildSheet(cells);
  const finding = findHardTotals(sheet).find((f) => f.address === "B3")!;
  return { sheet, finding, figures: whatIfFigures(sheet, finding) };
};

describe("whatIfFigures", () => {
  it("lists the numeric cells of the finding's range with their first label", () => {
    const { finding, figures } = setup();
    expect(finding.range).toBe("B1:B2");
    expect(figures).toEqual([
      { address: "B1", value: 1000, label: "Vermont" },
      { address: "B2", value: 2000, label: "Ohio" },
    ]);
  });

  it("walks a several-run range in order and skips empty cells", () => {
    const sheet = buildSheet({ B1: 1, B3: 3, B4: 4, B6: 6 });
    const figures = whatIfFigures(sheet, { range: "B1:B4, B6", axis: "column" });
    expect(figures.map((f) => f.address)).toEqual(["B1", "B3", "B4", "B6"]);
  });

  it("reads a row-axis range, labelled from its column", () => {
    const sheet = buildSheet({ B1: "PY 2001", B2: 10, C2: 20 });
    expect(whatIfFigures(sheet, { range: "B2:C2", axis: "row" })).toEqual([
      { address: "B2", value: 10, label: "PY 2001" },
      { address: "C2", value: 20 },
    ]);
  });

  it("gives nothing for a range it cannot read", () => {
    expect(whatIfFigures(buildSheet({ A1: 1 }), { range: "nonsense", axis: "column" })).toEqual([]);
  });
});

describe("whatIf", () => {
  it("without an edit, the sum is the finding's own sum, digit for digit", () => {
    const { finding, figures } = setup();
    const r = whatIf(figures, finding.value, null);
    expect(r.sum).toBe(finding.sum);
    expect(r.changed).toBe(false);
    expect(r.agrees).toBe(finding.agrees);
  });

  it("an edit moves the sum and leaves the typed number alone", () => {
    const { finding, figures } = setup();
    const r = whatIf(figures, finding.value, { address: "B1", value: 1500 });
    expect(r.sum).toBe(3500);
    expect(r.typed).toBe(3000);
    expect(r.difference).toBe(-500);
    expect(r.changed).toBe(true);
    expect(r.agrees).toBe(false);
  });

  it("agrees again when the edit brings the sum back to the typed number", () => {
    const { figures } = setup();
    expect(whatIf(figures, 3000, { address: "B1", value: 1000 }).agrees).toBe(true);
    expect(whatIf(figures, 3500, { address: "B1", value: 1500 }).agrees).toBe(true);
    expect(whatIf(figures, 3000, { address: "B1", value: 1500 }).agrees).toBe(false);
  });

  it("ignores an unknown address and a non-finite value", () => {
    const { figures } = setup();
    for (const edit of [{ address: "Z9", value: 5 }, { address: "B1", value: Number.NaN }, { address: "B1", value: Number.POSITIVE_INFINITY }]) {
      const r = whatIf(figures, 3000, edit);
      expect(r.changed).toBe(false);
      expect(r.sum).toBe(3000);
    }
  });

  it("an edit equal to the stored figure is not a change", () => {
    const { figures } = setup();
    expect(whatIf(figures, 3000, { address: "B2", value: 2000 }).changed).toBe(false);
  });

  it("changes nothing it was given (requirement 8)", () => {
    const { sheet, finding, figures } = setup();
    const before = JSON.stringify([[...sheet.cells.entries()], finding, figures]);
    whatIf(figures, finding.value, { address: "B1", value: 9 });
    expect(JSON.stringify([[...sheet.cells.entries()], finding, figures])).toBe(before);
    expect(findHardTotals(sheet).find((f) => f.address === "B3")).toEqual(finding);
  });
});
