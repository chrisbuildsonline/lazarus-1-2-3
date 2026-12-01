import { describe, expect, it } from "vitest";
import { findHardTotals } from "../../../src/verify/index.ts";
import { buildSheet, call, range, type Spec } from "../helpers/build-sheet.ts";

const sum = (from: string, to: string): Spec => ({ f: call("SUM", range(from, to)), cached: 0 });

/** Three columns of figures A1:C3 with column totals in row 4: A4 and C4 are @SUM, B4 is a typed number. */
const base = (b4: Spec = 60): Record<string, Spec> => ({
  A1: 1, A2: 2, A3: 3,
  B1: 10, B2: 20, B3: 30,
  C1: 4, C2: 5, C3: 6,
  A4: sum("A1", "A3"),
  B4: b4,
  C4: sum("C1", "C3"),
});

describe("findHardTotals: the plain case", () => {
  it("flags a typed number between two @SUM totals, with the evidence", () => {
    const found = findHardTotals(buildSheet(base()));
    expect(found).toHaveLength(1);
    const f = found[0]!;
    expect(f).toMatchObject({ address: "B4", col: 1, row: 3, value: 60, axis: "column", range: "B1:B3", expected: "SUM(B1:B3)", neighbour: "A4", peers: 2, sum: 60, agrees: true });
    expect(f.message).toContain("B4");
    expect(f.message).toContain("B1:B3 adds up to 60");
  });

  it("says when the typed number differs, naming both numbers, without calling it an error", () => {
    const f = findHardTotals(buildSheet(base(64)))[0]!;
    expect(f.agrees).toBe(false);
    expect(f.sum).toBe(60);
    expect(f.value).toBe(64);
    expect(f.message).toContain("64");
    expect(f.message).toContain("adds up to 60");
    expect(f.message).toContain("4 away");
    expect(f.message).not.toMatch(/correct|error|wrong/i);
  });

  it("finds the same on the row axis: a typed number at the right of rows that end in @SUM", () => {
    const sheet = buildSheet({
      A1: 1, B1: 2, C1: 3, D1: sum("A1", "C1"),
      A2: 4, B2: 5, C2: 6, D2: 99,
      A3: 7, B3: 8, C3: 9, D3: sum("A3", "C3"),
    });
    const [f, ...rest] = findHardTotals(sheet);
    expect(rest).toEqual([]);
    expect(f).toMatchObject({ address: "D2", axis: "row", range: "A2:C2", expected: "SUM(A2:C2)", neighbour: "D1", peers: 2, sum: 15, value: 99, agrees: false });
  });

  it("adds formula cells in the range from the numbers the file stored", () => {
    const specs = base();
    specs.B1 = { f: call("SUM", range("A1", "A3")), cached: 10 };
    const f = findHardTotals(buildSheet(specs))[0]!;
    expect(f.sum).toBe(60);
  });

  it("reads the nearest peer, the left one on a tie", () => {
    expect(findHardTotals(buildSheet(base()))[0]!.neighbour).toBe("A4");
  });
});

describe("findHardTotals: what limits false alarms", () => {
  it("needs two @SUM totals on the line: one alone is not a pattern", () => {
    const specs = base();
    delete specs.C4;
    expect(findHardTotals(buildSheet(specs))).toEqual([]);
  });

  it("needs the typed number to touch a total: two empty columns break it", () => {
    const sheet = buildSheet({
      A1: 1, A2: 2, B1: 3, B2: 4, E1: 7, E2: 8,
      A3: sum("A1", "A2"), B3: sum("B1", "B2"),
      E3: 99,
    });
    expect(findHardTotals(sheet)).toEqual([]);
  });

  it("passes one empty column, the layout that puts a total in every second column", () => {
    const sheet = buildSheet({
      A1: 1, A2: 2, C1: 3, C2: 4, E1: 5, E2: 6,
      A3: sum("A1", "A2"), C3: 99, E3: sum("E1", "E2"),
    });
    expect(findHardTotals(sheet).map((f) => f.address)).toEqual(["C3"]);
  });

  it("stops at a label between the typed number and the total", () => {
    const sheet = buildSheet({
      A1: 1, A2: 2, C1: 3, C2: 4, E1: 5, E2: 6,
      A3: sum("A1", "A2"), B3: "note", C3: 99, D3: "note", E3: sum("E1", "E2"),
    });
    expect(findHardTotals(sheet)).toEqual([]);
  });

  it("reaches a total through at most two other typed numbers", () => {
    const cols = "BCDEFGHI".split("");
    const specs: Record<string, Spec> = { A1: 1, A2: 2, A3: sum("A1", "A2"), J1: 1, J2: 2, J3: sum("J1", "J2") };
    for (const c of cols) {
      specs[`${c}1`] = 1;
      specs[`${c}2`] = 2;
      specs[`${c}3`] = 3;
    }
    const found = findHardTotals(buildSheet(specs)).map((f) => f.address);
    // B3 touches A3, I3 touches J3; C3, D3 (two steps) and G3, H3 reach a total; E3 and F3 are three away from both.
    expect(found).toEqual(["B3", "C3", "D3", "G3", "H3", "I3"]);
  });

  it("flags nothing when a label sits in the figures above it", () => {
    const specs = base();
    specs.B2 = "n/a";
    expect(findHardTotals(buildSheet(specs))).toEqual([]);
  });

  it("lets an empty cell in the figures be, as @SUM does, while two numbers remain", () => {
    const specs = base();
    delete specs.B2;
    const f = findHardTotals(buildSheet(specs))[0]!;
    expect(f).toMatchObject({ address: "B4", range: "B1:B3", sum: 40, agrees: false });
  });

  it("flags nothing when fewer than two numbers remain in the figures", () => {
    const specs = base();
    delete specs.B2;
    delete specs.B3;
    expect(findHardTotals(buildSheet(specs))).toEqual([]);
  });

  it("flags nothing when a stored ERR sits in the figures", () => {
    const specs = base();
    specs.B2 = Infinity;
    expect(findHardTotals(buildSheet(specs))).toEqual([]);
  });

  it("does not flag a header row of typed numbers beside @SUM cells (no figures above)", () => {
    const sheet = buildSheet({
      A2: 1, A3: 2, C2: 3, C3: 4,
      A4: sum("A2", "A3"),
      B1: 1990, B4: 1991,
      C4: sum("C2", "C3"),
      // B has no figures above B4 beyond the header: B2 and B3 are empty.
    });
    expect(findHardTotals(sheet)).toEqual([]);
  });

  it("reads totals that sit above their figures, as the real budget does", () => {
    const sheet = buildSheet({
      A1: sum("A2", "A4"), B1: 99, C1: sum("C2", "C4"),
      A2: 1, A3: 2, A4: 3, B2: 10, B3: 20, B4: 30, C2: 4, C3: 5, C4: 6,
    });
    const f = findHardTotals(sheet)[0]!;
    expect(f).toMatchObject({ address: "B1", axis: "column", range: "B2:B4", expected: "SUM(B2:B4)", neighbour: "A1", sum: 60, agrees: false });
  });

  it("reads a total built from several ranges and a lone cell, and adds the same cells", () => {
    const multi = (col: string): Spec => ({ f: call("SUM", { type: "ref", ref: { col: col.charCodeAt(0) - 65, row: 1, colAbs: true, rowAbs: true } }, range(`${col}5`, `${col}6`), range(`${col}8`, `${col}9`)), cached: 0 });
    const sheet = buildSheet({
      A1: multi("A"), B1: 99, C1: multi("C"),
      A2: 1, A5: 2, A6: 3, A8: 4, A9: 5,
      B2: 10, B5: 20, B6: 30, B8: 40, B9: 50,
      C2: 1, C5: 1, C6: 1, C8: 1, C9: 1,
    });
    const f = findHardTotals(sheet)[0]!;
    expect(f).toMatchObject({ address: "B1", range: "B2, B5:B6, B8:B9", expected: "SUM(B2,B5:B6,B8:B9)", sum: 150, agrees: false });
  });

  it("does not take a SUM with a number or a formula argument for a total", () => {
    const withNumber = base();
    withNumber.A4 = { f: call("SUM", range("A1", "A3"), { type: "number", value: 5 }), cached: 0 };
    withNumber.C4 = { f: call("SUM", range("C1", "C3"), { type: "number", value: 5 }), cached: 0 };
    expect(findHardTotals(buildSheet(withNumber))).toEqual([]);
  });

  it("recognises a total only when its figures begin directly next to it", () => {
    const sheet = buildSheet({
      A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6,
      A4: sum("A1", "A2"), // row 3 is blank: not adjacent
      C4: sum("C1", "C2"),
      B4: 99,
    });
    expect(findHardTotals(sheet)).toEqual([]);
  });

  it("does not take @SUM of one cell for a total", () => {
    const one = base();
    one.A4 = sum("A3", "A3");
    one.C4 = sum("C3", "C3");
    expect(findHardTotals(buildSheet(one))).toEqual([]);
  });

  it("does not flag a typed 0 over figures that add up to 0", () => {
    const specs = base(0);
    specs.B1 = 0;
    specs.B2 = 0;
    specs.B3 = 0;
    expect(findHardTotals(buildSheet(specs))).toEqual([]);
  });

  it("still flags a typed 0 over figures that do not add up to 0", () => {
    const f = findHardTotals(buildSheet(base(0)))[0]!;
    expect(f).toMatchObject({ address: "B4", value: 0, sum: 60, agrees: false });
  });

  it("reports a cell once when it fits both axes, on the column axis", () => {
    const sheet = buildSheet({
      A1: 1, B1: 2, C1: sum("A1", "B1"),
      A2: 3, B2: 4, C2: sum("A2", "B2"),
      A3: sum("A1", "A2"), B3: sum("B1", "B2"), C3: 99,
    });
    const found = findHardTotals(sheet);
    expect(found.map((f) => `${f.address}:${f.axis}`)).toEqual(["C3:column"]);
  });
});

describe("findHardTotals: determinism and purity", () => {
  it("gives the same findings whatever the order the cells were added in", () => {
    const entries = Object.entries(base(64));
    const a = findHardTotals(buildSheet(Object.fromEntries(entries)));
    const b = findHardTotals(buildSheet(Object.fromEntries([...entries].reverse())));
    expect(b).toEqual(a);
  });

  it("returns row-major order", () => {
    const sheet = buildSheet({
      A1: 1, A2: 2, B1: 1, B2: 2, C1: 1, C2: 2,
      A3: sum("A1", "A2"), B3: 3, C3: sum("C1", "C2"),
      A4: 1, A5: 2, B4: 1, B5: 2, C4: 1, C5: 2,
      A6: sum("A4", "A5"), B6: 4, C6: sum("C4", "C5"),
    });
    expect(findHardTotals(sheet).map((f) => f.address)).toEqual(["B3", "B6"]);
  });

  it("does not change the sheet it reads", () => {
    const sheet = buildSheet(base(64));
    const before = JSON.stringify([...sheet.cells.entries()].map(([k, c]) => [k, c.kind, "value" in c ? c.value : "cached" in c ? c.cached : 0]));
    findHardTotals(sheet);
    expect(JSON.stringify([...sheet.cells.entries()].map(([k, c]) => [k, c.kind, "value" in c ? c.value : "cached" in c ? c.cached : 0]))).toBe(before);
  });

  it("finds nothing on a sheet without formulas", () => {
    expect(findHardTotals(buildSheet({ A1: 1, A2: 2, A3: 3 }))).toEqual([]);
  });

  it("agrees within the one tolerance, not by exact equality", () => {
    const specs = base();
    specs.B1 = 0.1;
    specs.B2 = 0.2;
    specs.B3 = 0;
    specs.B4 = 0.3;
    expect(findHardTotals(buildSheet(specs))[0]).toMatchObject({ agrees: true });
  });
});
