// recalcWorkbook: one dependency order across the sheets of a WK3 workbook.
import { describe, expect, it } from "vitest";
import { formula80, number80, writeWk3 } from "../../../scripts/lib/wk3-writer.ts";
import { cellKey, parseWorkbook } from "../../../src/parser/index.ts";
import { recalcSheet, recalcWorkbook } from "../../../src/verify/recalc.ts";

/** Token 0x01 reference: relbits 7 (all relative), row u16, sheet, column. */
const ref = (sheet: number, col: number, row: number) => [0x01, 0x07, row & 0xff, row >> 8, sheet, col];
const ADD = 0x0f;
const RET = 0x03;
const wb = (...cells: Uint8Array[]) => parseWorkbook(writeWk3(cells)).workbook;
const out = (m: ReturnType<typeof recalcWorkbook>, sheet: number, col: number, row: number) => m[sheet]!.get(cellKey(col, row))!.outcome;

describe("recalcWorkbook", () => {
  it("a formula on one sheet reads a number on another", () => {
    // A!A1 = +B:A1 + B:B1 = 5 + 7; stored wrong on purpose, the recalculated value is 12.
    const w = wb(number80(1, 0, 0, 5), number80(1, 1, 0, 7), formula80(0, 0, 0, 99, [...ref(1, 0, 0), ...ref(1, 1, 0), ADD, RET]));
    expect(out(recalcWorkbook(w), 0, 0, 0)).toEqual({ ok: true, v: { t: "num", v: 12 } });
  });

  it("a formula reads the recalculated outcome of a formula on another sheet, not its stored value", () => {
    // B!C1 = B!A1 + B!B1 = 2 + 3 = 5 (stored 99). A!A1 = B:C1 + B:C1 reads 5, so 10.
    const w = wb(
      number80(1, 0, 0, 2),
      number80(1, 1, 0, 3),
      formula80(1, 2, 0, 99, [...ref(1, 0, 0), ...ref(1, 1, 0), ADD, RET]),
      formula80(0, 0, 0, 0, [...ref(1, 2, 0), ...ref(1, 2, 0), ADD, RET]),
    );
    const m = recalcWorkbook(w);
    expect(out(m, 1, 2, 0)).toEqual({ ok: true, v: { t: "num", v: 5 } });
    expect(out(m, 0, 0, 0)).toEqual({ ok: true, v: { t: "num", v: 10 } });
  });

  it("orders across sheets whichever sheet comes first", () => {
    // Sheet 0 reads sheet 1, which reads sheet 2: a chain against the sheet order.
    const w = wb(number80(2, 0, 0, 4), formula80(1, 0, 0, 0, [...ref(2, 0, 0), ...ref(2, 0, 0), ADD, RET]), formula80(0, 0, 0, 0, [...ref(1, 0, 0), ...ref(1, 0, 0), ADD, RET]));
    expect(out(recalcWorkbook(w), 0, 0, 0)).toEqual({ ok: true, v: { t: "num", v: 16 } });
  });

  it("a cycle through two sheets is circular for both members, with the other sheet's cell as B:A1", () => {
    const w = wb(formula80(0, 0, 0, 1, [...ref(1, 0, 0), RET]), formula80(1, 0, 0, 1, [...ref(0, 0, 0), RET]));
    const m = recalcWorkbook(w);
    for (const sheet of [0, 1]) {
      const o = out(m, sheet, 0, 0);
      expect(o.ok).toBe(false);
      if (!o.ok) expect(o.u.code).toBe("circular-reference");
    }
    const a = out(m, 0, 0, 0);
    expect(!a.ok && a.u.message).toContain("A1, B:A1");
    const b = out(m, 1, 0, 0);
    expect(!b.ok && b.u.message).toContain("A1, A:A1");
  });

  it("a formula that reads a circular formula on another sheet depends on it", () => {
    const w = wb(formula80(1, 0, 0, 1, [...ref(1, 0, 0), RET]), formula80(0, 0, 0, 1, [...ref(1, 0, 0), RET]));
    const o = out(recalcWorkbook(w), 0, 0, 0);
    expect(!o.ok && o.u.code).toBe("depends-on-unverifiable");
  });

  it("a reference to a sheet the workbook does not have is unverifiable with the sheet named", () => {
    const w = wb(number80(0, 0, 0, 1), formula80(0, 1, 0, 1, [...ref(5, 0, 0), RET]));
    const o = out(recalcWorkbook(w), 0, 1, 0);
    expect(o.ok).toBe(false);
    if (!o.ok) {
      expect(o.u.code).toBe("wk3-formula-not-decoded");
      expect(o.u.message).toContain("sheet F");
    }
  });

  it("a formula reading the one with a missing sheet is unverifiable through the precedent rule", () => {
    const w = wb(formula80(0, 0, 0, 1, [...ref(5, 0, 0), RET]), formula80(0, 1, 0, 1, [...ref(0, 0, 0), RET]));
    const o = out(recalcWorkbook(w), 0, 1, 0);
    expect(!o.ok && o.u.code).toBe("depends-on-unverifiable");
  });

  it("recalcSheet alone, with no workbook, keeps a cross-sheet formula unverifiable (wk3-formula-not-decoded)", () => {
    const w = wb(number80(1, 0, 0, 5), formula80(0, 0, 0, 5, [...ref(1, 0, 0), RET]));
    const o = recalcSheet(w.sheets[0]!.sheet).get(cellKey(0, 0))!.outcome;
    expect(!o.ok && o.u.code).toBe("wk3-formula-not-decoded");
  });

  it("a workbook with one sheet and no cross reference gives the same outcomes as recalcSheet", () => {
    const w = wb(number80(0, 0, 0, 5), formula80(0, 1, 0, 10, [...ref(0, 0, 0), ...ref(0, 0, 0), ADD, RET]));
    expect(recalcWorkbook(w)[0]).toEqual(recalcSheet(w.sheets[0]!.sheet));
  });
});
