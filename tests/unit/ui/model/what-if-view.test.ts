// The What-if view model (what-if-typed-totals requirements 3, 5, 6, 11): strings and tone from a figure and a typed edit.
import { describe, expect, it } from "vitest";
import { COPY } from "../../../../src/ui/copy.ts";
import { figureOption, parseEdit, whatIfView } from "../../../../src/ui/model/what-if-view.ts";

const finding = { address: "C64", value: 3000, expected: "SUM(C5:C6)" };
const figures = [
  { address: "C5", value: 1000, label: "Vermont" },
  { address: "C6", value: 2000 },
];

describe("parseEdit", () => {
  it("takes a finite number and nothing else", () => {
    expect(parseEdit("1500")).toBe(1500);
    expect(parseEdit(" -2.5 ")).toBe(-2.5);
    expect(parseEdit("1e3")).toBe(1000);
    for (const bad of ["", "   ", "abc", "12x", "NaN", "Infinity", "-Infinity"]) expect(parseEdit(bad), bad).toBeNull();
  });
});

describe("figureOption", () => {
  it("names the address, the label when there is one, and every stored digit", () => {
    expect(figureOption(figures[0]!)).toBe("C5 Vermont, 1,000");
    expect(figureOption(figures[1]!)).toBe("C6, 2,000");
  });
});

describe("whatIfView", () => {
  it("with no change reads as found: agrees, the sum is the stored one", () => {
    const v = whatIfView(finding, figures, "C5", "");
    expect(v.changed).toBe(false);
    expect(v.tone).toBe("agrees");
    expect(v.state).toBe("Agrees today");
    expect(v.typed).toBe("C64 stays 3,000, as typed.");
    expect(v.would).toBe("SUM(C5:C6) would give 3,000.");
    expect(v.difference).toBeNull();
  });

  it("a change makes the sum follow, keeps the typed number and turns red", () => {
    const v = whatIfView(finding, figures, "C5", "1500");
    expect(v.changed).toBe(true);
    expect(v.tone).toBe("differs");
    expect(v.state).toBe("Differs from the sum");
    expect(v.typed).toBe("C64 stays 3,000, as typed.");
    expect(v.would).toBe("SUM(C5:C6) would give 3,500.");
    expect(v.difference).toBe("The typed number is 500 away from it.");
  });

  it("an invalid or empty entry is no change", () => {
    for (const t of ["", "abc"]) expect(whatIfView(finding, figures, "C5", t).changed, t).toBe(false);
  });

  it("no figure picked is no change", () => {
    expect(whatIfView(finding, figures, null, "1500").changed).toBe(false);
  });
});

describe("what-if copy", () => {
  it("states plainly that it is a simulation that touches nothing", () => {
    expect(COPY.whatIfSimulation).toBe("Simulation only. It never touches the file, the stored values, the counts, the downloads or the report.");
    expect(COPY.whatIfReset).toBe("Reset");
  });
});
