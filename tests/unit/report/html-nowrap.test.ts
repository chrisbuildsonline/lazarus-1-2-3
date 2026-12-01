// The downloaded report's formula table does not wrap on a wide screen and keeps its phone layout
// (report-tab requirements 28 to 30).
import { describe, expect, it } from "vitest";
import { buildReport, renderReportHtml } from "../../../src/report/index.ts";
import { TOLERANCE, type CellResult } from "../../../src/verify/index.ts";

const cell: CellResult = {
  address: "B1",
  col: 1,
  row: 0,
  status: "matched",
  cached: { t: "num", v: 3.5 },
  recalculated: { t: "num", v: 3.5 },
  reason: { code: "exact", message: "The recalculated value equals the stored value exactly." },
  formula: "SUM(A1:A3)",
  lotusFormula: "@SUM(A1..A3)",
  candidateOpcodes: [],
};
const page = renderReportHtml(
  buildReport({
    fileName: "BOOK.WK1",
    sha256: "ab".repeat(32),
    byteLength: 10,
    toolVersion: "1.0.0",
    verification: { name: "", format: "wk1", tolerance: TOLERANCE, cells: [cell], totals: { formulas: 1, matched: 1, mismatched: 0, unverifiable: 0, exact: 1, withinTolerance: 0, byReason: {} } },
  }),
);
const css = /<style>([\s\S]*?)<\/style>/.exec(page)![1]!;
const at = css.indexOf("@media (max-width: 640px)");
const wide = css.slice(0, at);
const phone = css.slice(at);

describe("the downloaded report's table", () => {
  it("has a phone block after the wide rules", () => {
    expect(at).toBeGreaterThan(0);
  });

  it("wide: every cell of #cells is nowrap, inside the sideways-scrolling box", () => {
    expect(wide).toMatch(/#cells td\s*\{[^}]*white-space:\s*nowrap/);
    expect(wide).toMatch(/#cells th\s*\{[^}]*white-space:\s*nowrap|th\s*\{[^}]*white-space:\s*nowrap/);
    expect(wide).toMatch(/\.scroll\s*\{[^}]*overflow-x:\s*auto/);
  });

  it("phone (640px and below): the cells wrap again and the status-list layout is still there", () => {
    expect(phone).toMatch(/#cells td\s*\{[^}]*white-space:\s*normal/);
    expect(phone).toContain("#cells thead { display: none; }");
    expect(phone).toContain('grid-template-areas: "cell status" "lotus lotus" "excel excel" "stored recalc" "reason reason"');
    expect(phone).toMatch(/#cells td\.num\s*\{[^}]*white-space:\s*normal/);
  });

  it("a report with no macros and no repairs gets no new element or attribute, only the two rules", () => {
    const body = page.replace(/<style>[\s\S]*?<\/style>/, "");
    expect(body).not.toContain("white-space");
    expect(page.match(/<style>/g)).toHaveLength(1);
    expect(page).not.toMatch(/\son[a-z]+=|<script|\s(src|href)=/i);
  });
});
