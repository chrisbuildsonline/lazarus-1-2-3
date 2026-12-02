// The WK1 reader keeps each value or formula cell's format byte unless it is general or default (fix round 6).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cellKey } from "../../../src/parser/sheet.ts";
import { parseWorkbook } from "../../../src/parser/index.ts";

describe("cell formats of a WK1 file", () => {
  it("02DW.WK1: the allotments in comma format, the % change column in percent with 2 decimals", () => {
    const { workbook } = parseWorkbook(new Uint8Array(readFileSync("fixtures/dol-eta-dw-2002/02DW.WK1")));
    const formats = workbook.sheets[0]!.sheet.formats!;
    expect(formats[cellKey(2, 63)]).toBe(0xc0);
    expect(formats[cellKey(5, 59)]).toBe(0xb2);
    expect(formats[cellKey(0, 63)]).toBeUndefined();
  });
});
