// Step tabs, Sheet then Macros then Report (macro spec requirement 59, report-tab requirements 1 and 2):
// pill tabs with a roving tabindex, the waiting count after the Macros label only, and aria-controls
// pointing at the step panel.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { STEP_PANEL, StepTabs, type Step } from "../../../../src/ui/components/StepTabs.tsx";

const view = (step: Step, waiting: number, under = false) => renderToStaticMarkup(<StepTabs step={step} waiting={waiting} under={under} onStep={() => {}} />);
const count = (s: string, re: RegExp) => s.match(re)?.length ?? 0;

describe("StepTabs", () => {
  it("is a labelled tablist with Sheet, Macros, Report in that order", () => {
    const html = view("sheet", 4);
    expect(html).toMatch(/role="tablist" aria-label="Steps"/);
    expect(count(html, /role="tab"/g)).toBe(3);
    expect(html.indexOf(">Sheet<")).toBeLessThan(html.indexOf(">Macros"));
    expect(html.indexOf(">Macros")).toBeLessThan(html.indexOf(">Report<"));
    expect(html).toMatch(/id="step-tab-report"/);
  });

  it("the Macros tab carries the waiting count, none at zero, and Report never has one", () => {
    expect(view("sheet", 4)).toMatch(/Macros <span class="tab__count">4<\/span>/);
    expect(view("sheet", 0)).not.toContain("tab__count");
    expect(count(view("report", 4), /tab__count/g)).toBe(1);
    expect(view("sheet", 4)).toMatch(/>Report<\/button>/);
  });

  it("the chosen step is selected and the one tab stop; all three control the panel", () => {
    for (const step of ["sheet", "macros", "report"] as const) {
      const html = view(step, 2);
      expect(count(html, /aria-selected="true"/g), step).toBe(1);
      expect(count(html, /tabindex="0"/g), step).toBe(1);
      expect(count(html, /tabindex="-1"/g), step).toBe(2);
      expect(html, step).toMatch(new RegExp(`id="step-tab-${step}"[^>]*aria-selected="true"[^>]*tabindex="0"`));
      expect(count(html, new RegExp(`aria-controls="${STEP_PANEL}"`, "g")), step).toBe(3);
    }
  });

  it("under the title on a phone it is the segmented control", () => {
    expect(view("sheet", 1, true)).toContain("step-tabs--under");
    expect(view("sheet", 1, false)).not.toContain("step-tabs--under");
  });
});
