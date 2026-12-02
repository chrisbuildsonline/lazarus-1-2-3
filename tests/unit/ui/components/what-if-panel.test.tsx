// The What-if panel: markup only (what-if-typed-totals requirements 1, 2, 6, 7). Typing is tested in the view model.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WhatIfPanel } from "../../../../src/ui/components/WhatIfPanel.tsx";
import { findHardTotals } from "../../../../src/verify/index.ts";
import { buildSheet, call, range, type Spec } from "../../helpers/build-sheet.ts";

const sum = (from: string, to: string): Spec => ({ f: call("SUM", range(from, to)), cached: 0 });
const sheet = buildSheet({
  A1: "Vermont", A2: "Ohio", A3: "Total",
  B1: 1000, B2: 2000, B3: 3000,
  C1: 5, C2: 6, C3: sum("C1", "C2"),
  D1: 7, D2: 8, D3: sum("D1", "D2"),
});
const findings = findHardTotals(sheet);

describe("WhatIfPanel", () => {
  it("is a labelled section with the simulation line, a figure picker, an input and a disabled Reset", () => {
    const html = renderToStaticMarkup(<WhatIfPanel sheet={sheet} findings={findings} />);
    expect(html).toMatch(/<section class="typed-totals what-if" aria-label="What if">/);
    expect(html).toContain("Simulation only. It never touches the file, the stored values, the counts, the downloads or the report.");
    expect(html).toContain("B1 Vermont, 1,000");
    expect(html).toContain("B2 Ohio, 2,000");
    expect(html).toMatch(/<input[^>]*inputMode="decimal"/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Reset<\/button>/);
    expect(html).toContain("B3 stays 3,000, as typed.");
    expect(html).toContain("SUM(B1:B2) would give 3,000.");
  });

  it("with a change typed: the sum follows, the typed number stays, the result is red and Reset is enabled", () => {
    const html = renderToStaticMarkup(<WhatIfPanel sheet={sheet} findings={findings} startFigure="B1" startText="1500" />);
    expect(html).toContain("B3 stays 3,000, as typed.");
    expect(html).toContain("SUM(B1:B2) would give 3,500.");
    expect(html).toContain('data-tone="differs"');
    expect(html).toContain("Differs from the sum");
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Reset<\/button>/);
  });

  it("has a live region for the result and no form that could submit anything", () => {
    const html = renderToStaticMarkup(<WhatIfPanel sheet={sheet} findings={findings} />);
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toMatch(/<form|<a /);
  });

  it("shows nothing without findings", () => {
    expect(renderToStaticMarkup(<WhatIfPanel sheet={sheet} findings={[]} />)).toBe("");
  });
  it("says so when the new value is not a number (juror 6), and shows no change", () => {
    const html = renderToStaticMarkup(<WhatIfPanel sheet={sheet} findings={findings} startFigure="B1" startText="12,5x" />);
    expect(html).toMatch(/role="alert"[^>]*>That is not a number/);
    expect(renderToStaticMarkup(<WhatIfPanel sheet={sheet} findings={findings} startFigure="B1" startText="1500" />)).not.toContain("That is not a number");
  });
});
