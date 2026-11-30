import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWorkbook } from "../../../src/parser/index.ts";
import { proposeRepair, verifyWorkbook } from "../../../src/verify/index.ts";

// approve-fix acceptance 5: proposing the repair on the real file leaves the verification of the
// file as found exactly as it was, cell for cell.
describe("repair on the real NOAA file (differential)", () => {
  it("verifyWorkbook before and after proposeRepair is deep-equal, and only V44 gets a proposal", () => {
    const { workbook } = parseWorkbook(new Uint8Array(readFileSync("fixtures/noaa-ala-wai-m21/m21tab.wk3")));
    const before = structuredClone(verifyWorkbook(workbook));
    const sheet = workbook.sheets[0]!.sheet;
    const proposals = before[0]!.cells.flatMap((c) => (c.status === "mismatched" ? [proposeRepair(sheet, c)] : []));
    expect(proposals.map((p) => p?.cell)).toEqual(["V44"]);
    expect(verifyWorkbook(workbook)).toEqual(before);
  });
});
