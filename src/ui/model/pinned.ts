// Pinned columns of the grid (dead-cell spec). The pinned columns are drawn first, right after the
// row numbers; the other columns follow in sheet order. A column's *slot* is its place among those
// others, so the grid's virtual window runs over slots and a pinned column never takes part in it.
import { columnLetters } from "./grid-model.ts";

/** The most columns pinned. */
export const MAX_PINNED = 2;

/** Sorted, unique, at most MAX_PINNED. */
export function pinnedCols(cols: readonly number[]): number[] {
  return [...new Set(cols)].sort((a, b) => a - b).slice(0, MAX_PINNED);
}

/** The slot of an unpinned column: its column number minus the pinned columns before it. */
export function slotOf(pins: readonly number[], col: number): number {
  return col - pins.filter((p) => p < col).length;
}

/** The column in a slot (the inverse of `slotOf`; `pins` ascending). */
export function colOfSlot(pins: readonly number[], slot: number): number {
  let col = slot;
  for (const p of pins) {
    if (p <= col) col++;
    else break;
  }
  return col;
}

/** The letters of the unpinned columns in slots 0 to `slots - 1`, as runs: "A–D", "A–B, D–F"; null for none. */
export function hiddenLetters(pins: readonly number[], slots: number): string | null {
  const runs: [number, number][] = [];
  for (let s = 0; s < slots; s++) {
    const col = colOfSlot(pins, s);
    const last = runs[runs.length - 1];
    if (last && last[1] === col - 1) last[1] = col;
    else runs.push([col, col]);
  }
  if (runs.length === 0) return null;
  return runs.map(([a, b]) => (a === b ? columnLetters(a) : `${columnLetters(a)}–${columnLetters(b)}`)).join(", ");
}
