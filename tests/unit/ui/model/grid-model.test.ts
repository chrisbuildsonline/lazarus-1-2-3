// The grid's view of a raised file: used range, display text, alignment and accessible names (requirements 33 to 35).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWk1, type Cell } from "../../../../src/parser/index.ts";
import { buildGridModel, cellLabel, columnLetters, type DisplayCell } from "../../../../src/ui/model/grid-model.ts";
import { cellResult as result, handBuilt, raiseFixture } from "../../helpers/raised.ts";

const KSBASE = "fixtures/ksbase/KSBASE.WK1";

const formula = (col: number, row: number, cached: number): Cell => ({ kind: "formula", col, row, cached, rpn: new Uint8Array([3]) });
const label = (col: number, row: number, prefix: string, text: string): Cell => ({ kind: "label", col, row, prefix, text });

describe("buildGridModel on KSBASE", () => {
  it("covers every parsed cell as its used range, not the declared dimensions", async () => {
    const model = buildGridModel(await raiseFixture(KSBASE));
    const cells = [...parseWk1(new Uint8Array(readFileSync(KSBASE))).sheet.cells.values()];
    expect(model.cols).toBe(Math.max(...cells.map((c) => c.col)) + 1);
    expect(model.rows).toBe(Math.max(...cells.map((c) => c.row)) + 1);
    for (const c of cells) expect(model.at(c.col, c.row).kind).not.toBe("empty");
  });

  it("gives label text, formatted numbers and formula status (manifest values)", async () => {
    const model = buildGridModel(await raiseFixture(KSBASE));
    expect(model.at(0, 0)).toMatchObject({ kind: "label", text: "OBSERV" });
    expect(model.at(1, 2)).toMatchObject({ kind: "number", text: "35,249", align: "right", status: null });
    // O3: formula with cached 0.25153768659966846 (manifest).
    expect(model.at(14, 2)).toMatchObject({ kind: "formula", status: "matched", text: "0.25153768659966846" });
  });

  it("shares one object for every empty cell", async () => {
    const model = buildGridModel(await raiseFixture(KSBASE));
    expect(model.at(25, 98).kind).toBe("empty");
    expect(model.at(25, 98)).toBe(model.at(300, 9000));
  });

  it("has one status per formula cell: the count equals verification.totals.formulas", async () => {
    const file = await raiseFixture(KSBASE);
    const model = buildGridModel(file);
    let withStatus = 0;
    for (let row = 0; row < model.rows; row++) for (let col = 0; col < model.cols; col++) if (model.at(col, row).kind === "formula" && model.at(col, row).status !== null) withStatus++;
    expect(withStatus).toBe(file.sheets[0]!.verification.totals.formulas);
    expect(model.formulaCells).toBe(file.sheets[0]!.verification.cells);
  });

  it("names cells for assistive technology", async () => {
    const model = buildGridModel(await raiseFixture(KSBASE));
    expect(cellLabel("A1", model.at(0, 0))).toBe("A1, OBSERV");
    expect(cellLabel("B3", model.at(1, 2))).toBe("B3, 35,249");
    expect(cellLabel("O3", model.at(14, 2))).toBe("O3, 0.251538, stored 0.25153768659966846, Matched");
    expect(cellLabel("Z99", model.at(25, 98))).toBe("Z99, empty");
  });
});

describe("hand-built sheets", () => {
  it("a formula cell with no stored value reads 'no stored value'", () => {
    const model = buildGridModel(handBuilt([formula(1, 1, NaN)], [result(1, 1, "B2", "unverifiable", null)]));
    expect(cellLabel("B2", model.at(1, 1))).toBe("B2, no stored value, Unverifiable");
  });

  it("maps label prefixes to alignment", () => {
    const cells = [label(0, 0, "'", "a"), label(1, 0, '"', "b"), label(2, 0, "^", "c"), label(3, 0, "\\", "d"), label(4, 0, "|", "e")];
    const model = buildGridModel(handBuilt(cells, []));
    expect([0, 1, 2, 3, 4].map((c) => (model.at(c, 0) as DisplayCell).align)).toEqual(["left", "right", "center", "left", "left"]);
  });

  it("rowsWithStatus lists the rows that hold a cell of that status", () => {
    const file = handBuilt(
      [formula(2, 0, 6), formula(2, 4, 1), formula(3, 4, 1)],
      [result(2, 0, "C1", "matched", 6), result(2, 4, "C5", "mismatched", 1), result(3, 4, "D5", "mismatched", 1)],
    );
    const model = buildGridModel(file);
    expect(model.rowsWithStatus("mismatched")).toEqual([4]);
    expect(model.rowsWithStatus("matched")).toEqual([0]);
    expect(model.rowsWithStatus("unverifiable")).toEqual([]);
  });
});

describe("columnLetters", () => {
  it("names columns like Lotus", () => {
    expect([0, 25, 26, 255].map(columnLetters)).toEqual(["A", "Z", "AA", "IV"]);
  });
});

describe("the dead cell in the grid model (dead-cell spec)", () => {
  const M21 = "fixtures/noaa-ala-wai-m21/m21tab.wk3";

  it("m21tab.wk3: C44 is a ghost that names the cell that reads it", async () => {
    const model = buildGridModel(await raiseFixture(M21));
    // Column C is 2, row 44 is 43 (0-based); the file holds C45 and C46 but no C44.
    const c44 = model.at(2, 43);
    expect(c44).toMatchObject({ kind: "empty", text: "", status: null, ghost: "V44" });
    expect(cellLabel("C44", c44)).toBe("C44, empty. Input of V44 that the file no longer holds.");
    expect(model.at(2, 44).ghost).toBeUndefined();
    expect(cellLabel("C45", model.at(2, 44))).toBe("C45, 13.158");
  });

  it("after an approved repair C44 is the restored number, not a ghost; after undo it is the ghost again", async () => {
    const { approveRepair, emptyLog, undoRepair } = await import("../../../../src/verify/repair.ts");
    const { withRepairs } = await import("../../../../src/ui/model/repairs.ts");
    const file = await raiseFixture(M21);
    const approved = approveRepair(emptyLog, "A!V44", "2026-12-01T00:00:00.000Z");
    const restored = buildGridModel(withRepairs(file, approved)).at(2, 43);
    expect(restored).toMatchObject({ kind: "number", restored: true, text: "14.331" });
    expect(restored.ghost).toBeUndefined();
    const undone = buildGridModel(withRepairs(file, undoRepair(approved, "A!V44", "2026-12-01T00:01:00.000Z"))).at(2, 43);
    expect(undone).toMatchObject({ kind: "empty", ghost: "V44" });
  });

  it("KSBASE has no ghost, and a mismatch whose inputs are all present has none", async () => {
    const ks = buildGridModel(await raiseFixture(KSBASE));
    for (let row = 0; row < ks.rows; row++) for (let col = 0; col < ks.cols; col++) expect(ks.at(col, row).ghost).toBeUndefined();
    const full = handBuilt([formula(2, 0, 1)], [result(2, 0, "C1", "mismatched", 1, { inputs: [{ address: "A1", kind: "number", value: { t: "num", v: 1 }, cached: { t: "num", v: 1 } }] })]);
    expect(buildGridModel(full).at(0, 0).ghost).toBeUndefined();
  });

  it("a label next to the ghost does not run over it", () => {
    // B1 is a label; C1 is the ghost of D1's input; D1 reads it.
    const file = handBuilt(
      [label(1, 0, "'", "A long label"), formula(3, 0, 1)],
      [result(3, 0, "D1", "mismatched", 1, { inputs: [{ address: "C1", kind: "empty", value: null, cached: null }] })],
    );
    const model = buildGridModel(file);
    expect(model.at(2, 0).ghost).toBe("D1");
    expect(model.at(1, 0).span).toBeUndefined();
  });
});

describe("long numbers in the grid (General format at the column's width)", () => {
  it("keeps a whole number's separators while it fits, shortens a long fraction", async () => {
    const { raiseFixture } = await import("../../helpers/raised.ts");
    const dol = await raiseFixture("fixtures/dol-eta-budget-1999/TEPBAH.WK1");
    const g = buildGridModel(dol);
    const f13 = g.at(5, 12);
    expect(f13.text).toBe("2,914,210");
    expect(f13.short).toBeUndefined();
    const m21 = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
    expect(buildGridModel(m21).at(21, 43)).toMatchObject({ text: "0.012281069011234387", short: "0.012281" });
  });
});

describe("typed totals in the grid (fix round 4)", () => {
  it("02DW.WK1: C64 and C73, typed beside @SUM totals, are marked and say so; D64 is not", async () => {
    const { raiseFixture } = await import("../../helpers/raised.ts");
    const file = await raiseFixture("fixtures/dol-eta-dw-2002/02DW.WK1");
    const m = buildGridModel(file);
    expect(m.at(2, 63).typedTotal).toBe(true);
    expect(m.at(2, 72).typedTotal).toBe(true);
    expect(m.at(3, 63).typedTotal).toBeUndefined();
    expect(m.at(2, 62).typedTotal).toBeUndefined();
    expect(cellLabel("C64", m.at(2, 63))).toMatch(/^C64, .*1,272,032,000, typed total$/);
  });
});

describe("cell formats in the grid (fix round 6)", () => {
  it("02DW.WK1: F60 shows the percent the file stored, C64 its comma format; the label keeps every digit", async () => {
    const file = await raiseFixture("fixtures/dol-eta-dw-2002/02DW.WK1");
    const m = buildGridModel(file);
    expect(m.at(5, 59).short).toBe("152.53%");
    expect(m.at(2, 63).short ?? m.at(2, 63).text).toBe("1,272,032,000");
    expect(cellLabel("F60", m.at(5, 59))).toContain("152.53%");
  });
});
