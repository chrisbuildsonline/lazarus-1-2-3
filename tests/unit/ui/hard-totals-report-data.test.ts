// The typed totals reach the Report tab and the downloads through one report (hard-typed-totals requirements 14, 16, 17).
import { describe, expect, it } from "vitest";
import { buildDownload, buildReportData } from "../../../src/ui/io/downloads.ts";
import { reportView } from "../../../src/ui/model/report-view.ts";
import { findHardTotals, verifySheet } from "../../../src/verify/index.ts";
import type { RaisedFile } from "../../../src/workers/verify-protocol.ts";
import { buildSheet, call, range, type Spec } from "../helpers/build-sheet.ts";
import { handBuilt } from "../helpers/raised.ts";

const sum = (from: string, to: string, cached: number): Spec => ({ f: call("SUM", range(from, to)), cached });
const specs: Record<string, Spec> = { A1: 1, A2: 2, A3: 3, B1: 10, B2: 20, B3: 30, C1: 4, C2: 5, C3: 6, A4: sum("A1", "A3", 6), B4: 64, C4: sum("C1", "C3", 15) };

function file(withFindings: boolean): RaisedFile {
  const sheet = buildSheet(specs);
  const verification = verifySheet(sheet, "hand.wk1");
  const raised = { ...handBuilt([...sheet.cells.values()], verification.cells), sha256: "a".repeat(64) };
  const hardTotals = findHardTotals(sheet);
  return withFindings ? { ...raised, sheets: [{ ...raised.sheets[0]!, hardTotals }] } : raised;
}

describe("buildReportData and the downloads carry the typed totals", () => {
  it("puts the findings, with their sheet name, in the report; the counts stay as found", async () => {
    const r = await buildReportData(file(true), "1.2.3");
    if (!r.ok) throw new Error(r.reason);
    expect(r.report.hardTotals).toHaveLength(1);
    expect(r.report.hardTotals![0]).toMatchObject({ sheet: "Sheet1", address: "B4", value: 64, sum: 60, agrees: false });
    const plain = await buildReportData(file(false), "1.2.3");
    if (!plain.ok) throw new Error(plain.reason);
    expect(r.report.totals).toEqual(plain.report.totals);
    expect(r.report.rows).toEqual(plain.report.rows);
    expect(r.report.totals).toMatchObject({ formulas: 2, matched: 2, mismatched: 0, unverifiable: 0 });
  });

  it("is the report of the JSON and HTML downloads, value for value", async () => {
    const r = await buildReportData(file(true), "1.2.3");
    if (!r.ok) throw new Error(r.reason);
    const json = await buildDownload("report-json", file(true), "1.2.3");
    const html = await buildDownload("report-html", file(true), "1.2.3");
    if (!json.ok || !html.ok) throw new Error("no download");
    expect(JSON.parse(JSON.stringify(r.report))).toEqual(JSON.parse(json.download.data as string));
    expect((html.download.data as string).includes('id="hard-totals"')).toBe(true);
  });

  it("without findings the report has no hardTotals and the downloads are as before", async () => {
    const r = await buildReportData(file(false), "1.2.3");
    if (!r.ok) throw new Error(r.reason);
    expect("hardTotals" in r.report).toBe(false);
    const html = await buildDownload("report-html", file(false), "1.2.3");
    if (!html.ok) throw new Error("no download");
    expect((html.download.data as string).includes("hard-totals")).toBe(false);
  });

  it("the Report tab model lists the finding with the page's words, and is null without findings", async () => {
    const r = await buildReportData(file(true), "1.2.3");
    if (!r.ok) throw new Error(r.reason);
    const m = reportView(r.report).hardTotals!;
    expect(m.title).toBe("Typed totals");
    expect(m.notice).toBe("The counts and stored values above are unchanged.");
    expect(m.limits).toContain("Only a plain @SUM of cells in one column or row, next to its figures, is recognised.");
    expect(m.items).toHaveLength(1);
    expect(m.items[0]).toMatchObject({ title: "Sheet1!B4", state: "Differs from the sum", tone: "differs" });
    expect(m.items[0]!.message).toContain("B1:B3 adds up to 60");
    const none = await buildReportData(file(false), "1.2.3");
    if (!none.ok) throw new Error(none.reason);
    expect(reportView(none.report).hardTotals).toBeNull();
  });

  it("does not change the stored values it was given", async () => {
    const f = file(true);
    const before = JSON.stringify(f.sheets.map((s) => [s.sheet.cells, s.verification]));
    await buildReportData(f, "1.2.3");
    await buildDownload("xlsx", f, "1.2.3");
    expect(JSON.stringify(f.sheets.map((s) => [s.sheet.cells, s.verification])) === before).toBe(true);
  });
});
