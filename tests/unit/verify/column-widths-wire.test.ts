// Column widths cross the worker boundary (column-widths spec, requirement 8).
import { describe, expect, it } from "vitest";
import type { Sheet } from "../../../src/parser/index.ts";
import { sheetFromWire, sheetToWire } from "../../../src/workers/verify-protocol.ts";
import { raiseFixture } from "../helpers/raised.ts";

const plain: Sheet = { format: "wk1", version: 0x406, sawEof: true, declaredDimensions: null, cells: new Map() };

describe("sheetToWire and sheetFromWire carry the widths", () => {
  it("copy both fields when the sheet has them", () => {
    const sheet: Sheet = { ...plain, columnWidths: { 0: 13, 2: 17 }, defaultColumnWidth: 9 };
    const wire = sheetToWire(sheet);
    expect(wire.columnWidths).toEqual({ 0: 13, 2: 17 });
    expect(wire.defaultColumnWidth).toBe(9);
    const back = sheetFromWire(wire);
    expect(back.columnWidths).toEqual({ 0: 13, 2: 17 });
    expect(back.defaultColumnWidth).toBe(9);
  });

  it("add no key when the sheet has none", () => {
    const wire = sheetToWire(plain);
    expect("columnWidths" in wire).toBe(false);
    expect("defaultColumnWidth" in wire).toBe(false);
  });

  it("a raised real file has the widths its parse found", async () => {
    const file = await raiseFixture("fixtures/dol-eta-dw-2002/02DW.WK1");
    const sheet = file.sheets[0]!.sheet;
    expect(sheet.columnWidths).toMatchObject({ 2: 17, 3: 15, 4: 13 });
    expect(sheet.defaultColumnWidth).toBe(9);
  });
});
