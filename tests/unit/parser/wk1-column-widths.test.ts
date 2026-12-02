// Column widths (column-widths spec), requirements 1 to 8 and 14. Hand-built records first, then the
// real fixtures, with an independent raw scan of the COLW1 and WINDOW1 records as the oracle.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWk1 } from "../../../src/parser/index.ts";

const rec = (op: number, body: number[]): number[] => [op & 255, op >> 8, body.length & 255, body.length >> 8, ...body];
const BOF = rec(0, [0x06, 0x04]);
const EOF = rec(1, []);
const colw1 = (col: number, width: number) => rec(8, [col & 255, col >> 8, width]);
const window1 = (width: number) => rec(7, [0, 0, 0, 0, 0, 0, width & 255, width >> 8, ...new Array(24).fill(0)]);
const build = (...records: number[][]) => new Uint8Array([...BOF, ...records.flat(), ...EOF]);

describe("COLW1 and WINDOW1 in a hand-built WK1", () => {
  it("reads each column width and the default width", () => {
    const { sheet, diagnostics } = parseWk1(build(window1(9), colw1(0, 13), colw1(2, 17)));
    expect(sheet.columnWidths).toEqual({ 0: 13, 2: 17 });
    expect(sheet.defaultColumnWidth).toBe(9);
    expect(diagnostics.filter((d) => d.severity !== "info")).toEqual([]);
  });

  it("does not count the two records as skipped, but still skips COLW2", () => {
    const { stats } = parseWk1(build(window1(9), colw1(0, 13), rec(10, [0, 0, 7])));
    expect(stats.skippedByOpcode[7]).toBeUndefined();
    expect(stats.skippedByOpcode[8]).toBeUndefined();
    expect(stats.skippedByOpcode[10]).toBe(1);
  });

  it("the later record for a column wins", () => {
    expect(parseWk1(build(colw1(3, 10), colw1(3, 12))).sheet.columnWidths).toEqual({ 3: 12 });
  });

  it("has neither field when the file has no such record", () => {
    const { sheet } = parseWk1(build());
    expect("columnWidths" in sheet).toBe(false);
    expect("defaultColumnWidth" in sheet).toBe(false);
  });

  it("a short COLW1 or WINDOW1 is a short-record error and stores nothing", () => {
    const { sheet, diagnostics } = parseWk1(build(rec(8, [1, 0]), rec(7, [0, 0, 0, 0, 0, 0, 9])));
    expect(sheet.columnWidths).toBeUndefined();
    expect(sheet.defaultColumnWidth).toBeUndefined();
    expect(diagnostics.filter((d) => d.code === "short-record").map((d) => [d.severity, d.opcode])).toEqual([
      ["error", 8],
      ["error", 7],
    ]);
  });

  it("a width of 0, or a default above 255, is a bad-column-width warning and stores nothing", () => {
    const { sheet, diagnostics } = parseWk1(build(colw1(1, 0), window1(0), window1(300)));
    expect(sheet.columnWidths).toBeUndefined();
    expect(sheet.defaultColumnWidth).toBeUndefined();
    const bad = diagnostics.filter((d) => d.code === "bad-column-width");
    expect(bad).toHaveLength(3);
    expect(bad.every((d) => d.severity === "warning")).toBe(true);
  });
});

/** Independent of the parser: walk the records and collect COLW1 and WINDOW1. */
function rawScan(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const widths: Record<number, number> = {};
  let defaultWidth: number | undefined;
  for (let p = 0; p + 4 <= bytes.length; ) {
    const op = v.getUint16(p, true);
    const len = v.getUint16(p + 2, true);
    const b = p + 4;
    if (op === 7 && len >= 8) defaultWidth = v.getUint16(b + 6, true);
    if (op === 8 && len >= 3) widths[v.getUint16(b, true)] = bytes[b + 2]!;
    p = b + len;
  }
  return { widths, defaultWidth };
}

const REAL: [string, Record<number, number>, number | undefined][] = [
  ["fixtures/omb-deficits-1993/HIST01Z1.WK1", { 0: 13, 1: 11, 2: 11, 3: 12, 4: 12, 5: 12, 6: 12, 7: 11, 8: 11, 9: 9 }, 9],
  ["fixtures/dol-eta-dw-2002/02DW.WK1", { 2: 17, 3: 15, 4: 13 }, 9],
  ["fixtures/dol-eta-budget-1999/TEPBAH.WK1", { 0: 2, 4: 33, 5: 10, 7: 11, 41: 9 }, 5],
  ["fixtures/ksbase/KSBASE.WK1", { 0: 5, 1: 12, 2: 7, 3: 8, 4: 2, 5: 5, 6: 6, 7: 4, 8: 5 }, 9],
  ["fixtures/census-delaware-1992/92stlde.wk1", { 0: 35, 1: 13, 2: 12, 3: 12 }, 9],
  ["fixtures/lotus123-wks/testLotus123.wks", {}, 9],
];

describe("the real fixtures", () => {
  it.each(REAL)("%s agrees with a raw scan of its records", (path, expected, def) => {
    const bytes = new Uint8Array(readFileSync(path));
    const { sheet, diagnostics } = parseWk1(bytes);
    const raw = rawScan(bytes);
    expect(sheet.columnWidths ?? {}).toEqual(raw.widths);
    expect(sheet.defaultColumnWidth).toBe(raw.defaultWidth);
    // And the values the spec quotes (requirement 14).
    expect(sheet.defaultColumnWidth).toBe(def);
    for (const [col, w] of Object.entries(expected)) expect(sheet.columnWidths?.[Number(col)]).toBe(w);
    expect(diagnostics.filter((d) => d.code === "bad-column-width" || d.code === "short-record")).toEqual([]);
  });

  it("testLotus123.wks has no COLW1, so no columnWidths key", () => {
    expect(parseWk1(new Uint8Array(readFileSync("fixtures/lotus123-wks/testLotus123.wks"))).sheet.columnWidths).toBeUndefined();
  });
});
