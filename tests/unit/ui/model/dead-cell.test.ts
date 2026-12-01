import { beforeAll, describe, expect, it } from "vitest";
import { deadCell } from "../../../../src/ui/model/dead-cell.ts";
import type { InputRow } from "../../../../src/verify/index.ts";
import type { RaisedFile } from "../../../../src/workers/verify-protocol.ts";
import { cellResult, raiseFixture } from "../../helpers/raised.ts";

let m21: RaisedFile;
let ksbase: RaisedFile;
beforeAll(async () => {
  [m21, ksbase] = await Promise.all([raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3"), raiseFixture("fixtures/ksbase/KSBASE.WK1")]);
});

const empty = (address: string): InputRow => ({ address, kind: "empty", value: null, cached: null });
const num = (address: string): InputRow => ({ address, kind: "number", value: { t: "num", v: 1 }, cached: { t: "num", v: 1 } });

describe("deadCell", () => {
  it("m21tab.wk3: V44 reads C44, which the file no longer holds", () => {
    // V44 = L44/C44; the file holds C45 and C46 but no C44. Column C is 2, row 44 is 43 (0-based).
    expect(deadCell(m21.sheets[0]!.verification.cells)).toEqual({ cell: "V44", col: 21, row: 43, inputs: [{ address: "C44", col: 2, row: 43 }] });
  });

  it("KSBASE.WK1 has no mismatch, so no dead cell", () => {
    expect(deadCell(ksbase.sheets[0]!.verification.cells)).toBeNull();
  });

  it("is null when the first mismatch has no empty input", () => {
    const r = cellResult(3, 0, "D1", "mismatched", 1, { inputs: [num("A1"), num("B1")] });
    expect(deadCell([r])).toBeNull();
    expect(deadCell([])).toBeNull();
  });

  it("only the first mismatched cell counts, even when a later one has an empty input", () => {
    const first = cellResult(3, 0, "D1", "mismatched", 1, { inputs: [num("A1")] });
    const later = cellResult(3, 1, "D2", "mismatched", 1, { inputs: [empty("A2")] });
    expect(deadCell([first, later])).toBeNull();
    expect(deadCell([cellResult(3, 5, "D6", "matched", 1), later])).toMatchObject({ cell: "D2", inputs: [{ address: "A2", col: 0, row: 1 }] });
  });

  it("keeps the empty inputs only, in the engine's order, at most 3", () => {
    const r = cellResult(9, 0, "J1", "mismatched", 1, { inputs: [empty("C1"), num("D1"), empty("E1"), empty("F1"), empty("G1"), empty("H1")] });
    expect(deadCell([r])!.inputs.map((i) => i.address)).toEqual(["C1", "E1", "F1"]);
  });

  it("does not change the results it reads", () => {
    const cells = m21.sheets[0]!.verification.cells;
    const before = JSON.stringify(cells);
    deadCell(cells);
    expect(JSON.stringify(cells)).toBe(before);
  });
});
