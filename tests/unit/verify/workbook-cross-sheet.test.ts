// verifyWorkbook / classifyWorkbook on WK3 workbooks with formulas that read other sheets.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formula80, number80, sheetName, writeWk3 } from "../../../scripts/lib/wk3-writer.ts";
import { parseWk1, parseWorkbook } from "../../../src/parser/index.ts";
import { verifySheet } from "../../../src/verify/index.ts";
import { classifyWorkbook } from "../../../src/verify/classify.ts";
import { verifyWorkbook, verifyWorkbookBytes } from "../../../src/verify/workbook.ts";

const ref = (sheet: number, col: number, row: number) => [0x01, 0x07, row & 0xff, row >> 8, sheet, col];
const RET = 0x03;
const wb = (...cells: Uint8Array[]) => parseWorkbook(writeWk3(cells)).workbook;
const read = (path: string) => new Uint8Array(readFileSync(path));

describe("classifyWorkbook", () => {
  it("Totals!D2 of the synthetic workbook is matched: +B:B1 reads 1 on sheet B", () => {
    const { verifications } = verifyWorkbookBytes(read("fixtures/wk3-sheets/wk3-sheets.wk3"), "wk3-sheets.wk3");
    const d2 = verifications[2]!.cells.find((c) => c.address === "D2")!;
    expect(d2).toMatchObject({ status: "matched", cached: { t: "num", v: 1 }, recalculated: { t: "num", v: 1 }, formula: "+B!B1", lotusFormula: "+B:B1", reason: { code: "exact" } });
    expect(verifications[2]!.totals).toMatchObject({ formulas: 3, matched: 2, mismatched: 0, unverifiable: 1, byReason: { exact: 2, "unknown-opcode": 1 } });
  });

  it("a formula that disagrees with the other sheet is mismatched, and its inputs name the other sheet", () => {
    const w = wb(number80(1, 0, 0, 5), formula80(0, 0, 0, 99, [...ref(1, 0, 0), RET]));
    const [a] = classifyWorkbook(w);
    expect(a![0]).toMatchObject({ address: "A1", status: "mismatched", cached: { t: "num", v: 99 }, recalculated: { t: "num", v: 5 }, formula: "B!A1", lotusFormula: "B:A1" });
    expect(a![0]!.inputs).toEqual([{ address: "B:A1", kind: "number", value: { t: "num", v: 5 }, cached: { t: "num", v: 5 } }]);
  });

  it("writes the sheet name the way the XLSX writer names it, quoted when needed", () => {
    const w = wb(sheetName(0, "Data 1"), sheetName(1, "it's/x"), number80(0, 0, 0, 5), formula80(1, 0, 0, 5, [...ref(0, 0, 0), RET]));
    const results = classifyWorkbook(w);
    expect(results[1]![0]!.formula).toBe("'Data 1'!A1");
    const w2 = wb(sheetName(0, "Data 1"), sheetName(1, "it's/x"), number80(1, 0, 0, 5), formula80(0, 0, 0, 5, [...ref(1, 0, 0), RET]));
    // "/" is replaced by "_" in the Excel name, and the apostrophe is doubled inside the quotes.
    expect(classifyWorkbook(w2)[0]![0]!.formula).toBe("'it''s_x'!A1");
  });

  it("a reference to a missing sheet is unverifiable with a message naming it, and has no Excel text", () => {
    const w = wb(number80(0, 0, 0, 1), formula80(0, 1, 0, 1, [...ref(5, 0, 0), RET]));
    const r = classifyWorkbook(w)[0]![0]!;
    expect(r).toMatchObject({ status: "unverifiable", recalculated: null, formula: null, reason: { code: "wk3-formula-not-decoded" } });
    expect(r.reason.message).toContain("sheet F");
  });

  it("a reference across two sheets in a cycle is unverifiable on both", () => {
    const w = wb(formula80(0, 0, 0, 1, [...ref(1, 0, 0), RET]), formula80(1, 0, 0, 1, [...ref(0, 0, 0), RET]));
    expect(classifyWorkbook(w).map((s) => s[0]!.reason.code)).toEqual(["circular-reference", "circular-reference"]);
  });

  it("the stored result is never changed", () => {
    const w = wb(number80(1, 0, 0, 5), formula80(0, 0, 0, 99, [...ref(1, 0, 0), RET]));
    const before = JSON.stringify([...w.sheets[0]!.sheet.cells.values()].map((c) => (c.kind === "formula" ? c.cached : 0)));
    classifyWorkbook(w);
    expect(JSON.stringify([...w.sheets[0]!.sheet.cells.values()].map((c) => (c.kind === "formula" ? c.cached : 0)))).toBe(before);
  });
});

describe("verifyWorkbook wiring", () => {
  it("uses classifyWorkbook for a WK3 workbook and the per-sheet path when classify is injected", () => {
    const w = wb(number80(1, 0, 0, 5), formula80(0, 0, 0, 5, [...ref(1, 0, 0), RET]));
    expect(verifyWorkbook(w, "x")[0]!.cells[0]!.status).toBe("matched");
    const alone = verifyWorkbook(w, "x", { classify: () => [] });
    expect(alone[0]!.cells).toEqual([]);
  });

  for (const path of ["fixtures/ksbase/KSBASE.WK1", "fixtures/mixed/mixed.wk1", "fixtures/lotus123-wks/testLotus123.wks"]) {
    it(`${path} gives exactly what verifySheet gives`, () => {
      const bytes = read(path);
      const { workbook } = parseWorkbook(bytes);
      expect(verifyWorkbook(workbook, "n")).toEqual([verifySheet(parseWk1(bytes).sheet, "n")]);
    });
  }

  it("a single-sheet WK3 file with no cross-sheet reference gives the same results as the per-sheet path", () => {
    for (const path of ["fixtures/noaa-ala-wai-m21/m21tab.wk3", "fixtures/noaa-ala-wai-m3/m3.wk3"]) {
      const { workbook } = parseWorkbook(read(path));
      const together = verifyWorkbook(workbook, "n");
      const apart = verifyWorkbook(workbook, "n", { classify: (s) => verifySheet(s, "n").cells });
      expect(together).toEqual(apart);
    }
  });
});
