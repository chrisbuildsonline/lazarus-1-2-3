import { describe, expect, it } from "vitest";
import { verifySheet } from "../../../src/verify/index.ts";
import { raisedSheet } from "../../../src/workers/verify-protocol.ts";
import { buildSheet, call, range, type Spec } from "../helpers/build-sheet.ts";

const sum = (from: string, to: string): Spec => ({ f: call("SUM", range(from, to)), cached: 0 });
const withTyped: Record<string, Spec> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6, A3: sum("A1", "A2"), B3: 99, C3: sum("C1", "C2") };
const plain: Record<string, Spec> = { A1: 1, A2: 2, A3: sum("A1", "A2") };

describe("RaisedSheet.hardTotals (requirement 14)", () => {
  it("is present only when the sheet has a finding", () => {
    const sheet = buildSheet(withTyped);
    const raised = raisedSheet("Sheet1", sheet, verifySheet(sheet, "f.wk1"));
    expect(raised.hardTotals?.map((f) => f.address)).toEqual(["B3"]);
    const clean = buildSheet(plain);
    expect("hardTotals" in raisedSheet("Sheet1", clean, verifySheet(clean, "f.wk1"))).toBe(false);
  });

  it("leaves the verification exactly as the engine gave it (requirement 11)", () => {
    const sheet = buildSheet(withTyped);
    const verification = verifySheet(sheet, "f.wk1");
    const before = JSON.stringify(verification);
    const raised = raisedSheet("Sheet1", sheet, verification);
    expect(JSON.stringify(raised.verification)).toBe(before);
    expect(raised.verification.totals.formulas).toBe(2);
  });

  it("survives structured clone, as it crosses the worker boundary", () => {
    const sheet = buildSheet(withTyped);
    const raised = raisedSheet("Sheet1", sheet, verifySheet(sheet, "f.wk1"));
    expect(structuredClone(raised).hardTotals).toEqual(raised.hardTotals);
  });
});
