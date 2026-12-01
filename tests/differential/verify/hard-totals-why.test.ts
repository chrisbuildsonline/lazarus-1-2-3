import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeRpn } from "../../../src/formula/index.ts";
import { a1, getCell, parseWorkbook } from "../../../src/parser/index.ts";
import { MISSED } from "./hard-totals-measure.test.ts";

// Why each of the 46 typed-over totals of TEPBAH.WK1 is not found, worked out from the file without the
// detector: so the misses are the rules at work, not blind spots. Every cause is a documented limit.
describe("why the typed-over totals of the real budget that are not found are not found", () => {
  const { workbook } = parseWorkbook(new Uint8Array(readFileSync("fixtures/dol-eta-budget-1999/TEPBAH.WK1")));
  const sheet = workbook.sheets[0]!.sheet;
  const at = (addr: string) => [...sheet.cells.values()].find((c) => a1(c.col, c.row) === addr)!;

  it("40 add across several rows (grand totals of blocks), which are not a column total", () => {
    const causes = new Map<string, string[]>();
    const note = (k: string, a: string) => causes.set(k, [...(causes.get(k) ?? []), a]);
    for (const addr of MISSED) {
      const cell = at(addr);
      if (cell.kind !== "formula") throw new Error(addr);
      const ast = decodeRpn(cell.rpn, { col: cell.col, row: cell.row }, "wk1").ast!;
      if (ast.type !== "call") throw new Error(addr);
      const own = ast.args.every((a) => (a.type === "ref" ? a.ref.col === cell.col : a.type === "range" ? a.from.col === cell.col && a.to.col === cell.col : false));
      if (!own) {
        note("spans-several-columns", addr);
        continue;
      }
      const rows: number[] = [];
      for (const a of ast.args) {
        if (a.type === "ref") rows.push(a.ref.row);
        if (a.type === "range") for (let r = a.from.row; r <= a.to.row; r++) rows.push(r);
      }
      const label = rows.some((r) => getCell(sheet, cell.col, r)?.kind === "label");
      note(label ? "label-in-figures" : "label-in-the-way", addr);
    }
    expect(Object.fromEntries([...causes].map(([k, v]) => [k, v.length]))).toEqual({ "spans-several-columns": 40, "label-in-figures": 5, "label-in-the-way": 1 });
    expect(causes.get("label-in-the-way")).toEqual(["F82"]);
  });

  it("F82 is boxed in by a footnote marker: G82 holds the label B between it and the next total", () => {
    const g82 = at("G82");
    expect(g82.kind).toBe("label");
    expect(g82.kind === "label" && g82.text).toBe("B");
  });
});
