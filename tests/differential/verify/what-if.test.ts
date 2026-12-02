// What-if for typed totals on the real 2002 allotment table (what-if-typed-totals requirements 2, 8, 9).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWorkbook } from "../../../src/parser/index.ts";
import { findHardTotals, verifyWorkbook, whatIf, whatIfFigures } from "../../../src/verify/index.ts";

const workbook = () => parseWorkbook(new Uint8Array(readFileSync("fixtures/dol-eta-dw-2002/02DW.WK1"))).workbook;

describe("what-if on 02DW.WK1", () => {
  const sheet = workbook().sheets[0]!.sheet;
  const finding = findHardTotals(sheet).find((f) => f.address === "C64")!;
  const figures = whatIfFigures(sheet, finding);

  it("the typed PY 2001 State Total is found and its figures are listed", () => {
    expect(finding).toBeDefined();
    expect(figures.length).toBeGreaterThan(40);
  });

  it("unchanged, the would-be sum is the finding's sum and agrees", () => {
    const r = whatIf(figures, finding.value, null);
    expect(r.sum).toBe(finding.sum);
    expect(r.agrees).toBe(true);
  });

  it("changing Vermont's figure moves the sum by exactly that amount and turns the result red", () => {
    const vermont = figures.find((f) => /vermont/i.test(f.label ?? ""));
    expect(vermont, "a figure labelled Vermont").toBeDefined();
    const r = whatIf(figures, finding.value, { address: vermont!.address, value: vermont!.value + 1000 });
    expect(r.sum).toBe(finding.sum + 1000);
    expect(r.typed).toBe(1272032000);
    expect(r.agrees).toBe(false);
  });

  it("leaves the verification of the file exactly as it was (requirement 8)", () => {
    const wb = workbook();
    const before = JSON.stringify(verifyWorkbook(wb, "02DW.WK1"));
    const s = wb.sheets[0]!.sheet;
    const f = findHardTotals(s).find((x) => x.address === "C64")!;
    const figs = whatIfFigures(s, f);
    whatIf(figs, f.value, { address: figs[0]!.address, value: 1 });
    expect(JSON.stringify(verifyWorkbook(wb, "02DW.WK1"))).toBe(before);
  });
});
