// The grid's column geometry (column-widths spec). Pure: widths in characters in, pixels and edges out.
// A column of 9 characters is the old fixed width (LAYOUT.colWidth); a file's own widths scale from it.
import { LAYOUT } from "./layout.ts";

/** The 1-2-3 default column width, in characters. */
export const DEFAULT_CHARS = 9;

/** Pixels of a column `chars` characters wide: 9 gives LAYOUT.colWidth (112). */
export function columnPx(chars: number): number {
  return Math.round((chars * LAYOUT.colWidth) / DEFAULT_CHARS);
}

export type Columns = {
  /** Columns in the used range. */
  count: number;
  /** Width in characters of a column: its stored width, else the file's default, else 9. */
  chars(col: number): number;
  px(col: number): number;
  /** Pixels of the `count` columns together. */
  total: number;
};

export function buildColumns(count: number, widths?: Readonly<Record<number, number>>, defaultChars?: number): Columns {
  const fallback = defaultChars ?? DEFAULT_CHARS;
  const chars = (col: number) => widths?.[col] ?? fallback;
  const px = (col: number) => columnPx(chars(col));
  let total = 0;
  for (let c = 0; c < count; c++) total += px(c);
  return { count, chars, px, total };
}

/** Prefix sums of slot widths: edges[i] is where slot i starts, edges[n] the total. */
export function leftEdges(widths: readonly number[]): number[] {
  const edges = [0];
  for (const w of widths) edges.push(edges[edges.length - 1]! + w);
  return edges;
}

/** The slots `[start, end)` that touch the viewport, plus overscan: windowRange for unequal widths. */
export function windowByEdges(args: { edges: readonly number[]; scroll: number; viewport: number; overscan: number }): { start: number; end: number } {
  const { edges, scroll, viewport, overscan } = args;
  const n = edges.length - 1;
  let first = 0;
  while (first < n && edges[first + 1]! <= scroll) first++;
  let end = 0;
  while (end < n && edges[end]! < scroll + viewport) end++;
  return { start: Math.min(Math.max(0, n - 1), Math.max(0, first - overscan)), end: Math.min(n, end + overscan) };
}

/**
 * Where the grid opens sideways, on slot edges. As before: when the formula block is wider than the body
 * and its first column is in view, stay at 0 (the budget keeps its program names). Otherwise the least
 * scroll that shows the last formula column, never past the left edge of the first (0 when it all fits).
 * The old rule also stayed at 0 when the block would have fitted: once KSBASE's narrow label columns
 * were drawn at their stored widths, N was in view and O was cut.
 */
export function openScrollLeft(edges: readonly number[], firstSlot: number, lastSlot: number, bodyWidth: number): number {
  const blockTooWide = edges[lastSlot + 1]! - edges[firstSlot]! > bodyWidth;
  if (blockTooWide && edges[firstSlot + 1]! <= bodyWidth) return 0;
  const toShowLast = edges[lastSlot + 1]! - bodyWidth;
  return Math.max(0, Math.min(edges[firstSlot]!, toShowLast));
}

/** Slots that start left of the scroll offset: the columns the "columns to the left" chip names. */
export function slotsScrolledOut(edges: readonly number[], scroll: number): number {
  let k = 0;
  while (k < edges.length - 1 && edges[k]! < scroll) k++;
  return k;
}
