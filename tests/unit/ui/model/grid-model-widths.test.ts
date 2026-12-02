// Column widths in the grid model (column-widths spec, requirements 9, 12, 13 and 15).
import { describe, expect, it } from "vitest";
import type { Cell } from "../../../../src/parser/index.ts";
import { buildGridModel } from "../../../../src/ui/model/grid-model.ts";
import { handBuilt, raiseFixture } from "../../helpers/raised.ts";

const number = (col: number, row: number, value: number): Cell => ({ kind: "number", col, row, value });

describe("buildGridModel with stored widths", () => {
  it("02DW.WK1: C is 17 characters, so C64 shows 1,272,032,000 whole, not 1.2720E9", async () => {
    const m = buildGridModel(await raiseFixture("fixtures/dol-eta-dw-2002/02DW.WK1"));
    expect(m.columns.chars(2)).toBe(17);
    expect(m.columns.px(2)).toBe(212);
    expect(m.columns.chars(0)).toBe(9);
    const c64 = m.at(2, 63);
    expect(c64.text).toBe("1,272,032,000");
    expect(c64.short).toBeUndefined();
  });

  it("HIST01Z1.WK1: the columns have the widths the file stored", async () => {
    const m = buildGridModel(await raiseFixture("fixtures/omb-deficits-1993/HIST01Z1.WK1"));
    expect([0, 1, 3, 9].map(m.columns.chars)).toEqual([13, 11, 12, 9]);
    expect(m.columns.total).toBe(Array.from({ length: m.cols }, (_, c) => m.columns.px(c)).reduce((a, b) => a + b, 0));
  });

  it("TEPBAH.WK1: a column with no COLW1 takes the file's default of 5", async () => {
    const m = buildGridModel(await raiseFixture("fixtures/dol-eta-budget-1999/TEPBAH.WK1"));
    expect(m.columns.chars(4)).toBe(33);
    expect(m.columns.chars(39)).toBe(5);
    // F13 (column F is 10 characters) still shows 2,914,210 whole.
    expect(m.at(5, 12)).toMatchObject({ text: "2,914,210" });
    expect(m.at(5, 12).short).toBeUndefined();
  });

  it("a number that does not fit its column is shortened; the stored digits stay in text", () => {
    const file = handBuilt([number(0, 0, 123456789), number(1, 0, 123456789), number(2, 0, 123456789)], []);
    file.sheets[0]!.sheet.columnWidths = { 0: 5, 1: 13 };
    const m = buildGridModel(file);
    expect(m.at(0, 0).text).toBe("123,456,789");
    expect(m.at(0, 0).short).toBeDefined();
    expect(m.at(0, 0).short!.length).toBeLessThanOrEqual(4);
    expect(m.at(1, 0).short).toBeUndefined();
    // Column C has no width: the default 9 holds 8 characters, plus one for a whole number's separators.
    expect(m.at(2, 0).short).toBeDefined();
  });
});

describe("buildGridModel without widths is as before", () => {
  it("every column is 112 px and 9 characters", async () => {
    const m = buildGridModel(await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3"));
    for (let c = 0; c < m.cols; c++) expect(m.columns.px(c)).toBe(112);
    expect(m.columns.total).toBe(m.cols * 112);
    expect(m.at(21, 43)).toMatchObject({ text: "0.012281069011234387", short: "0.012281" });
  });

  it("the file's default width applies to every column without a COLW1", () => {
    const file = handBuilt([number(0, 0, 1), number(3, 0, 1)], []);
    file.sheets[0]!.sheet.defaultColumnWidth = 5;
    expect(buildGridModel(file).columns.px(2)).toBe(62);
  });
});
