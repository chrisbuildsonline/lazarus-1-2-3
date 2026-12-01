import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { a1, type Cell } from "../../../src/parser/index.ts";
import { findHardTotals } from "../../../src/verify/index.ts";
import { formulaCell, sheetOf } from "../../unit/helpers/build-sheet.ts";
import { call, range } from "../../unit/helpers/build-sheet.ts";

// A small grid of numbers, labels, empty cells and @SUM totals (up or down their own column, or along their row).
type Spec = { kind: "empty" } | { kind: "number"; value: number } | { kind: "label" } | { kind: "sumUp"; len: number } | { kind: "sumDown"; len: number } | { kind: "sumLeft"; len: number };

const spec = fc.oneof(
  { weight: 3, arbitrary: fc.constant<Spec>({ kind: "empty" }) },
  { weight: 5, arbitrary: fc.integer({ min: -50, max: 50 }).map((value): Spec => ({ kind: "number", value })) },
  { weight: 1, arbitrary: fc.constant<Spec>({ kind: "label" }) },
  { weight: 2, arbitrary: fc.integer({ min: 2, max: 5 }).map((len): Spec => ({ kind: "sumUp", len })) },
  { weight: 2, arbitrary: fc.integer({ min: 2, max: 5 }).map((len): Spec => ({ kind: "sumDown", len })) },
  { weight: 1, arbitrary: fc.integer({ min: 2, max: 4 }).map((len): Spec => ({ kind: "sumLeft", len })) },
);

const COLS = 6;
const ROWS = 10;
const grid = fc.array(fc.array(spec, { minLength: COLS, maxLength: COLS }), { minLength: ROWS, maxLength: ROWS });

function cellsOf(g: Spec[][]): Cell[] {
  const out: Cell[] = [];
  g.forEach((line, row) =>
    line.forEach((s, col) => {
      if (s.kind === "number") out.push({ kind: "number", col, row, value: s.value });
      else if (s.kind === "label") out.push({ kind: "label", col, row, prefix: "'", text: "n/a" });
      else if (s.kind === "sumUp" && row - s.len >= 0) out.push(formulaCell(col, row, call("SUM", range(a1(col, row - s.len), a1(col, row - 1)))));
      else if (s.kind === "sumDown" && row + s.len < ROWS) out.push(formulaCell(col, row, call("SUM", range(a1(col, row + 1), a1(col, row + s.len)))));
      else if (s.kind === "sumLeft" && col - s.len >= 0) out.push(formulaCell(col, row, call("SUM", range(a1(col - s.len, row), a1(col - 1, row)))));
    }),
  );
  return out;
}

describe("findHardTotals (property)", () => {
  it("never throws, and every finding is a typed number with at least two sum totals on its line", () => {
    fc.assert(
      fc.property(grid, (g) => {
        const cells = cellsOf(g);
        const sheet = sheetOf(cells);
        const found = findHardTotals(sheet);
        const typed = new Set(cells.filter((c) => c.kind === "number" || c.kind === "integer").map((c) => a1(c.col, c.row)));
        expect(new Set(found.map((f) => f.address)).size).toBe(found.length);
        for (const f of found) {
          expect(typed.has(f.address)).toBe(true);
          expect(f.peers).toBeGreaterThanOrEqual(2);
          expect(Number.isFinite(f.sum)).toBe(true);
          expect(f.expected).toBe(`SUM(${f.range.replaceAll(", ", ",")})`);
          expect(f.message).not.toMatch(/correct|!/);
        }
      }),
      { numRuns: 300 },
    );
  });

  it("gives the same findings whatever the order the cells were inserted in", () => {
    fc.assert(
      fc.property(grid, fc.integer({ min: 0, max: 1000 }), (g, seed) => {
        const cells = cellsOf(g);
        const shuffled = [...cells].sort((a, b) => ((a.col * 31 + a.row * 17 + seed) % 7) - ((b.col * 31 + b.row * 17 + seed) % 7) || b.row - a.row);
        expect(findHardTotals(sheetOf(shuffled))).toEqual(findHardTotals(sheetOf(cells)));
      }),
      { numRuns: 200 },
    );
  });

  it("does not change the sheet", () => {
    fc.assert(
      fc.property(grid, (g) => {
        const sheet = sheetOf(cellsOf(g));
        const before = JSON.stringify([...sheet.cells.entries()].map(([k, c]) => [k, c.kind, c.col, c.row, "value" in c ? c.value : "cached" in c ? c.cached : 0]));
        findHardTotals(sheet);
        expect(JSON.stringify([...sheet.cells.entries()].map(([k, c]) => [k, c.kind, c.col, c.row, "value" in c ? c.value : "cached" in c ? c.cached : 0]))).toBe(before);
      }),
      { numRuns: 100 },
    );
  });

  it("a total whose figures hold a label is never reported through that figure line", () => {
    fc.assert(
      fc.property(grid, (g) => {
        const sheet = sheetOf(cellsOf(g));
        for (const f of findHardTotals(sheet)) {
          // Recompute the figures from the range text: no label may lie in it.
          for (const part of f.range.split(", ")) {
            const [from, to = from] = part.split(":") as [string, string?];
            const col = f.axis === "column" ? f.col : undefined;
            const row = f.axis === "row" ? f.row : undefined;
            const nums = (s: string) => ({ c: s.charCodeAt(0) - 65, r: Number(s.slice(1)) - 1 });
            const a = nums(from);
            const b = nums(to);
            for (let c = a.c; c <= b.c; c++) for (let r = a.r; r <= b.r; r++) {
              expect(col === undefined || c === col).toBe(true);
              expect(row === undefined || r === row).toBe(true);
              const cell = sheet.cells.get(r * 65536 + c);
              expect(cell?.kind).not.toBe("label");
            }
          }
        }
      }),
      { numRuns: 200 },
    );
  });
});
