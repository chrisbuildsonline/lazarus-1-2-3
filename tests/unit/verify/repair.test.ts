import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWorkbook } from "../../../src/parser/index.ts";
import { classifySheet, type CellResult } from "../../../src/verify/classify.ts";
import { proposeRepair } from "../../../src/verify/repair.ts";
import { verifyWorkbook } from "../../../src/verify/index.ts";
import { withinTolerance } from "../../../src/verify/tolerance.ts";
import { bin, buildSheet, call, n, range, ref, type Spec } from "../helpers/build-sheet.ts";

const cellOf = (cells: CellResult[], address: string) => cells.find((c) => c.address === address)!;

function synthetic(specs: Record<string, Spec>, address: string) {
  const sheet = buildSheet(specs);
  const result = cellOf(classifySheet(sheet), address);
  return { sheet, result, proposal: proposeRepair(sheet, result) };
}

describe("proposeRepair on the real NOAA mismatch (m21tab.wk3 V44 = L44/C44, C44 empty)", () => {
  const { workbook } = parseWorkbook(new Uint8Array(readFileSync("fixtures/noaa-ala-wai-m21/m21tab.wk3")));
  const sheet = workbook.sheets[0]!.sheet;
  const v44 = cellOf(verifyWorkbook(workbook)[0]!.cells, "V44");

  it("restores C44 to the one value that gives the remembered result", () => {
    expect(v44.status).toBe("mismatched");
    const p = proposeRepair(sheet, v44)!;
    expect(p).not.toBeNull();
    expect(p.cell).toBe("V44");
    expect(p.input.address).toBe("C44");
    expect(p.value).toBe(0.176 / 0.012281069011234387);
    expect(p.solve).toBe("C44 = L44 / V44");
    expect(p.arithmetic).toBe("0.176 / 0.012281069011234387");
  });

  it("rechecks the formula with the restored input and it matches", () => {
    const p = proposeRepair(sheet, v44)!;
    expect(p.remembered).toBe(0.012281069011234387);
    expect(withinTolerance(p.recheck, p.remembered)).toBe(true);
    expect(["exact", "within-tolerance"]).toContain(p.reason.code);
  });

  it("names the nearest values in the same column as a plausibility check", () => {
    const p = proposeRepair(sheet, v44)!;
    expect(p.neighbours).toEqual([
      { address: "C45", value: 13.158 },
      { address: "C46", value: 14.688 },
    ]);
  });

  it("never changes the sheet it was given", () => {
    const before = sheet.cells.size;
    proposeRepair(sheet, v44);
    expect(sheet.cells.size).toBe(before);
    expect(sheet.cells.has(2 + 43 * 65536)).toBe(false);
  });
});

describe("proposeRepair inverts + - * / and unary minus along the path to the one empty input", () => {
  it("(A1 - B1) * 2 remembered 8 with B1 empty: B1 = 6", () => {
    const { proposal } = synthetic({ A1: 10, C1: { f: bin("mul", { type: "paren", inner: bin("sub", ref("A1"), ref("B1")) }, n(2)), cached: 8 } }, "C1");
    expect(proposal?.input.address).toBe("B1");
    expect(proposal?.value).toBe(6);
    // The helper writes absolute references, which Lotus prints with $.
    expect(proposal?.solve).toBe("B1 = $A$1 - (C1 / 2)");
  });

  it("-B1 + 3 remembered 5: B1 = -2", () => {
    const { proposal } = synthetic({ C1: { f: bin("add", { type: "unary", op: "neg", arg: ref("B1") }, n(3)), cached: 5 } }, "C1");
    expect(proposal?.value).toBe(-2);
  });

  it("A1 / B1 where the other side is itself a formula uses its recalculated value", () => {
    const { proposal } = synthetic({ A1: 4, A2: { f: bin("mul", ref("A1"), n(3)), cached: 12 }, C1: { f: bin("div", ref("A2"), ref("B1")), cached: 3 } }, "C1");
    expect(proposal?.value).toBe(4);
    expect(proposal?.arithmetic).toBe("12 / 3");
  });
});

describe("proposeRepair proposes nothing it cannot prove", () => {
  it("a matched cell", () => {
    expect(synthetic({ A1: 2, C1: { f: bin("mul", ref("A1"), n(2)), cached: 4 } }, "C1").proposal).toBeNull();
  });

  it("two empty inputs", () => {
    expect(synthetic({ C1: { f: bin("add", ref("A1"), ref("B1")), cached: 5 } }, "C1").proposal).toBeNull();
  });

  it("an empty input read through a range", () => {
    expect(synthetic({ A1: 1, C1: { f: call("SUM", range("A1", "B1")), cached: 5 } }, "C1").proposal).toBeNull();
  });

  it("an empty input read twice", () => {
    expect(synthetic({ C1: { f: bin("mul", ref("B1"), ref("B1")), cached: 9 } }, "C1").proposal).toBeNull();
  });

  it("a mismatch with every input present", () => {
    expect(synthetic({ A1: 2, C1: { f: bin("mul", ref("A1"), n(2)), cached: 5 } }, "C1").proposal).toBeNull();
  });

  it("a division whose remembered result is 0 (no finite input gives it)", () => {
    expect(synthetic({ A1: 3, C1: { f: bin("div", ref("A1"), ref("B1")), cached: 0 } }, "C1").proposal).toBeNull();
  });

  it("an operator it does not invert (power)", () => {
    expect(synthetic({ C1: { f: bin("pow", ref("B1"), n(2)), cached: 9 } }, "C1").proposal).toBeNull();
  });
});

describe("the decision log (append-only, last decision in force)", () => {
  it("approve, reject, undo, undo folds back to proposed; a no-op returns the same log", async () => {
    const { emptyLog, approveRepair, rejectRepair, undoRepair, repairState, decidedAt } = await import("../../../src/verify/repair.ts");
    const a = approveRepair(emptyLog, "A!V44", "t1");
    expect(repairState(a, "A!V44")).toBe("approved");
    expect(approveRepair(a, "A!V44", "t2")).toBe(a);
    const r = rejectRepair(a, "A!V44", "t3");
    expect(repairState(r, "A!V44")).toBe("rejected");
    expect(decidedAt(r, "A!V44")).toBe("t3");
    const u = undoRepair(r, "A!V44", "t4");
    expect(repairState(u, "A!V44")).toBe("approved");
    expect(decidedAt(u, "A!V44")).toBe("t1");
    const p = undoRepair(u, "A!V44", "t5");
    expect(repairState(p, "A!V44")).toBe("proposed");
    expect(undoRepair(p, "A!V44", "t6")).toBe(p);
    expect(p.events.map((e) => e.action)).toEqual(["approve", "reject", "undo", "undo"]);
    expect(repairState(p, "A!T44")).toBe("proposed");
  });

  it("after-repair totals count a repaired cell as repaired, never as matched", async () => {
    const { afterRepairTotals } = await import("../../../src/verify/repair.ts");
    const t = { formulas: 8, matched: 7, mismatched: 1, unverifiable: 0, exact: 4, withinTolerance: 3, byReason: {} };
    expect(afterRepairTotals(t, 1)).toEqual({ formulas: 8, matched: 7, repaired: 1, mismatched: 0, unverifiable: 0 });
  });
});

describe("proposeRepair refuses a restore that would change another cell (approve-fix requirement 8)", () => {
  it("B1 restored to 6 would turn D1 (B1*2, stored 0 while B1 was empty) from matched to mismatched", () => {
    const sheet = buildSheet({ A1: 10, C1: { f: bin("sub", ref("A1"), ref("B1")), cached: 4 }, D1: { f: bin("mul", ref("B1"), n(2)), cached: 0 } });
    const cells = classifySheet(sheet);
    expect(cellOf(cells, "D1").status).toBe("matched");
    expect(proposeRepair(sheet, cellOf(cells, "C1"))).toBeNull();
  });
});
