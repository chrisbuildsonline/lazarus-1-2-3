import { describe, expect, it } from "vitest";
import { colOfSlot, hiddenLetters, pinnedCols, slotOf } from "../../../../src/ui/model/pinned.ts";

describe("pinnedCols", () => {
  it("is sorted, unique and at most 2", () => {
    expect(pinnedCols([5, 2, 5])).toEqual([2, 5]);
    expect(pinnedCols([9, 3, 1])).toEqual([1, 3]);
    expect(pinnedCols([])).toEqual([]);
  });
});

describe("slots: the columns that are not pinned, in sheet order", () => {
  it("slotOf and colOfSlot are inverse for every unpinned column", () => {
    for (const pins of [[], [0], [2], [1, 4], [2, 3]]) {
      for (let col = 0; col < 12; col++) {
        if (pins.includes(col)) continue;
        expect(colOfSlot(pins, slotOf(pins, col)), `${pins} ${col}`).toBe(col);
      }
    }
  });

  it("with C pinned: A and B keep their slots, D takes slot 2", () => {
    // Columns A B D E ... in slots 0 1 2 3 ...
    expect([0, 1, 3, 4].map((c) => slotOf([2], c))).toEqual([0, 1, 2, 3]);
    expect([0, 1, 2, 3].map((s) => colOfSlot([2], s))).toEqual([0, 1, 3, 4]);
  });

  it("with no pins, a slot is the column", () => {
    expect(slotOf([], 7)).toBe(7);
    expect(colOfSlot([], 7)).toBe(7);
  });
});

describe("hiddenLetters: the columns scrolled out of view, as the chip names them", () => {
  it("names one column, a run, and runs split by a pinned column", () => {
    expect(hiddenLetters([], 1)).toBe("A");
    expect(hiddenLetters([], 4)).toBe("A–D");
    // Slots 0 to 4 with C pinned are A B D E F.
    expect(hiddenLetters([2], 5)).toBe("A–B, D–F");
    // Pinned A: slot 0 is B.
    expect(hiddenLetters([0], 3)).toBe("B–D");
  });

  it("is null when nothing is hidden", () => {
    expect(hiddenLetters([2], 0)).toBeNull();
    expect(hiddenLetters([], 0)).toBeNull();
  });
});
