import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeRpn } from "../../../src/formula/index.ts";
import { a1, cellKey, parseWorkbook, type Sheet } from "../../../src/parser/index.ts";
import { findHardTotals } from "../../../src/verify/index.ts";

// Recall on the real encodings: each of the 116 @SUM totals of TEPBAH.WK1 is typed over in turn, with the
// number it remembered, and the detector is asked to find it. The file as it is raises nothing
// (hard-totals.test.ts). Measured 2026-12-01: 70 found, 46 not, and each miss has a reason in the rules
// (hard-totals-why.test.ts).
export const MISSED = [
  "F82", "F208", "H208", "F212", "H212", "F227",
  ..."L210,L211,L213,L214,L215,L216,L217,L218,L219,L221,L222,L223,L224,L225,L226,L228,L229,L230,L231,L232,L233,L234,L235,L236,L237,L238,L239,L240,L241,L242,L244,L245,L246,L247,L248,L249,L250,L251,L258,L259".split(","),
];

describe("typing over each @SUM total of the real budget", () => {
  const { workbook } = parseWorkbook(new Uint8Array(readFileSync("fixtures/dol-eta-budget-1999/TEPBAH.WK1")));
  const sheet = workbook.sheets[0]!.sheet;
  const sums = [...sheet.cells.values()].filter((c) => {
    if (c.kind !== "formula") return false;
    const ast = decodeRpn(c.rpn, { col: c.col, row: c.row }, "wk1").ast;
    return ast?.type === "call" && ast.name === "SUM";
  });

  it("finds 70 of the 116 and misses exactly the ones the rules exclude", () => {
    const found: string[] = [];
    const missed: string[] = [];
    for (const c of sums) {
      if (c.kind !== "formula") continue;
      const cells = new Map(sheet.cells);
      cells.set(cellKey(c.col, c.row), { kind: "number", col: c.col, row: c.row, value: c.cached });
      const typed: Sheet = { ...sheet, cells };
      (findHardTotals(typed).some((f) => f.address === a1(c.col, c.row)) ? found : missed).push(a1(c.col, c.row));
    }
    expect(sums).toHaveLength(116);
    expect(found).toHaveLength(70);
    expect(missed.sort()).toEqual([...MISSED].sort());
  });

  it("never reports a cell other than the one typed over", () => {
    for (const c of sums.slice(0, 40)) {
      if (c.kind !== "formula") continue;
      const cells = new Map(sheet.cells);
      cells.set(cellKey(c.col, c.row), { kind: "number", col: c.col, row: c.row, value: c.cached });
      const found = findHardTotals({ ...sheet, cells });
      expect(found.every((f) => f.address === a1(c.col, c.row))).toBe(true);
    }
  });
});
