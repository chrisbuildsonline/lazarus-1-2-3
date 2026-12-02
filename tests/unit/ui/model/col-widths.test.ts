// The column geometry of the grid (column-widths spec, requirements 9 and 10): pure functions on widths in characters.
import { describe, expect, it } from "vitest";
import { initialScrollLeft } from "../../../../src/ui/model/sweep.ts";
import { buildColumns, columnPx, DEFAULT_CHARS, leftEdges, openScrollLeft, slotsScrolledOut, windowByEdges } from "../../../../src/ui/model/col-widths.ts";
import { windowRange } from "../../../../src/ui/model/window.ts";

describe("columnPx", () => {
  it("9 characters is the old fixed 112 px; others scale from it, rounded", () => {
    expect(DEFAULT_CHARS).toBe(9);
    expect([9, 13, 17, 2, 33].map(columnPx)).toEqual([112, 162, 212, 25, 411]);
  });
});

describe("buildColumns", () => {
  it("no widths: every column is 9 characters and 112 px", () => {
    const c = buildColumns(4);
    expect([0, 1, 2, 3].map(c.chars)).toEqual([9, 9, 9, 9]);
    expect([0, 1, 2, 3].map(c.px)).toEqual([112, 112, 112, 112]);
    expect(c.total).toBe(448);
    expect(c.count).toBe(4);
  });

  it("a stored width wins, then the file's default, then 9", () => {
    const c = buildColumns(3, { 1: 13 }, 5);
    expect([0, 1, 2].map(c.chars)).toEqual([5, 13, 5]);
    expect([0, 1, 2].map(c.px)).toEqual([62, 162, 62]);
    expect(c.total).toBe(286);
  });

  it("a column past the count still has a width (the focused cell may sit there)", () => {
    expect(buildColumns(2, { 7: 20 }).chars(7)).toBe(20);
    expect(buildColumns(2).chars(99)).toBe(9);
  });
});

describe("leftEdges", () => {
  it("are prefix sums, one more than the widths", () => {
    expect(leftEdges([112, 162, 112])).toEqual([0, 112, 274, 386]);
    expect(leftEdges([])).toEqual([0]);
  });
});

describe("windowByEdges agrees with windowRange when every width is equal", () => {
  const size = 112;
  for (const count of [1, 5, 40]) {
    const edges = leftEdges(new Array(count).fill(size));
    // A scroll offset past the last column cannot happen in the grid, so it is not compared.
    for (const scroll of [0, 50, 112, 300, 1000, 4480].filter((s) => s <= count * size)) {
      for (const viewport of [0, 400, 1200]) {
        it(`count ${count}, scroll ${scroll}, viewport ${viewport}`, () => {
          expect(windowByEdges({ edges, scroll, viewport, overscan: 2 })).toEqual(windowRange({ scroll, viewport, size, count, overscan: 2 }));
        });
      }
    }
  }
});

describe("windowByEdges with different widths", () => {
  // Slots: 25 | 25 | 25 | 212 | 25  -> edges 0 25 50 75 287 312
  const edges = leftEdges([25, 25, 25, 212, 25]);
  it("keeps the slots that touch the viewport", () => {
    expect(windowByEdges({ edges, scroll: 0, viewport: 60, overscan: 0 })).toEqual({ start: 0, end: 3 });
    expect(windowByEdges({ edges, scroll: 100, viewport: 100, overscan: 0 })).toEqual({ start: 3, end: 4 });
    expect(windowByEdges({ edges, scroll: 290, viewport: 100, overscan: 0 })).toEqual({ start: 4, end: 5 });
  });
  it("adds the overscan on both sides and stays inside the columns", () => {
    expect(windowByEdges({ edges, scroll: 100, viewport: 100, overscan: 2 })).toEqual({ start: 1, end: 5 });
  });
});

describe("openScrollLeft on slot edges", () => {
  const edges = leftEdges(new Array(30).fill(112));
  for (const [first, last, body] of [[0, 0, 900], [3, 5, 900], [10, 12, 900], [10, 20, 500], [7, 7, 112]] as const) {
    it(`agrees with initialScrollLeft when the first column is out of view or the block fits: first ${first}, last ${last}, body ${body}`, () => {
      expect(openScrollLeft(edges, first, last, body)).toBe(initialScrollLeft(first, 112, body, last));
    });
  }
  it("shows the last formula column when the block fits the body but the last column is cut, never scrolling past the first", () => {
    // Columns 3 to 6 (448 px) in a body of 500: the first is in view, the last ends at 784. initialScrollLeft stayed at 0.
    expect(initialScrollLeft(3, 112, 500, 6)).toBe(0);
    expect(openScrollLeft(edges, 3, 6, 500)).toBe(284);
    // A body too narrow for the block stops at the first column's left edge, as initialScrollLeft does.
    expect(openScrollLeft(edges, 3, 6, 300)).toBe(336);
    expect(initialScrollLeft(3, 112, 300, 6)).toBe(336);
  });
  it("keeps 0 when the block is wider than the body and its first column is in view (the budget keeps its program names)", () => {
    expect(initialScrollLeft(3, 112, 900, 14)).toBe(0);
    expect(openScrollLeft(edges, 3, 14, 900)).toBe(0);
  });
  it("uses the real widths: a block that fits stays at 0, a short one scrolls by the shortfall", () => {
    // 411 + 62 + 62 | formula column of 112 -> its right edge is 647.
    const e = leftEdges([411, 62, 62, 112]);
    expect(openScrollLeft(e, 3, 3, 700)).toBe(0);
    expect(openScrollLeft(e, 3, 3, 500)).toBe(147);
  });
});

describe("slotsScrolledOut", () => {
  it("counts the slots that start left of the scroll offset", () => {
    const edges = leftEdges([25, 25, 212, 25]);
    expect([0, 1, 26, 51, 400].map((s) => slotsScrolledOut(edges, s))).toEqual([0, 1, 2, 3, 4]);
  });
  it("matches ceil(scroll / width) for equal widths", () => {
    const edges = leftEdges(new Array(10).fill(112));
    for (const s of [0, 1, 112, 113, 500]) expect(slotsScrolledOut(edges, s)).toBe(Math.min(10, Math.ceil(s / 112)));
  });
});
