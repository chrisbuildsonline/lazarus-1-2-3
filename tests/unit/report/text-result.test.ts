// A text result in the provenance report (text-results requirement 17): the stored text is the
// cell's `cached`, so the JSON and the HTML show it beside the recalculated text. No new field.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildReport, renderReportHtml, serializeReportJson } from "../../../src/report/index.ts";
import { verifyBytes } from "../../../src/verify/index.ts";

const path = "fixtures/libreoffice-wks-functions/gnome647171-1.wks";
const bytes = new Uint8Array(readFileSync(path));
const report = () => buildReport({ fileName: "gnome647171-1.wks", sha256: "0".repeat(64), byteLength: bytes.length, toolVersion: "0", verification: verifyBytes(bytes, path).verification });

describe("report of gnome647171-1.wks", () => {
  it("counts 4 matched, none unverifiable, and lists A5 as matched with both texts", () => {
    const r = report();
    expect(r.totals).toMatchObject({ formulas: 4, matched: 4, mismatched: 0, unverifiable: 0 });
    expect(r.rows.find((x) => x.address === "A5")).toMatchObject({ status: "matched", reason: { code: "exact" }, cached: { t: "str", v: "Even" }, recalculated: { t: "str", v: "Even" } });
    expect(r.unsupportedFeatures).toEqual([]);
  });

  it("the JSON carries the stored text", () => {
    const parsed = JSON.parse(serializeReportJson(report())) as { rows: { address: string; cached: unknown }[] };
    expect(parsed.rows.find((x) => x.address === "A5")!.cached).toEqual({ t: "str", v: "Even" });
  });

  it("the HTML shows the stored and the recalculated text, escaped", () => {
    const html = renderReportHtml(report());
    expect(html).toContain('<td class="num c-stored">&quot;Even&quot;</td>');
    expect(html).toContain('<td class="num c-recalc">&quot;Even&quot;</td>');
    expect(html).not.toContain("not read yet");
  });
});
