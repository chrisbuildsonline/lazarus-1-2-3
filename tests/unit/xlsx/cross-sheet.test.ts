// The XLSX writer keeps a cross-sheet formula as a formula with the stored value.
import { describe, expect, it } from "vitest";
import { formula80, number80, sheetName, writeWk3 } from "../../../scripts/lib/wk3-writer.ts";
import { parseWorkbook } from "../../../src/parser/index.ts";
import { verifyWorkbook } from "../../../src/verify/index.ts";
import { writeXlsx } from "../../../src/xlsx/index.ts";
import { readXlsx } from "../helpers/xlsx-readback.ts";

const ref = (sheet: number, col: number, row: number) => [0x01, 0x07, row & 0xff, row >> 8, sheet, col];

async function write(...cells: Uint8Array[]) {
  const { workbook } = parseWorkbook(writeWk3(cells));
  const verifications = verifyWorkbook(workbook, "x.wk3");
  const result = await writeXlsx({ sheets: workbook.sheets.map((s, i) => ({ name: s.name, sheet: s.sheet, verification: verifications[i]! })) });
  return { ...result, back: await readXlsx(result.bytes) };
}

describe("cross-sheet formulas in the XLSX", () => {
  it("writes the formula with the sheet name and the stored value, with no wk3-formula-not-translated note", async () => {
    const { back, notes } = await write(sheetName(0, "Data"), sheetName(1, "Sum"), number80(0, 0, 0, 5), formula80(1, 0, 0, 5, [...ref(0, 0, 0), 0x03]));
    expect(back.sheetNames).toEqual(["Data", "Sum"]);
    expect(back.sheets[1]!.values.get("A1")).toEqual({ value: 5, formula: "Data!A1" });
    expect(notes.map((n) => n.code as string)).not.toContain("wk3-formula-not-translated");
  });

  it("quotes a sheet name that needs it, using the name the writer gives the sheet", async () => {
    const { back } = await write(sheetName(0, "Q1/Q2 data"), sheetName(1, "Sum"), number80(0, 0, 0, 5), formula80(1, 0, 0, 5, [...ref(0, 0, 0), 0x03]));
    expect(back.sheetNames).toEqual(["Q1_Q2 data", "Sum"]);
    expect(back.sheets[1]!.values.get("A1")).toEqual({ value: 5, formula: "'Q1_Q2 data'!A1" });
  });

  it("keeps the stored value, not the recalculated one, when they differ", async () => {
    const { back } = await write(sheetName(0, "Data"), sheetName(1, "Sum"), number80(0, 0, 0, 5), formula80(1, 0, 0, 99, [...ref(0, 0, 0), 0x03]));
    expect(back.sheets[1]!.values.get("A1")).toEqual({ value: 99, formula: "Data!A1" });
  });

  it("a reference to a missing sheet is written as the stored value with the untranslatable-formula note", async () => {
    const { back, notes } = await write(number80(0, 0, 0, 1), formula80(0, 1, 0, 7, [...ref(5, 0, 0), 0x03]));
    expect(back.sheets[0]!.values.get("B1")).toEqual({ value: 7, formula: null });
    expect(notes).toContainEqual(expect.objectContaining({ address: "B1", code: "untranslatable-formula" }));
  });
});
