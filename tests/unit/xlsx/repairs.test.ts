import { describe, expect, it } from "vitest";
import { approveRepair, emptyLog } from "../../../src/verify/repair.ts";
import { repairExport } from "../../../src/ui/model/repairs.ts";
import { sheetFromWire } from "../../../src/workers/verify-protocol.ts";
import { writeXlsx } from "../../../src/xlsx/index.ts";
import { raiseFixture } from "../helpers/raised.ts";
import { readXlsx } from "../helpers/xlsx-readback.ts";

describe("an approved repair in the XLSX (approve-fix requirement 24)", () => {
  it("C44 holds the back-solved value with its note; V44 keeps its formula, stored result and gets a note", async () => {
    const m21 = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
    const log = approveRepair(emptyLog, "A!V44", "2026-11-30T22:00:00.000Z");
    const out = repairExport(m21, log);
    const s = m21.sheets[0]!;
    const { bytes } = await writeXlsx({ sheets: [{ name: s.name, sheet: sheetFromWire(out.sheets[0]!.sheet), verification: s.verification, notes: out.sheets[0]!.notes }] });
    const read = await readXlsx(bytes);
    expect(read.cells.get("C44")).toMatchObject({ value: 0.176 / 0.012281069011234387 });
    expect(read.cells.get("C44")!.note).toMatch(/^Back-solved by Lazarus 1-2-3 from the result this file remembers for V44/);
    expect(read.cells.get("V44")).toMatchObject({ formula: "L44/C44", result: 0.012281069011234387 });
    expect(read.cells.get("V44")!.note).toMatch(/Mismatched as found: C44 was empty/);
  });

  it("no notes given: the same bytes as before", async () => {
    const m21 = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
    const s = m21.sheets[0]!;
    const plain = await writeXlsx({ sheets: [{ name: s.name, sheet: sheetFromWire(s.sheet), verification: s.verification }] });
    const empty = await writeXlsx({ sheets: [{ name: s.name, sheet: sheetFromWire(s.sheet), verification: s.verification, notes: {} }] });
    expect(Buffer.from(empty.bytes).equals(Buffer.from(plain.bytes))).toBe(true);
  });
});
