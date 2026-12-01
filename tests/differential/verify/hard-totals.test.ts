import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cellKey, parseA1, parseWorkbook, type Sheet } from "../../../src/parser/index.ts";
import { findHardTotals, verifyWorkbook } from "../../../src/verify/index.ts";
import { raiseFixture } from "../../unit/helpers/raised.ts";

const FILES = [
  "ksbase/KSBASE.WK1",
  "lotus123-wks/testLotus123.wks",
  "libreoffice-wks-functions/gnome647171-1.wks",
  "dol-eta-budget-1999/TEPBAH.WK1",
  "census-delaware-1992/92stlde.wk1",
  "omb-deficits-1993/HIST01Z1.WK1",
  "format-corpus-peytrend/PEYTREND.WK3",
  "noaa-ala-wai-m3/m3.wk3",
  "noaa-ala-wai-m21/m21tab.wk3",
  "natural-earth-land/ne_110m_land.dbf",
  "dbf-table/dbf-table.dbf",
  "wk3-sheets/wk3-sheets.wk3",
  "basic-values/basic-values.wk1",
  "dates/dates.wk1",
  "formulas/formulas.wk1",
  "functions/functions.wk1",
  "labels/labels.wk1",
  "macros/macros.wk1",
  "mixed/mixed.wk1",
];

const load = (file: string) => parseWorkbook(new Uint8Array(readFileSync(`fixtures/${file}`))).workbook;

/** Requirement 23: on the real and synthetic files the detector finds nothing, per sheet, measured on 2026-12-01. */
const NONE = (f: string) => load(f).sheets.map((): string[] => []);

describe("hard-typed totals on the fixture corpus", () => {
  it("finds nothing in any of the 19 files, sheet by sheet (the real files raise no alarm)", () => {
    const actual = Object.fromEntries(FILES.map((f) => [f, load(f).sheets.map((s) => findHardTotals(s.sheet).map((x) => x.address))]));
    expect(actual).toEqual(Object.fromEntries(FILES.map((f) => [f, NONE(f)])));
  });

  it("changes no total and no cell result of any file (requirement 11)", async () => {
    for (const f of FILES) {
      const base = f.split("/").pop()!;
      const workbook = load(f);
      const before = JSON.stringify(verifyWorkbook(workbook, base));
      for (const s of workbook.sheets) findHardTotals(s.sheet);
      expect(JSON.stringify(verifyWorkbook(workbook, base)) === before, `${f}: verification after the detector ran`).toBe(true);
      // The raise worker passes the engine's verification through untouched.
      const raised = await raiseFixture(`fixtures/${f}`);
      expect(JSON.stringify(raised.sheets.map((s) => s.verification)) === before, `${f}: verification on the wire`).toBe(true);
    }
  });
});

describe("the detector sees the real encodings: TEPBAH.WK1 with one @SUM total typed over (requirement 20)", () => {
  const typedOver = (address: string, add = 0): Sheet => {
    const sheet = load("dol-eta-budget-1999/TEPBAH.WK1").sheets[0]!.sheet;
    const at = parseA1(address)!;
    const old = sheet.cells.get(cellKey(at.col, at.row))!;
    if (old.kind !== "formula") throw new Error(`${address} is not a formula`);
    const cells = new Map(sheet.cells);
    cells.set(cellKey(at.col, at.row), { kind: "number", col: at.col, row: at.row, value: old.cached + add });
    return { ...sheet, cells };
  };

  it("finds nothing in the file as it is", () => {
    expect(findHardTotals(load("dol-eta-budget-1999/TEPBAH.WK1").sheets[0]!.sheet)).toEqual([]);
  });

  it("finds J17 typed over with the number it remembered: it agrees today", () => {
    const found = findHardTotals(typedOver("J17"));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ address: "J17", axis: "column", range: "J18:J22", expected: "SUM(J18:J22)", neighbour: "H17", peers: 4, agrees: true });
  });

  it("finds J17 typed over with a number that is off, and says by how much", () => {
    const f = findHardTotals(typedOver("J17", 1))[0]!;
    expect(f.agrees).toBe(false);
    expect(f.value - f.sum).toBe(1);
    expect(f.message).toContain("1 away");
  });

  it("finds a typed multi-range total: F14 = SUM(F15:F17,F22:F25,F29:F32) typed over", () => {
    const f = findHardTotals(typedOver("F14"))[0]!;
    expect(f).toMatchObject({ address: "F14", expected: "SUM(F15:F17,F22:F25,F29:F32)", range: "F15:F17, F22:F25, F29:F32", neighbour: "H14" });
  });
});
