import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cellKey, parseWk1, type Cell, type Sheet } from "../../../src/parser/index.ts";
import { classifySheet } from "../../../src/verify/classify.ts";
import { proposeRepair, verifyBytes } from "../../../src/verify/index.ts";
import { str } from "../../../src/verify/value.ts";
import { bin, buildSheet, n, ref, type Spec } from "../helpers/build-sheet.ts";
import { type Expr } from "../../../src/formula/index.ts";

const text = (value: string): Expr => ({ type: "string", value });
/** A stored double that is not a number, as a formula with a text result stores. */
const NAN = Number.NaN;

/** A sheet where the given formula cells carry the text the file stored for them. */
function withText(sheet: Sheet, stored: Record<string, string>): Sheet {
  const cells = new Map(sheet.cells);
  for (const [address, value] of Object.entries(stored)) {
    const col = address.charCodeAt(0) - 65;
    const row = Number(address.slice(1)) - 1;
    const cell = cells.get(cellKey(col, row)) as Extract<Cell, { kind: "formula" }>;
    cells.set(cellKey(col, row), { ...cell, text: value });
  }
  return { ...sheet, cells };
}

const resultsOf = (specs: Record<string, Spec>, stored: Record<string, string>) =>
  new Map(classifySheet(withText(buildSheet(specs), stored)).map((r) => [r.address, r]));

describe("text results (text-results requirements 9 to 14, 17)", () => {
  it("equal stored text is matched, exact, with both values as strings", () => {
    const r = resultsOf({ A1: { f: text("Even"), cached: NAN } }, { A1: "Even" }).get("A1")!;
    expect(r).toMatchObject({ status: "matched", reason: { code: "exact" }, cached: str("Even"), recalculated: str("Even") });
  });

  it("different stored text is mismatched, value-differs", () => {
    const r = resultsOf({ A1: { f: text("Odd"), cached: NAN } }, { A1: "Even" }).get("A1")!;
    expect(r).toMatchObject({ status: "mismatched", reason: { code: "value-differs" }, cached: str("Even"), recalculated: str("Odd") });
    expect(r.reason.message).toBe('Recalculating this formula gives "Odd", but the file stores "Even".');
  });

  it("no stored text stays unverifiable, string-result, and the cached value is null", () => {
    const r = resultsOf({ A1: { f: text("Odd"), cached: NAN } }, {}).get("A1")!;
    expect(r).toMatchObject({ status: "unverifiable", reason: { code: "string-result" }, cached: null, recalculated: str("Odd") });
  });

  it("a text formula whose stored double is a number stays string-result", () => {
    const r = resultsOf({ A1: { f: text("Odd"), cached: 0 } }, {}).get("A1")!;
    expect(r).toMatchObject({ status: "unverifiable", reason: { code: "string-result" } });
  });

  it("a number result against stored text is mismatched", () => {
    const r = resultsOf({ A1: { f: bin("add", n(1), n(2)), cached: NAN } }, { A1: "3" }).get("A1")!;
    expect(r).toMatchObject({ status: "mismatched", reason: { code: "value-differs" }, cached: str("3") });
  });

  it("a formula that reads a text-result cell behaves as it did without the stored text, whatever the text", () => {
    const specs: Record<string, Spec> = { A1: { f: text("Even"), cached: NAN }, B1: { f: bin("add", ref("A1"), n(1)), cached: 1 } };
    const without = resultsOf(specs, {}).get("B1")!;
    expect(without).toMatchObject({ status: "unverifiable", reason: { code: "depends-on-unverifiable" } });
    for (const stored of ["Even", "Odd", ""]) expect(resultsOf(specs, { A1: stored }).get("B1")).toEqual(without);
  });

  it("proposeRepair gives nothing for a mismatched text cell, and other formulas keep their standing", () => {
    const sheet = withText(buildSheet({ A1: { f: text("Odd"), cached: NAN }, B1: 4, C1: { f: bin("add", ref("B1"), n(1)), cached: 5 } }), { A1: "Even" });
    const results = classifySheet(sheet);
    expect(results.find((r) => r.address === "A1")!.status).toBe("mismatched");
    expect(proposeRepair(sheet, results.find((r) => r.address === "A1")!)).toBeNull();
    expect(results.find((r) => r.address === "C1")!.status).toBe("matched");
  });
});

describe("gnome647171-1.wks (the real text result)", () => {
  const path = "fixtures/libreoffice-wks-functions/gnome647171-1.wks";
  const bytes = () => new Uint8Array(readFileSync(path));

  it("A5 is matched, exact, with the stored text Even", () => {
    const { verification } = verifyBytes(bytes(), path);
    const a5 = verification.cells.find((c) => c.address === "A5")!;
    expect(a5).toMatchObject({ status: "matched", reason: { code: "exact" }, cached: str("Even"), recalculated: str("Even") });
    expect(a5.lotusFormula).toBe('@IF(@MOD(A4,2)=1,"Odd","Even")');
  });

  it("all 4 formulas are matched", () => {
    const { totals } = verifyBytes(bytes(), path).verification;
    expect(totals).toMatchObject({ formulas: 4, matched: 4, mismatched: 0, unverifiable: 0 });
  });

  it("changing the stored text to Odd makes A5 mismatched and nothing else moves", () => {
    const parsed = parseWk1(bytes());
    const a5 = parsed.sheet.cells.get(cellKey(0, 4)) as Extract<Cell, { kind: "formula" }>;
    const changed: Sheet = { ...parsed.sheet, cells: new Map(parsed.sheet.cells).set(cellKey(0, 4), { ...a5, text: "Odd" }) };
    const results = classifySheet(changed);
    expect(results).toHaveLength(4);
    expect(results.find((r) => r.address === "A5")!.status).toBe("mismatched");
    expect(results.filter((r) => r.address !== "A5").map((r) => r.status)).toEqual(["matched", "matched", "matched"]);
  });
});
