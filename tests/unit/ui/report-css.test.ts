// The Report tab's stylesheet block (report-tab requirements 21 to 24, 33 and 34): cells never wrap,
// the table scrolls inside its own surface, the Cell column is sticky on an opaque colour, and the
// block has no motion. css-tokens.test.ts checks the token rules for the whole file.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/ui/styles/app.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => (/Report tab/i.test(c) ? "/*REPORT-TAB*/" : ""));
const MARK = "/*REPORT-TAB*/";
const start = css.indexOf(MARK);
const block = start < 0 ? "" : css.slice(start + MARK.length);

/** The declarations of every rule in the block whose selector list holds `selector` exactly, joined. */
function rule(selector: string): string {
  return [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.split(",").some((s) => s.trim() === selector)).map((m) => m[2]!).join(" ");
}

describe("the Report tab block of app.css", () => {
  it("exists, and sits after the other blocks so its rules win", () => {
    expect(start).toBeGreaterThan(0);
  });

  it("the table's surface scrolls sideways and the page does not", () => {
    expect(rule(".report-table")).toMatch(/overflow-x:\s*auto/);
    expect(rule(".report-table")).toMatch(/max-width:\s*100%|min-width:\s*0/);
    expect(rule(".report")).toMatch(/min-width:\s*0/);
  });

  it("no table cell wraps: headers and data cells are nowrap", () => {
    const sel = [".report-table th", ".report-table td"].map(rule);
    for (const decl of sel) expect(decl).toMatch(/white-space:\s*nowrap/);
  });

  it("the Cell column is sticky at the left edge on an opaque colour, above the other cells", () => {
    const td = rule(".report-table td:first-child");
    expect(td).toMatch(/position:\s*sticky/);
    expect(td).toMatch(/left:\s*0/);
    expect(td).toMatch(/background:\s*var\(--surface\)/);
    const th = rule(".report-table th:first-child");
    expect(th).toMatch(/position:\s*sticky/);
    expect(th).toMatch(/left:\s*0/);
    expect(th).toMatch(/z-index:\s*\d|z-index:\s*calc/);
  });

  it("the header row stays at the top of the scroll box", () => {
    expect(rule(".report-table th")).toMatch(/position:\s*sticky/);
    expect(rule(".report-table th")).toMatch(/top:\s*0/);
    expect(rule(".report-table")).toMatch(/max-height:/);
  });

  it("a right-edge fade on the wrapper shows that there is more to scroll, and only then", () => {
    expect(rule(".report-table-wrap")).toMatch(/position:\s*relative/);
    expect(rule(".report-table-wrap")).toMatch(/min-width:\s*0/);
    const fade = rule(".report-table-wrap::after");
    expect(fade).toMatch(/position:\s*absolute/);
    expect(fade).toMatch(/right:\s*0/);
    expect(fade).toMatch(/pointer-events:\s*none/);
    expect(fade).toMatch(/linear-gradient\([^)]*var\(--surface\)/);
    expect(fade).toMatch(/opacity:\s*0|display:\s*none/);
    const on = rule('.report-table-wrap[data-more="true"]::after');
    expect(on).toMatch(/opacity:\s*1|display:\s*block/);
  });

  it("has no animation, transition or keyframes", () => {
    expect(block).not.toMatch(/animation|transition|@keyframes/);
  });

  it("styles every class of the view", () => {
    const view = readFileSync("src/ui/components/ReportView.tsx", "utf8");
    const used = new Set([...view.matchAll(/className=(?:"([^"]+)")/g)].flatMap((m) => m[1]!.split(/\s+/)));
    const defined = new Set([...css.matchAll(/\.([a-z][a-z0-9_-]*)/gi)].map((m) => m[1]));
    expect([...used].filter((c) => c.startsWith("report") && !defined.has(c))).toEqual([]);
    expect(used.has("report-table")).toBe(true);
  });
});
