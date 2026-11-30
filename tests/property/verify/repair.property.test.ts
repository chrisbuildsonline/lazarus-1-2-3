// approve-fix "Property": for C1 = A1 op B1 (and B1 op A1) with B1 cleared after the result was
// stored, proposeRepair gives back a B1 whose recalculation matches the stored result within the one
// tolerance, never changes the sheet, and proposes nothing for a cell that already matches.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { BinaryOp } from "../../../src/formula/index.ts";
import { classifySheet } from "../../../src/verify/classify.ts";
import { proposeRepair } from "../../../src/verify/repair.ts";
import { withinTolerance } from "../../../src/verify/tolerance.ts";
import { bin, buildSheet, ref } from "../../unit/helpers/build-sheet.ts";

const value = fc.double({ min: -1e6, max: 1e6, noNaN: true }).filter((x) => Math.abs(x) > 1e-3);
const OPS: [BinaryOp, (a: number, b: number) => number][] = [
  ["add", (a, b) => a + b],
  ["sub", (a, b) => a - b],
  ["mul", (a, b) => a * b],
  ["div", (a, b) => a / b],
];

describe("proposeRepair (property)", () => {
  it("restores the one cleared input so the formula matches what the file remembers", () => {
    let proposed = 0;
    fc.assert(
      fc.property(value, value, fc.constantFrom(...OPS), fc.boolean(), (a, b, [op, f], swap) => {
        const remembered = swap ? f(b, a) : f(a, b);
        const formula = swap ? bin(op, ref("B1"), ref("A1")) : bin(op, ref("A1"), ref("B1"));
        const sheet = buildSheet({ A1: a, C1: { f: formula, cached: remembered } });
        const result = classifySheet(sheet).find((c) => c.address === "C1")!;
        const p = proposeRepair(sheet, result);
        expect(sheet.cells.size).toBe(2);
        if (p === null) return; // a rounding case it cannot prove is left alone, never guessed
        proposed++;
        expect(p.input.address).toBe("B1");
        expect(withinTolerance(p.recheck, remembered)).toBe(true);
        const restored = buildSheet({ A1: a, B1: p.value, C1: { f: formula, cached: remembered } });
        expect(classifySheet(restored).find((c) => c.address === "C1")!.status).toBe("matched");
      }),
      { numRuns: 300 },
    );
    // Not vacuous: nearly every case gets its repair.
    expect(proposed).toBeGreaterThan(270);
  });

  it("proposes nothing for a formula that already matches", () => {
    fc.assert(
      fc.property(value, value, fc.constantFrom(...OPS), (a, b, [op, f]) => {
        const sheet = buildSheet({ A1: a, B1: b, C1: { f: bin(op, ref("A1"), ref("B1")), cached: f(a, b) } });
        const result = classifySheet(sheet).find((c) => c.address === "C1")!;
        expect(proposeRepair(sheet, result)).toBeNull();
      }),
      { numRuns: 200 },
    );
  });
});
