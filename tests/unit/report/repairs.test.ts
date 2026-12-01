import { describe, expect, it } from "vitest";
import { buildReport, renderReportHtml, serializeReportJson } from "../../../src/report/index.ts";
import { repairExport } from "../../../src/ui/model/repairs.ts";
import { approveRepair, emptyLog, rejectRepair } from "../../../src/verify/repair.ts";
import { raiseFixture } from "../helpers/raised.ts";

const scalars = { fileName: "m21tab.wk3", sha256: "a".repeat(64), byteLength: 1, toolVersion: "0.0.0" };

describe("repairs in the provenance report (approve-fix 26 to 28)", () => {
  it("adds a repairs section; totals and rows stay as found", async () => {
    const m21 = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
    const sheets = m21.sheets.map((s) => ({ name: s.name, verification: s.verification, values: s.sheet.cells.length }));
    const plain = buildReport({ ...scalars, format: "wk3", sheets });
    const log = rejectRepair(approveRepair(emptyLog, "A!V44", "t1"), "A!V44", "t2");
    const withRepairs = buildReport({ ...scalars, format: "wk3", sheets, ...repairExport(m21, approveRepair(emptyLog, "A!V44", "t1")).report });
    expect(withRepairs.totals).toEqual(plain.totals);
    expect(withRepairs.rows).toEqual(plain.rows);
    expect(withRepairs.repairs?.after).toEqual({ formulas: 8, matched: 7, repaired: 1, mismatched: 0, unverifiable: 0 });
    const html = renderReportHtml(withRepairs);
    expect(html).toContain("Repaired cells are not counted as matched.");
    expect(html).toContain("C44 = L44 / V44");
    expect(JSON.parse(serializeReportJson(withRepairs)).repairs.events).toEqual([{ id: "A!V44", action: "approve", at: "t1" }]);
    const rejected = buildReport({ ...scalars, format: "wk3", sheets, ...repairExport(m21, log).report });
    expect(rejected.repairs?.items[0]?.state).toBe("rejected");
    expect(renderReportHtml(rejected)).toContain("Rejected");
  });

  it("no decisions: byte-identical to the report without the feature", async () => {
    const m21 = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
    const sheets = m21.sheets.map((s) => ({ name: s.name, verification: s.verification, values: s.sheet.cells.length }));
    const plain = buildReport({ ...scalars, format: "wk3", sheets });
    const none = buildReport({ ...scalars, format: "wk3", sheets, ...repairExport(m21, emptyLog).report });
    expect(renderReportHtml(none)).toBe(renderReportHtml(plain));
    expect(serializeReportJson(none)).toBe(serializeReportJson(plain));
  });
});

describe("the report's after-repair figure", () => {
  it("uses tenths like the app: 87.5% as found, 100.0% after repair", async () => {
    const m21 = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
    const sheets = m21.sheets.map((s) => ({ name: s.name, verification: s.verification, values: s.sheet.cells.length }));
    const html = renderReportHtml(buildReport({ ...scalars, format: "wk3", sheets, ...repairExport(m21, approveRepair(emptyLog, "A!V44", "t1")).report }));
    expect(html).toContain(">87.5%<");
    expect(html).toContain("100.0% after repair");
  });
});
