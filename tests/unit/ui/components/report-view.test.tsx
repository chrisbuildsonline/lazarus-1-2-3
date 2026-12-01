// The Report view's markup (report-tab requirements 4, 9, 10, 17, 20, 24, 26): one h1, the sections,
// the table with column headers in a labelled, focusable scroll region, and the three states.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { STEP_PANEL } from "../../../../src/ui/components/StepTabs.tsx";
import { ReportView } from "../../../../src/ui/components/ReportView.tsx";
import { buildReportData } from "../../../../src/ui/io/downloads.ts";
import { reportView, type ReportModel } from "../../../../src/ui/model/report-view.ts";
import { approveRepair, emptyLog } from "../../../../src/verify/repair.ts";
import type { RaisedFile } from "../../../../src/workers/verify-protocol.ts";
import { raiseFixture } from "../../helpers/raised.ts";

const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0;
const NO_HASH = "This browser cannot fingerprint the file here. Use https or localhost.";

let ksbase: ReportModel;
let repaired: ReportModel;
beforeAll(async () => {
  const k: RaisedFile = await raiseFixture("fixtures/ksbase/KSBASE.WK1");
  const m: RaisedFile = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
  const a = await buildReportData(k, "1.2.3");
  const b = await buildReportData(m, "1.2.3", undefined, approveRepair(emptyLog, "A!V44", "2026-12-01T10:00:00.000Z"));
  if (!a.ok || !b.ok) throw new Error("no report");
  ksbase = reportView(a.report);
  repaired = reportView(b.report);
});

const actions = (
  <>
    <button type="button">Download report (HTML)</button>
    <button type="button">JSON</button>
    <button type="button">Download XLSX</button>
  </>
);
const render = (over: Partial<Parameters<typeof ReportView>[0]> = {}) =>
  renderToStaticMarkup(<ReportView file="KSBASE.WK1" status="ready" model={ksbase} reason={null} actions={actions} {...over} />);

describe("ReportView, ready", () => {
  it("is the step panel with one h1 'Report' and h2 sections", () => {
    const html = render();
    expect(html).toMatch(new RegExp(`<main id="${STEP_PANEL}" class="report">`));
    expect(count(html, /<h1/g)).toBe(1);
    expect(html).toMatch(/<h1[^>]*>Report<\/h1>/);
    for (const h of ["File", "Totals as found", "Unsupported features", "Unknown opcodes", "Every formula"]) expect(html, h).toMatch(new RegExp(`<h2[^>]*>${h}</h2>`));
    expect(html).not.toMatch(/<h2[^>]*>Repairs<\/h2>/);
    expect(html).not.toMatch(/<h2[^>]*>Macros<\/h2>/);
  });

  it("shows the facts, the percentage, the counts and the kept sentence", () => {
    const html = render();
    expect(html).toContain(ksbase.facts.find((f) => f.label === "SHA-256")!.value);
    expect(html).toContain("100.0%");
    expect(html).toContain("Stored values were not changed.");
    expect(html).toMatch(/Size<\/dt>\s*<dd[^>]*>[\d,]+ bytes/);
  });

  it("has the three downloads once each, and says None for both empty lists", () => {
    const html = render();
    for (const name of ["Download report (HTML)", "JSON", "Download XLSX"]) expect(count(html, new RegExp(`>${name.replace(/[()]/g, "\\$&")}<`, "g")), name).toBe(1);
    expect(count(html, />None</g)).toBe(2);
  });

  it("the table: a labelled focusable region, seven scope=col headers, one row per formula, a status in each", () => {
    const html = render();
    expect(html).toMatch(/<div class="report-table" role="region" aria-label="Every formula of the report" tabindex="0">/);
    expect(count(html, /<th scope="col"/g)).toBe(7);
    for (const h of ["Cell", "Lotus formula", "Excel formula", "Stored", "Recalculated", "Status", "Reason"]) expect(html, h).toMatch(new RegExp(`<th scope="col"[^>]*>${h}</th>`));
    expect(count(html, /<tr class="report-row"/g)).toBe(160);
    expect(count(html, /<td class="report-cell/g)).toBe(160 * 7);
    expect(html).toContain("0.25153768659966846");
  });

  it("the Sheets line names the sheet in the line itself, not as a bare code before the format", () => {
    const html = render({ model: repaired, file: "m21tab.wk3" });
    expect(html).toContain("Sheet A: 8 formulas, 7 matched, 1 mismatched, 0 unverifiable");
    expect(html).not.toMatch(/<code>A<\/code>/);
  });

  it("the table sits in a wrapper that carries the scroll cue, off until the browser measures overflow", () => {
    const html = render();
    expect(html).toMatch(/<div class="report-table-wrap" data-more="false"><div class="report-table" role="region"/);
  });

  it("no cell is made to wrap or scroll by an inline style, and nothing animates", () => {
    const html = render();
    expect(html).not.toContain("style=");
    expect(html).not.toMatch(/<script/i);
  });

  it("a repaired row keeps its as-found status and gets the marker; the Repairs section lists the log", () => {
    const html = render({ model: repaired, file: "m21tab.wk3" });
    expect(html).toMatch(/<h2[^>]*>Repairs<\/h2>/);
    expect(html).toContain("Repaired by you");
    expect(html).toContain("Audit log");
    expect(html).toContain("100.0% after repair");
    const v44 = html.split('<tr class="report-row').find((r) => r.includes(">V44<"))!;
    expect(v44).toContain("Mismatched");
    expect(v44).toContain("Repaired by you");
    expect(v44).not.toContain("Matched</span>");
  });

  it("the steps are placed under the title when given, and the title takes the ref", () => {
    const html = render({ steps: <nav id="the-steps" /> });
    expect(html.indexOf("the-steps")).toBeGreaterThan(html.indexOf("<h1"));
    expect(html.indexOf("the-steps")).toBeLessThan(html.indexOf("<h2"));
    expect(html).toMatch(/<h1[^>]*tabindex="-1"/);
  });
});

describe("ReportView, loading and no report", () => {
  it("loading: the status line, no table, the downloads stay", () => {
    const html = render({ status: "loading", model: null });
    expect(html).toMatch(/role="status"[^>]*>Building the report…</);
    expect(html).not.toContain("<table");
    expect(html).toContain(">Download XLSX<");
  });

  it("no report: the reason in place of the report, XLSX still offered", () => {
    const html = render({ status: "none", model: null, reason: NO_HASH });
    expect(html).toContain(NO_HASH);
    expect(html).not.toContain("<table");
    expect(html).toContain(">Download XLSX<");
  });

  it("a report without rows says so instead of an empty table", () => {
    const html = render({ model: { ...ksbase, rows: [] } });
    expect(html).toContain("No formulas to list.");
    expect(html).not.toContain("<table");
  });
});
