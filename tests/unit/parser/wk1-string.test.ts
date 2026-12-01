import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bof, eof, formula, label, number } from "../../../scripts/lib/wk1-writer.ts";
import { getCell, type Cell } from "../../../src/parser/sheet.ts";
import { parseWk1 } from "../../../src/parser/wk1.ts";
import { concat, rawRecord } from "../helpers/bytes.ts";

// STRING record (opcode 0x33): format u8, col u16, row u16, text, NUL. It follows the FORMULA
// record whose stored double is the STRING pattern. Sources: Gnumeric lotus.c 1629-1668, the bytes
// of gnome647171-1.wks at 0x2fd (.kiro/specs/text-results/design.md, "Evidence").

/** The STRING pattern 0x7ff0ffffffffffff, little-endian. */
const STRING_PATTERN = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xf0, 0x7f];
/** FORMULA record at (col, row) whose stored double is the STRING pattern, with RPN `"x"` then return. */
const textFormula = (col: number, row: number, double: readonly number[] = STRING_PATTERN) =>
  rawRecord(0x0010, [0xf1, col & 0xff, col >> 8, row & 0xff, row >> 8, ...double, 4, 0, 0x06, 0x78, 0x00, 0x03]);
const stringRecord = (col: number, row: number, text: string, nul = true) =>
  rawRecord(0x0033, [0xf1, col & 0xff, col >> 8, row & 0xff, row >> 8, ...[...text].map((c) => c.charCodeAt(0)), ...(nul ? [0] : [])]);

const parse = (...records: Uint8Array[]) => parseWk1(concat(bof(0x0406), ...records, eof()));
const formulaAt = (cell: Cell | undefined) => {
  if (cell?.kind !== "formula") throw new Error("not a formula");
  return cell;
};

describe("parseWk1 STRING after a FORMULA", () => {
  it("reads the real fixture: A5 of gnome647171-1.wks holds the text Even", () => {
    const bytes = new Uint8Array(readFileSync("fixtures/libreoffice-wks-functions/gnome647171-1.wks"));
    const { sheet, diagnostics, stats } = parseWk1(bytes);
    // The record at 0x2fd is `33 00 0a 00 f1 00 00 04 00 45 76 65 6e 00`: col 0, row 4, "Even".
    expect(formulaAt(getCell(sheet, 0, 4)).text).toBe("Even");
    const withText = [...sheet.cells.values()].filter((c) => c.kind === "formula" && "text" in c);
    expect(withText).toHaveLength(1);
    expect(diagnostics.filter((d) => d.code === "orphan-string-record")).toEqual([]);
    expect(stats.skippedByOpcode[0x33]).toBeUndefined();
  });

  it("keeps the text of the STRING record on the formula that precedes it", () => {
    const { sheet, diagnostics } = parse(textFormula(2, 3), stringRecord(2, 3, "Odd"));
    const cell = formulaAt(getCell(sheet, 2, 3));
    expect(cell.text).toBe("Odd");
    expect(Number.isNaN(cell.cached)).toBe(true);
    expect(diagnostics).toEqual([]);
  });

  it("keeps the text as stored: no trimming, no case change", () => {
    const { sheet } = parse(textFormula(0, 0), stringRecord(0, 0, "  Mixed Case "));
    expect(formulaAt(getCell(sheet, 0, 0)).text).toBe("  Mixed Case ");
  });

  it("reads an empty text as the empty string, not as a missing one", () => {
    const { sheet } = parse(textFormula(0, 0), stringRecord(0, 0, ""));
    expect(formulaAt(getCell(sheet, 0, 0)).text).toBe("");
  });

  it("stops at the first NUL and reads one character per byte", () => {
    const record = rawRecord(0x0033, [0xf1, 0, 0, 0, 0, 0x41, 0xe9, 0x00, 0x42, 0x00]);
    const { sheet } = parse(textFormula(0, 0), record);
    expect(formulaAt(getCell(sheet, 0, 0)).text).toBe("A\u00e9");
  });

  it("accepts a text that ends at the end of the body without a NUL", () => {
    const { sheet } = parse(textFormula(0, 0), stringRecord(0, 0, "Even", false));
    expect(formulaAt(getCell(sheet, 0, 0)).text).toBe("Even");
  });

  it("gives a formula without a STRING record no text property at all", () => {
    const { sheet } = parse(formula(0, 0, 3.5, [0x03]), textFormula(1, 0));
    const plain = formulaAt(getCell(sheet, 0, 0));
    expect("text" in plain).toBe(false);
    expect(plain).toEqual({ kind: "formula", col: 0, row: 0, cached: 3.5, rpn: Uint8Array.from([0x03]) });
    expect("text" in formulaAt(getCell(sheet, 1, 0))).toBe(false);
  });

  it("does not count a consumed STRING record as skipped", () => {
    const { stats } = parse(textFormula(0, 0), stringRecord(0, 0, "x"));
    expect(stats.skippedRecords).toBe(0);
    expect(stats.skippedByOpcode[0x33]).toBeUndefined();
    expect(stats.records).toBe(4);
  });

  it("gives each of two text formulas its own text", () => {
    const { sheet } = parse(textFormula(0, 0), stringRecord(0, 0, "Odd"), textFormula(0, 1), stringRecord(0, 1, "Even"));
    expect(formulaAt(getCell(sheet, 0, 0)).text).toBe("Odd");
    expect(formulaAt(getCell(sheet, 0, 1)).text).toBe("Even");
  });
});

describe("parseWk1 STRING records that do not belong to a formula", () => {
  const orphans = (r: ReturnType<typeof parse>) => r.diagnostics.filter((d) => d.code === "orphan-string-record");

  it("a STRING with no record before it changes nothing and warns once", () => {
    const r = parse(stringRecord(0, 0, "x"));
    expect(r.sheet.cells.size).toBe(0);
    expect(orphans(r)).toEqual([expect.objectContaining({ severity: "warning", opcode: 0x0033 })]);
    expect(r.stats.skippedRecords).toBe(1);
    expect(r.stats.skippedByOpcode[0x33]).toBe(1);
  });

  it("a STRING after a label or a number leaves them as they are", () => {
    const r = parse(label(0, 0, "'", "hi"), stringRecord(0, 0, "x"), number(1, 0, 2));
    expect(r.sheet.cells.size).toBe(2);
    expect(orphans(r)).toHaveLength(1);
  });

  it("a record between the formula and the STRING breaks the link", () => {
    const r = parse(textFormula(0, 0), number(5, 5, 1), stringRecord(0, 0, "Even"));
    expect("text" in formulaAt(getCell(r.sheet, 0, 0))).toBe(false);
    expect(orphans(r)).toHaveLength(1);
  });

  it("a STRING for another cell is not attached", () => {
    const r = parse(textFormula(0, 0), stringRecord(0, 1, "Even"));
    expect("text" in formulaAt(getCell(r.sheet, 0, 0))).toBe(false);
    expect(orphans(r)).toHaveLength(1);
  });

  it("a STRING shorter than its 5-byte head is an orphan and does not throw", () => {
    const r = parse(textFormula(0, 0), rawRecord(0x0033, [0xf1, 0, 0, 0]));
    expect("text" in formulaAt(getCell(r.sheet, 0, 0))).toBe(false);
    expect(orphans(r)).toHaveLength(1);
  });

  it("a STRING after a formula that stores a number is not attached", () => {
    const r = parse(formula(0, 0, 3.5, [0x03]), stringRecord(0, 0, "Even"));
    expect("text" in formulaAt(getCell(r.sheet, 0, 0))).toBe(false);
    expect(orphans(r)).toHaveLength(1);
  });

  it("a STRING after a formula that stores ERR (fraction 0) is not attached", () => {
    const err = [0, 0, 0, 0, 0, 0, 0xf0, 0x7f];
    const r = parse(textFormula(0, 0, err), stringRecord(0, 0, "Even"));
    expect("text" in formulaAt(getCell(r.sheet, 0, 0))).toBe(false);
    expect(orphans(r)).toHaveLength(1);
  });

  it("the second of two STRING records is an orphan; the first one is read", () => {
    const r = parse(textFormula(0, 0), stringRecord(0, 0, "First"), stringRecord(0, 0, "Second"));
    expect(formulaAt(getCell(r.sheet, 0, 0)).text).toBe("First");
    expect(orphans(r)).toHaveLength(1);
  });

  it("a later record for the same address replaces the cell, and the text goes with the cell that precedes the STRING", () => {
    const r = parse(textFormula(0, 0), stringRecord(0, 0, "Old"), textFormula(0, 0), stringRecord(0, 0, "New"));
    expect(formulaAt(getCell(r.sheet, 0, 0)).text).toBe("New");
    expect(r.diagnostics.map((d) => d.code)).toContain("duplicate-cell");
  });

  it("a replaced text formula does not leave its text on the new cell", () => {
    const r = parse(textFormula(0, 0), stringRecord(0, 0, "Old"), formula(0, 0, 1, [0x03]));
    expect("text" in formulaAt(getCell(r.sheet, 0, 0))).toBe(false);
  });
});
