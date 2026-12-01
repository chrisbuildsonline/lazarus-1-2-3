// The Report step's strings and its state (report-tab requirements 4, 5, 6 and 35).
import { describe, expect, it } from "vitest";
import { COPY } from "../../../src/ui/copy.ts";
import { appReducer, initialState } from "../../../src/ui/model/app-state.ts";

describe("report copy", () => {
  it("names the tab, the h1, the page title and the phone view", () => {
    expect(COPY.tabReport).toBe("Report");
    expect(COPY.reportViewTitle).toBe("Report");
    expect(COPY.viewReport).toBe("Report");
    expect(COPY.reportPageTitle("ledger.wk1")).toBe("Report · ledger.wk1 · Lazarus 1-2-3");
  });

  it("has the states, the empty words and the seven column headers", () => {
    expect(COPY.reportBuilding).toBe("Building the report…");
    expect(COPY.reportNone).toBe("None");
    expect(COPY.reportNoRows).toBe("No formulas to list.");
    expect(COPY.reportKept).toBe("Stored values were not changed.");
    expect(COPY.reportRepairedBy).toBe("Repaired by you");
    expect(COPY.reportColumns).toEqual(["Cell", "Lotus formula", "Excel formula", "Stored", "Recalculated", "Status", "Reason"]);
  });

  it("every report string is plain: no exclamation mark, never 'correct'", () => {
    const strings = Object.entries(COPY)
      .filter(([k]) => k.startsWith("report") || k === "tabReport" || k === "viewReport")
      .flatMap(([, v]) => (typeof v === "string" ? [v] : typeof v === "function" ? [String((v as (...a: string[]) => string)(...Array.from({ length: v.length }, () => "N")))] : Array.isArray(v) ? v : typeof v === "object" ? Object.values(v) : []));
    expect(strings.length).toBeGreaterThan(10);
    for (const s of strings) {
      expect(String(s)).not.toContain("!");
      expect(String(s)).not.toMatch(/correct/i);
    }
  });
});

describe("the step state", () => {
  it("setStep reaches report and drops the open cell", () => {
    const s = appReducer({ ...initialState, cell: { address: "A1" } }, { type: "setStep", step: "report" });
    expect(s.step).toBe("report");
    expect(s.cell).toBeNull();
  });

  it("choosing another file of a batch returns to the Sheet step", () => {
    const s = appReducer({ ...initialState, step: "report" }, { type: "selectFile", id: 1 });
    expect(s.step).toBe("sheet");
  });
});
