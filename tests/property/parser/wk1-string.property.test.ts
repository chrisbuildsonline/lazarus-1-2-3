import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { bof, eof } from "../../../scripts/lib/wk1-writer.ts";
import { parseWk1 } from "../../../src/parser/wk1.ts";
import { concat, rawRecord } from "../../unit/helpers/bytes.ts";

// STRING records (0x33) after a FORMULA never make the reader throw, whatever their bytes, and a
// text is only ever attached to a formula whose stored double is NaN and whose address the record names.

const STRING_PATTERN = [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xf0, 0x7f];
const formulaAt = (col: number, row: number, double: readonly number[]) =>
  rawRecord(0x0010, [0xf1, col & 0xff, col >> 8, row & 0xff, row >> 8, ...double, 4, 0, 0x06, 0x78, 0x00, 0x03]);

describe("parseWk1 STRING properties", () => {
  it("never throws on a STRING record with arbitrary body and length after a formula", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 40 }), fc.integer({ min: 0, max: 60 }), (body, length) => {
        const bytes = concat(bof(0x0406), formulaAt(0, 0, STRING_PATTERN), rawRecord(0x0033, [...body], length), eof());
        const { sheet, diagnostics } = parseWk1(bytes);
        expect(Array.isArray(diagnostics)).toBe(true);
        for (const c of sheet.cells.values()) if (c.kind === "formula" && c.text !== undefined) expect(typeof c.text).toBe("string");
      }),
    );
  });

  it("reads exactly the bytes before the first NUL as the text of the named cell", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 30 }), fc.integer({ min: 0, max: 255 }), fc.integer({ min: 0, max: 8191 }), (raw, col, row) => {
        const text = [...raw].filter((b) => b !== 0);
        const bytes = concat(bof(0x0406), formulaAt(col, row, STRING_PATTERN), rawRecord(0x0033, [0xf1, col, 0, row & 0xff, row >> 8, ...text, 0]), eof());
        const cell = [...parseWk1(bytes).sheet.cells.values()][0];
        expect(cell?.kind === "formula" && cell.text).toBe(String.fromCharCode(...text));
      }),
    );
  });

  it("never attaches text to a formula that stores a finite double", () => {
    fc.assert(
      fc.property(fc.double({ noNaN: true }), (d) => {
        const double = [...new Uint8Array(new Float64Array([d]).buffer)];
        const bytes = concat(bof(0x0406), formulaAt(0, 0, double), rawRecord(0x0033, [0xf1, 0, 0, 0, 0, 0x41, 0]), eof());
        const cell = [...parseWk1(bytes).sheet.cells.values()][0];
        expect(cell !== undefined && "text" in cell).toBe(false);
      }),
    );
  });
});
