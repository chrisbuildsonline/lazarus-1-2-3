// The Typed totals note of the Sheet view and the Report tab's section: markup only (hard-typed-totals requirements 15, 16, 18).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HardTotalsNote } from "../../../../src/ui/components/HardTotalsNote.tsx";
import { ReportView } from "../../../../src/ui/components/ReportView.tsx";
import { typedTotalsView } from "../../../../src/ui/model/hard-totals-view.ts";
import type { ReportModel } from "../../../../src/ui/model/report-view.ts";
import type { HardTotalFinding } from "../../../../src/verify/index.ts";

const finding = (address: string, over: Partial<HardTotalFinding> = {}): HardTotalFinding => ({
  address,
  col: 1,
  row: 3,
  value: 64,
  axis: "column",
  range: "B1:B3",
  expected: "SUM(B1:B3)",
  neighbour: "A4",
  peers: 2,
  sum: 60,
  agrees: false,
  message: "B4 is a typed number, 64.",
  ...over,
});

describe("HardTotalsNote", () => {
  it("is a labelled note: a heading, the intro, one line per finding, the unchanged line and the limits", () => {
    const html = renderToStaticMarkup(<HardTotalsNote view={typedTotalsView([finding("B4"), finding("B9", { value: 60, agrees: true })])!} />);
    expect(html).toMatch(/<aside class="typed-totals" role="note" aria-label="Typed totals">/);
    expect(html).toMatch(/<h2[^>]*>Typed totals<\/h2>/);
    expect(html).toContain("2 typed numbers sit where the cells beside them are @SUM totals.");
    expect(html.match(/<li /g)).toHaveLength(2);
    expect(html).toContain("B4 holds 64. B1:B3 adds up to 60 today.");
    expect(html).toContain("Differs from the sum");
    expect(html).toContain("Agrees today");
    expect(html).toContain("The counts above are unchanged.");
    expect(html).toContain("Only a plain @SUM of cells in one column or row, next to its figures, is recognised.");
  });

  it("says how many more there are", () => {
    const many = Array.from({ length: 7 }, (_, i) => finding(`B${i + 4}`));
    const html = renderToStaticMarkup(<HardTotalsNote view={typedTotalsView(many)!} />);
    expect(html.match(/<li /g)).toHaveLength(5);
    expect(html).toContain("and 2 more in the Report tab");
  });

  it("has no button, no input and no link: it reads the same on a phone and changes nothing", () => {
    const html = renderToStaticMarkup(<HardTotalsNote view={typedTotalsView([finding("B4")])!} />);
    expect(html).not.toMatch(/<(button|input|a) /);
  });

  it("escapes what it prints", () => {
    const html = renderToStaticMarkup(<HardTotalsNote view={typedTotalsView([finding("<b>", { range: "<i>" })])!} />);
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("<i>");
  });
});

const baseModel = (hardTotals: ReportModel["hardTotals"]): ReportModel => ({
  facts: [],
  headline: { pct: "100.0%", after: null, counts: { formulas: "2", matched: "2", mismatched: "0", unverifiable: "0" }, line: "", kept: "Stored values were not changed." },
  sheets: [],
  repairs: null,
  hardTotals,
  features: [],
  opcodes: [],
  macrosNotice: "",
  macros: null,
  rows: [],
});

describe("the Typed totals section of the Report tab", () => {
  const section = {
    title: "Typed totals",
    notice: "The counts and stored values above are unchanged.",
    limits: "Only a plain @SUM of cells in one column or row, next to its figures, is recognised.",
    items: [{ title: "Sheet1!B4", state: "Differs from the sum", tone: "differs" as const, message: "B4 is a typed number, 64.", stands: "Stands in for SUM(B1:B3). Touches A4, one of 2 @SUM totals on its line." }],
  };
  const render = (m: ReportModel) => renderToStaticMarkup(<ReportView file="f.wk1" status="ready" model={m} reason={null} actions={null} />);

  it("is shown only with findings, after the totals", () => {
    const html = render(baseModel(section));
    expect(html).toMatch(/<h2[^>]*>Typed totals<\/h2>/);
    expect(html).toContain("<code>Sheet1!B4</code>");
    expect(html).toContain("Differs from the sum");
    expect(html).toContain("B4 is a typed number, 64.");
    expect(html).toContain("Stands in for SUM(B1:B3).");
    expect(html.indexOf("Totals as found")).toBeLessThan(html.indexOf("Typed totals"));
    expect(html.indexOf("Typed totals")).toBeLessThan(html.indexOf("Unsupported features"));
    expect(render(baseModel(null))).not.toContain("Typed totals");
  });
});
