import { describe, expect, it } from "vitest";
import { buildReport, renderReportHtml, serializeReportJson } from "../../../src/report/index.ts";
import { findHardTotals, verifySheet } from "../../../src/verify/index.ts";
import { buildSheet, call, range, type Spec } from "../helpers/build-sheet.ts";

const scalars = { fileName: "budget.wk1", sha256: "a".repeat(64), byteLength: 100, toolVersion: "0.0.0" };
const sum = (from: string, to: string, cached: number): Spec => ({ f: call("SUM", range(from, to)), cached });
const specs = (b4: number): Record<string, Spec> => ({ A1: 1, A2: 2, A3: 3, B1: 10, B2: 20, B3: 30, C1: 4, C2: 5, C3: 6, A4: sum("A1", "A3", 6), B4: b4, C4: sum("C1", "C3", 15) });

const sheet = buildSheet(specs(64));
const verification = verifySheet(sheet, "budget.wk1");
const finding = findHardTotals(sheet);
const withTyped = () => buildReport({ ...scalars, verification, hardTotals: finding.map((f) => ({ sheet: "Sheet1", ...f })) });
const plain = () => buildReport({ ...scalars, verification });
/** A short failure message: the page is large. */
const has = (html: string, text: string) => expect(html.includes(text), text).toBe(true);
const lacks = (html: string, text: string) => expect(html.includes(text), `not: ${text}`).toBe(false);

describe("typed totals in the provenance report (requirements 16, 17, 24)", () => {
  it("adds a hardTotals list; totals, rows and tolerance stay as found", () => {
    const r = withTyped();
    expect(r.hardTotals).toHaveLength(1);
    expect(r.hardTotals![0]).toMatchObject({ sheet: "Sheet1", address: "B4", value: 64, sum: 60, agrees: false, expected: "SUM(B1:B3)", neighbour: "A4", peers: 2 });
    const p = plain();
    expect(r.totals).toEqual(p.totals);
    expect(r.rows).toEqual(p.rows);
    expect(r.tolerance).toEqual(p.tolerance);
    expect(r.totals).toMatchObject({ formulas: 2, matched: 2, mismatched: 0, unverifiable: 0 });
  });

  it("a report without findings is byte-identical to the report before the feature", () => {
    const none = buildReport({ ...scalars, verification, hardTotals: [] });
    expect("hardTotals" in none).toBe(false);
    expect(renderReportHtml(none) === renderReportHtml(plain())).toBe(true);
    expect(serializeReportJson(none) === serializeReportJson(plain())).toBe(true);
    lacks(renderReportHtml(plain()), "hard-totals");
  });

  it("carries the findings in the JSON", () => {
    const json = JSON.parse(serializeReportJson(withTyped()));
    expect(json.hardTotals).toHaveLength(1);
    expect(json.hardTotals[0].message).toContain("B1:B3 adds up to 60");
  });

  it("renders a Typed totals section after the totals, with the notice and the limits, and no motion or script", () => {
    const html = renderReportHtml(withTyped());
    has(html, '<section id="hard-totals"><h2>Typed totals</h2>');
    has(html, "The counts and stored values above are unchanged.");
    has(html, "Only a plain @SUM of cells in one column or row, next to its figures, is recognised.");
    has(html, "<code>Sheet1!B4</code>");
    has(html, "Differs from the sum");
    has(html, "Stands in for SUM(B1:B3).");
    has(html, "64");
    expect(html.indexOf('id="summary"')).toBeLessThan(html.indexOf('id="hard-totals"'));
    expect(html.indexOf('id="hard-totals"')).toBeLessThan(html.indexOf('id="features"'));
    expect(/<script|http:|https:/.test(html)).toBe(false);
  });

  it("says Agrees today when the typed number equals what its cells add up to", () => {
    const s = buildSheet(specs(60));
    const html = renderReportHtml(buildReport({ ...scalars, verification: verifySheet(s), hardTotals: findHardTotals(s).map((f) => ({ sheet: "Sheet1", ...f })) }));
    has(html, "Agrees today");
    lacks(html, "Differs from the sum");
  });

  it("escapes the sheet name and every finding string", () => {
    const evil = buildReport({ ...scalars, verification, hardTotals: finding.map((f) => ({ sheet: "<img src=x onerror=1>", ...f, message: "<b>m</b>", expected: "<i>e</i>", neighbour: "<u>n</u>" })) });
    const html = renderReportHtml(evil);
    lacks(html, "<img src=x");
    lacks(html, "<b>m</b>");
    lacks(html, "<i>e</i>");
    lacks(html, "<u>n</u>");
    has(html, "&lt;img src=x onerror=1&gt;!B4");
  });

  it("copies the findings, so a later change to the input does not reach the report", () => {
    const input = finding.map((f) => ({ sheet: "Sheet1", ...f }));
    const r = buildReport({ ...scalars, verification, hardTotals: input });
    input[0]!.value = 999;
    expect(r.hardTotals![0]!.value).toBe(64);
  });
});
