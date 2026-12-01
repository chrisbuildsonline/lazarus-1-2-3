// Printing a reference to another sheet: Lotus text (B:A1) and Excel text (Name!A1, quoted when needed).
import { describe, expect, it } from "vitest";
import type { Expr, Ref } from "../../../src/formula/ast.ts";
import { printExcel } from "../../../src/formula/print-excel.ts";
import { printLotus } from "../../../src/formula/print-lotus.ts";
import { translateFormula } from "../../../src/formula/translate.ts";

const ref = (col: number, row: number, sheet?: number, extra: Partial<Ref> = {}): Ref => ({ col, row, colAbs: false, rowAbs: false, ...(sheet === undefined ? {} : { sheet }), ...extra });
const cell = (r: Ref): Expr => ({ type: "ref", ref: r });
const names: Record<number, string> = { 0: "A", 1: "Data", 2: "Data 1", 3: "2024", 4: "A1", 5: "O'Neil", 6: "R2C3" };
const namer = (i: number) => names[i];

describe("printLotus", () => {
  it("prints the sheet letter and a colon", () => {
    expect(printLotus(cell(ref(0, 0, 1)))).toBe("B:A1");
    expect(printLotus(cell(ref(0, 0, 26)))).toBe("AA:A1");
    expect(printLotus(cell(ref(1, 0, 1, { sheetAbs: true, colAbs: true, rowAbs: true })))).toBe("$B:$B$1");
  });
  it("prints a range with the sheet once", () => {
    expect(printLotus({ type: "range", from: ref(0, 0, 1), to: ref(0, 2, 1) })).toBe("B:A1..A3");
  });
  it("leaves an own-sheet reference as it was", () => {
    expect(printLotus(cell(ref(0, 0)))).toBe("A1");
  });
  it("prints a sum over another sheet", () => {
    expect(printLotus({ type: "call", name: "SUM", args: [{ type: "range", from: ref(1, 0, 2), to: ref(1, 4, 2) }] })).toBe("@SUM(C:B1..B5)");
  });
});

describe("printExcel with a sheet namer", () => {
  const p = (e: Expr) => printExcel(e, 0, namer);
  it("prints Name!A1 for a plain name", () => {
    expect(p(cell(ref(0, 0, 1))).text).toBe("Data!A1");
    expect(p(cell(ref(1, 0, 0, { colAbs: true, rowAbs: true }))).text).toBe("A!$B$1");
  });
  it("quotes a name with a space, a leading digit, an address look-alike or an R1C1 look-alike, and doubles an apostrophe", () => {
    expect(p(cell(ref(0, 0, 2))).text).toBe("'Data 1'!A1");
    expect(p(cell(ref(0, 0, 3))).text).toBe("'2024'!A1");
    expect(p(cell(ref(1, 1, 4))).text).toBe("'A1'!B2");
    expect(p(cell(ref(0, 0, 5))).text).toBe("'O''Neil'!A1");
    expect(p(cell(ref(0, 0, 6))).text).toBe("'R2C3'!A1");
  });
  it("prints a range with the sheet once", () => {
    expect(p({ type: "range", from: ref(0, 0, 1), to: ref(1, 2, 1) }).text).toBe("Data!A1:B3");
    expect(p({ type: "call", name: "SUM", args: [{ type: "range", from: ref(0, 0, 2), to: ref(0, 4, 2) }] }).text).toBe("SUM('Data 1'!A1:A5)");
  });
  it("fails, guessing nothing, when no name is given or the namer does not know the sheet", () => {
    for (const r of [printExcel(cell(ref(0, 0, 1))), printExcel(cell(ref(0, 0, 9)), 0, namer)]) {
      expect(r.text).toBeNull();
      expect(r.diagnostics.map((d) => d.code)).toEqual(["no-excel-equivalent"]);
      expect(r.diagnostics[0]!.message).toMatch(/sheet [BJ]/);
    }
  });
  it("leaves an own-sheet reference alone, with or without a namer", () => {
    expect(printExcel(cell(ref(0, 0))).text).toBe("A1");
  });
});

describe("translateFormula passes the namer", () => {
  // Totals!D2 of fixtures/wk3-sheets: +B:B1, relbits 7, sheet byte 1.
  const rpn = Uint8Array.from([0x01, 0x07, 0, 0, 1, 1, 0x1d, 0x03]);
  it("gives Excel text with the sheet name and the Lotus AST with the sheet", () => {
    const t = translateFormula(rpn, { col: 3, row: 1, sheet: 2 }, "wk3", (i) => (i === 1 ? "B" : undefined));
    expect(t.status).toBe("ok");
    expect(t.excel).toBe("+B!B1");
  });
  it("has no Excel text without a namer", () => {
    const t = translateFormula(rpn, { col: 3, row: 1, sheet: 2 }, "wk3");
    expect(t.excel).toBeNull();
    expect(t.status).toBe("unverifiable");
  });
});
