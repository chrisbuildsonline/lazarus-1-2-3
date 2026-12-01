// Cross-sheet verification, over generated WK3 workbooks.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formula80, number80, writeWk3 } from "../../../scripts/lib/wk3-writer.ts";
import { parseWorkbook } from "../../../src/parser/index.ts";
import { REASON_CODES } from "../../../src/verify/value.ts";
import { verifyWorkbook } from "../../../src/verify/workbook.ts";

const ref = (sheet: number, col: number, row: number) => [0x01, 0x07, row & 0xff, row >> 8, sheet, col];
const RET = 0x03;
const SUM = 0x50;
const run = (...cells: Uint8Array[]) => verifyWorkbook(parseWorkbook(writeWk3(cells)).workbook, "g.wk3");

describe("cross-sheet properties", () => {
  it("a sum over a range on another sheet equals the sum of its cells, and a wrong stored sum is mismatched", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: -1000, max: 1000 }), { minLength: 1, maxLength: 12 }), fc.integer({ min: 1, max: 255 }), fc.integer({ min: 1, max: 9 }), (xs, other, off) => {
        const total = xs.reduce((a, b) => a + b, 0);
        // The data are on sheet `other`; two formulas on sheet 0 sum A1..An there.
        const range = [0x02, 0x3f, 0, 0, other, 0, (xs.length - 1) & 0xff, (xs.length - 1) >> 8, other, 0];
        const rpn = [...range, SUM, 1, RET];
        const cells = xs.map((x, i) => number80(other, 0, i, x));
        const v = run(...cells, formula80(0, 0, 0, total, rpn), formula80(0, 1, 0, total + off, rpn));
        const sheet0 = v.find((s) => s.cells.length === 2)!;
        expect(sheet0.cells.map((c) => c.status)).toEqual(["matched", "mismatched"]);
        expect(sheet0.cells[0]!.recalculated).toEqual({ t: "num", v: total });
      }),
      { numRuns: 100 },
    );
  });

  it("a ring of formulas that passes through several sheets is circular for every member", () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 6 }), (n) => {
        // Sheet i A1 reads sheet (i+1) mod n A1.
        const cells = Array.from({ length: n }, (_, i) => formula80(i, 0, 0, 1, [...ref((i + 1) % n, 0, 0), RET]));
        const v = run(...cells);
        expect(v).toHaveLength(n);
        for (const s of v) expect(s.cells.map((c) => c.reason.code)).toEqual(["circular-reference"]);
      }),
      { numRuns: 30 },
    );
  });

  it("never throws, and gives every formula a status and a known reason, whatever the references", () => {
    const cell = fc.record({ sheet: fc.integer({ min: 0, max: 3 }), col: fc.integer({ min: 0, max: 3 }), row: fc.integer({ min: 0, max: 3 }) });
    const spec = fc.record({
      at: cell,
      reads: fc.array(cell, { minLength: 1, maxLength: 3 }),
      cached: fc.integer({ min: -5, max: 5 }),
    });
    fc.assert(
      fc.property(fc.array(fc.tuple(cell, fc.integer({ min: -5, max: 5 })), { maxLength: 8 }), fc.array(spec, { minLength: 1, maxLength: 10 }), (numbers, formulas) => {
        const rpn = (reads: { sheet: number; col: number; row: number }[]) => [...reads.flatMap((r, i) => [...ref(r.sheet, r.col, r.row), ...(i > 0 ? [0x0f] : [])]), RET];
        const seen = new Set<string>();
        const records = [
          ...numbers.flatMap(([c, v]) => (seen.has(`${c.sheet}.${c.col}.${c.row}`) ? [] : (seen.add(`${c.sheet}.${c.col}.${c.row}`), [number80(c.sheet, c.col, c.row, v)]))),
          ...formulas.flatMap((f) => (seen.has(`${f.at.sheet}.${f.at.col}.${f.at.row}`) ? [] : (seen.add(`${f.at.sheet}.${f.at.col}.${f.at.row}`), [formula80(f.at.sheet, f.at.col, f.at.row, f.cached, rpn(f.reads))]))),
        ];
        const result = run(...records);
        for (const s of result) {
          expect(s.totals.formulas).toBe(s.cells.length);
          expect(s.totals.matched + s.totals.mismatched + s.totals.unverifiable).toBe(s.cells.length);
          for (const c of s.cells) expect(REASON_CODES).toContain(c.reason.code);
        }
      }),
      { numRuns: 200 },
    );
  });
});
