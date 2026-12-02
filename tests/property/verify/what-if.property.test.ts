// What-if invariants (what-if-typed-totals requirements 8, 9): no edit gives the stored sum, an edit moves the sum by its delta.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { whatIf, type WhatIfFigure } from "../../../src/verify/index.ts";

const figures = fc.array(fc.integer({ min: -1_000_000, max: 1_000_000 }), { minLength: 2, maxLength: 30 }).map((vs): WhatIfFigure[] => vs.map((value, i) => ({ address: `B${i + 1}`, value })));

describe("whatIf properties", () => {
  it("with no edit the sum is the plain sum and nothing is changed", () => {
    fc.assert(
      fc.property(figures, fc.integer(), (figs, typed) => {
        const r = whatIf(figs, typed, null);
        expect(r.sum).toBe(figs.reduce((a, f) => a + f.value, 0));
        expect(r.changed).toBe(false);
        expect(r.typed).toBe(typed);
      }),
    );
  });

  it("an edit moves the sum by exactly the delta (integers), the typed number never moves, the input is untouched", () => {
    fc.assert(
      fc.property(figures, fc.nat(), fc.integer({ min: -1_000_000, max: 1_000_000 }), fc.integer(), (figs, k, value, typed) => {
        const i = k % figs.length;
        const copy = JSON.stringify(figs);
        const base = whatIf(figs, typed, null).sum;
        const r = whatIf(figs, typed, { address: figs[i]!.address, value });
        expect(r.sum).toBe(base + (value - figs[i]!.value));
        expect(r.typed).toBe(typed);
        expect(JSON.stringify(figs)).toBe(copy);
      }),
    );
  });

  it("never throws on odd values", () => {
    fc.assert(fc.property(figures, fc.double(), fc.double(), (figs, typed, value) => void whatIf(figs, typed, { address: "B1", value })));
  });
});
