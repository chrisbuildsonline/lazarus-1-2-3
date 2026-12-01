import { beforeAll, describe, expect, it } from "vitest";
import { BOOT_TOTAL_MS, bootWindow, countLine, phaseAt, risenAt } from "../../../../src/ui/model/boot.ts";
import type { RaisedFile } from "../../../../src/workers/verify-protocol.ts";
import { raiseFixture } from "../../helpers/raised.ts";

let m21: RaisedFile;
let ksbase: RaisedFile;
let omb: RaisedFile;
beforeAll(async () => {
  [m21, ksbase, omb] = await Promise.all([
    raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3"),
    raiseFixture("fixtures/ksbase/KSBASE.WK1"),
    raiseFixture("fixtures/omb-deficits-1993/HIST01Z1.WK1"),
  ]);
});

describe("the boot schedule", () => {
  it("runs insert, screen, rise and count in under 4 seconds", () => {
    expect(BOOT_TOTAL_MS).toBeLessThan(4000);
    expect([0, 699, 700, 1199, 1200, 2999, 3000, 3899, 3900].map(phaseAt)).toEqual(["insert", "insert", "screen", "screen", "rise", "rise", "count", "count", "done"]);
  });

  it("raises cells only during the rise, never fewer than before, all by its end", () => {
    let last = 0;
    for (let t = 0; t <= BOOT_TOTAL_MS; t += 10) {
      const n = risenAt(t, 160);
      expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
    expect(risenAt(1199, 160)).toBe(0);
    expect(risenAt(3000, 160)).toBe(160);
    expect(risenAt(2000, 0)).toBe(0);
  });
});

describe("the window of the text screen", () => {
  it("m21tab: around V44, the mismatch, with the values exactly as stored", () => {
    const w = bootWindow(m21.sheets[0]!.sheet, m21.sheets[0]!.verification.cells);
    expect(w.cols).toHaveLength(8);
    expect(w.cols).toContain(21);
    // The file holds rows 44 to 46 only; the screen still shows 12 rows, as 1-2-3 did.
    expect(w.rows).toEqual([43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54]);
    const v44 = w.cells.find((c) => c.col === 21 && c.row === 43)!;
    // The screen shows the stored 0.012281069011234387 at its 7-character width.
    expect(v44).toMatchObject({ text: "0.01228", status: "mismatched" });
    // The mismatched cell rises last, so the boot ends on it.
    expect(v44.rank).toBe(w.formulas - 1);
    expect(w.formulas).toBe(w.cells.filter((c) => c.status !== undefined).length);
  });

  it("KSBASE: from the top left, header labels included, formulas ranked in verify order", () => {
    const w = bootWindow(ksbase.sheets[0]!.sheet, ksbase.sheets[0]!.verification.cells);
    expect(w.rows[0]).toBe(0);
    expect(w.rows.length).toBeLessThanOrEqual(12);
    expect(w.cols.length).toBeLessThanOrEqual(8);
    expect(w.cells.some((c) => c.row === 0 && c.text === "KS")).toBe(true);
    const ranks = w.cells.filter((c) => c.rank !== undefined).map((c) => c.rank!).sort((a, b) => a - b);
    expect(ranks).toEqual(ranks.map((_, i) => i));
    expect(w.formulas).toBeGreaterThan(0);
  });

  it("a file without formulas: the top left, no ranks", () => {
    const w = bootWindow(omb.sheets[0]!.sheet, omb.sheets[0]!.verification.cells, 4, 10);
    expect(w.rows[0]).toBe(0);
    expect(w.cols).toEqual([0, 1, 2, 3]);
    expect(w.formulas).toBe(0);
    // The title label runs on over the empty cells to its right, as on a DOS screen.
    expect(w.cells.find((c) => c.col === 0 && c.row === 0)).toMatchObject({ text: expect.stringMatching(/^Table 1\.1/), span: 4 });
    expect(w.cells.find((c) => c.col === 1 && c.row === 8)).toMatchObject({ text: "1160", span: 1 });
  });
});

describe("fitNumber: a number at the screen's width", () => {
  it("keeps what fits and shortens the rest the way General format did", async () => {
    const { fitNumber } = await import("../../../../src/ui/model/boot.ts");
    expect(fitNumber(1620)).toBe("1620");
    expect(fitNumber(-327347)).toBe("-327347");
    expect(fitNumber(0.25153768659966846)).toBe("0.25154");
    expect(fitNumber(0.012281069011234387)).toBe("0.01228");
    expect(fitNumber(123456789012)).toBe("1.23E11");
    for (const n of [0.1, -0.0001234567, 98765432.1, 1e-9]) expect(fitNumber(n).length).toBeLessThanOrEqual(7);
  });
});

describe("the finding line", () => {
  it("names the mismatched cell, what it remembers and the input that is gone", async () => {
    const { findingLine } = await import("../../../../src/ui/model/boot.ts");
    expect(findingLine(m21.sheets[0]!.verification.cells)).toBe("V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it.");
    expect(findingLine(ksbase.sheets[0]!.verification.cells)).toBeNull();
  });
});

describe("the count line", () => {
  it("uses the engine's totals, or the values read", () => {
    expect(countLine(ksbase.sheets[0]!.verification.totals, 0)).toBe("160 of 160 formulas matched");
    expect(countLine(m21.sheets[0]!.verification.totals, 0)).toBe("7 of 8 formulas matched · 1 mismatched");
    expect(countLine(omb.sheets[0]!.verification.totals, 990)).toBe("990 values read as stored. No formulas to check.");
  });
});
