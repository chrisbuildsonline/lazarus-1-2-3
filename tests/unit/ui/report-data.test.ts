// buildReportData: the report the Report tab shows is the report the downloads carry (report-tab
// requirements 7, 10 and 11). Expected values come from the JSON download of the same inputs.
import { beforeAll, describe, expect, it } from "vitest";
import { approve, buildQueue, type MacroQueue } from "../../../src/macro/index.ts";
import { buildDownload, buildReportData } from "../../../src/ui/io/downloads.ts";
import { approveRepair, emptyLog } from "../../../src/verify/repair.ts";
import type { RaisedFile } from "../../../src/workers/verify-protocol.ts";
import { raiseFixture } from "../helpers/raised.ts";

const NO_HASH = "This browser cannot fingerprint the file here. Use https or localhost.";
const T = "2026-12-01T10:00:00.000Z";

let ksbase: RaisedFile;
let m21: RaisedFile;
let macros: RaisedFile;
beforeAll(async () => {
  [ksbase, m21, macros] = await Promise.all([raiseFixture("fixtures/ksbase/KSBASE.WK1"), raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3"), raiseFixture("fixtures/macros/macros.wk1")]);
});

const queueOf = (file: RaisedFile, at: string | null = null): MacroQueue => buildQueue({ macros: file.macros, sheets: file.sheets.map((s) => ({ name: s.name, cells: s.verification.cells })) }, at);

async function jsonOf(file: RaisedFile, queue?: MacroQueue, repairs = emptyLog) {
  const r = await buildDownload("report-json", file, "1.2.3", queue, repairs);
  if (!r.ok) throw new Error(r.reason);
  return JSON.parse(r.download.data as string);
}

describe("buildReportData", () => {
  it("is the report of the JSON download, value for value (KSBASE.WK1)", async () => {
    const r = await buildReportData(ksbase, "1.2.3");
    if (!r.ok) throw new Error(r.reason);
    expect(JSON.parse(JSON.stringify(r.report))).toEqual(await jsonOf(ksbase));
    expect(r.report.rows).toHaveLength(160);
    expect(r.report.totals).toMatchObject({ formulas: 160, matched: 160, mismatched: 0, unverifiable: 0 });
    expect(r.report.tool.version).toBe("1.2.3");
  });

  it("carries the repair log, and nothing about repairs while there is none (m21tab.wk3)", async () => {
    const none = await buildReportData(m21, "1.2.3");
    if (!none.ok) throw new Error(none.reason);
    expect(none.report.repairs).toBeUndefined();
    expect(none.report.totals).toMatchObject({ formulas: 8, matched: 7, mismatched: 1, unverifiable: 0 });

    const log = approveRepair(emptyLog, "A!V44", T);
    const done = await buildReportData(m21, "1.2.3", undefined, log);
    if (!done.ok) throw new Error(done.reason);
    expect(JSON.parse(JSON.stringify(done.report))).toEqual(await jsonOf(m21, undefined, log));
    expect(done.report.repairs?.items[0]).toMatchObject({ sheet: "A", cell: "V44", input: "C44", state: "approved" });
    expect(done.report.repairs?.events).toHaveLength(1);
    // As found stays as found.
    expect(done.report.totals).toEqual(none.report.totals);
  });

  it("carries the person's macro decisions (macros.wk1)", async () => {
    const queue = queueOf(macros);
    expect(queue.items.length).toBeGreaterThan(0);
    const decided = approve(queue, queue.items[0]!.id, T);
    const r = await buildReportData(macros, "1.2.3", decided);
    if (!r.ok) throw new Error(r.reason);
    expect(r.report.macros).toHaveLength(queue.items.length);
    expect(r.report.macros?.filter((m) => m.status === "approved")).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(r.report))).toEqual(await jsonOf(macros, decided));
  });

  it("without a fingerprint it gives the reason the downloads give", async () => {
    const r = await buildReportData({ ...ksbase, sha256: null }, "1.2.3");
    expect(r).toEqual({ ok: false, reason: NO_HASH });
    expect(await buildDownload("report-json", { ...ksbase, sha256: null }, "1.2.3")).toEqual({ ok: false, reason: NO_HASH });
  });
});
