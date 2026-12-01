import { describe, expect, it } from "vitest";
import { excelSheetName, excelSheetNames } from "../../../src/formula/sheet-names.ts";
import { excelSheetName as fromXlsx } from "../../../src/xlsx/sheet-names.ts";

describe("sheet names shared by verify and the XLSX writer", () => {
  it("the xlsx module re-exports the same function", () => {
    expect(fromXlsx).toBe(excelSheetName);
  });
  it("excelSheetNames applies the rule in order with one taken set", () => {
    expect(excelSheetNames(["A", "a", "B/C", "", "Totals"])).toEqual(["A", "a (2)", "B_C", "Sheet", "Totals"]);
  });
  it("gives the names the writer gives", () => {
    const taken = new Set<string>();
    const writer = ["Q1:2", "q1:2", "History"].map((n) => excelSheetName(n, taken).name);
    expect(excelSheetNames(["Q1:2", "q1:2", "History"])).toEqual(writer);
  });
});
