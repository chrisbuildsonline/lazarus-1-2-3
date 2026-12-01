// The floppy boot (floppy-boot spec): a short resurrection over the Sheet view when one file opens.
// Pure: the phase schedule, the window of real cells the text screen shows (exactly as stored), and
// the count line. Presentation only: nothing here changes a cell, a status or a total.
import type { CellResult, Totals } from "../../verify/index.ts";
import type { WireSheet } from "../../workers/verify-protocol.ts";
import { COPY } from "../copy.ts";
import { deadCell } from "./dead-cell.ts";
import { formatNumber, formatValue } from "./format-value.ts";
import { partialTotals } from "./sweep.ts";
import { pinnedCols } from "./pinned.ts";

/** Fixed phase lengths in ms; the whole boot is their sum, under 4 s. The count holds long enough to read. */
export const BOOT = { insertMs: 700, screenMs: 500, riseMs: 1800, countMs: 900 } as const;
export const BOOT_TOTAL_MS = BOOT.insertMs + BOOT.screenMs + BOOT.riseMs + BOOT.countMs;
/** Under reduced motion the static final frame stays this long, unless the person continues. */
export const BOOT_STATIC_MS = 2000;
/** One rise step at most every this many ms (no flicker). */
export const BOOT_FRAME_MS = 50;

export type BootPhase = "insert" | "screen" | "rise" | "count" | "done";

export function phaseAt(t: number): BootPhase {
  if (t < BOOT.insertMs) return "insert";
  if (t < BOOT.insertMs + BOOT.screenMs) return "screen";
  if (t < BOOT.insertMs + BOOT.screenMs + BOOT.riseMs) return "rise";
  if (t < BOOT_TOTAL_MS) return "count";
  return "done";
}

/** How many of n cells have risen t ms after the boot started: none before the rise, all after it. */
export function risenAt(t: number, n: number): number {
  const start = BOOT.insertMs + BOOT.screenMs;
  if (n === 0 || t < start) return 0;
  if (t >= start + BOOT.riseMs) return n;
  const steps = Math.min(n, Math.floor(BOOT.riseMs / BOOT_FRAME_MS));
  const k = Math.min(steps, Math.floor((t - start) / (BOOT.riseMs / steps)));
  return Math.ceil((n * k) / steps);
}

export type BootCell = {
  col: number;
  row: number;
  /** The text the file stores: a label, a number, or a formula's remembered value. */
  text: string;
  align: "left" | "right";
  /** How many window columns the text may use: a label runs on over the empty cells to its right, as it did on screen in the DOS days. */
  span: number;
  /** Formula cells only: their place in verify order inside the window, and their real status. */
  rank?: number;
  status?: CellResult["status"];
};

/** An empty input of the dead cell, inside the window: drawn as a ghost (dead-cell spec). */
export type BootGhost = { address: string; col: number; row: number; /** The formula cell that reads it. */ cell: string };

export type BootWindow = {
  cols: number[];
  rows: number[];
  cells: BootCell[];
  formulas: number;
  /** The window columns that are followed by a gap: the next window column is not their neighbour in the sheet. */
  gaps: number[];
  ghosts: BootGhost[];
};

/** Empty rows shown after the file's last row. */
const PAD_ROWS = 2;

/** The rise order: verify order with the mismatched cells moved to the end, so the boot ends on the cell the file cannot prove. */
export function bootOrder(results: readonly CellResult[]): CellResult[] {
  return [...results.filter((r) => r.status !== "mismatched"), ...results.filter((r) => r.status === "mismatched")];
}

/** The status line's totals when `risen` of the formula cells have risen, in the rise order of the window. */
export function bootPartial(results: readonly CellResult[], engine: Totals, risen: number): Totals {
  return partialTotals(bootOrder(results), engine, risen);
}

const range = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

/** `count` consecutive indexes from the used range [lo, hi], holding `at`, starting at lo when it fits. */
/**
 * `count` consecutive indexes holding `at`: from `lo` when `at` is near the top of the used range,
 * else from `before` ahead of it. A short sheet still fills the screen with empty rows, as 1-2-3 did.
 */
function span(at: number, lo: number, count: number, before: number): number[] {
  if (at - lo < count) return range(lo, count);
  return range(Math.max(0, at - before), count);
}

/**
 * A number as a 1-2-3 screen showed it in a column `width` characters wide (9 wide, less the gap and the sign): the shortest form that
 * fits, fewer digits before it is cut (General format). Only the screen is rounded; the sheet and the
 * checks use the stored double.
 */
export function fitNumber(n: number, width = 7): string {
  const plain = String(n);
  if (plain.length <= width) return plain;
  if (Math.abs(n) >= 1) {
    for (let p = width; p >= 1; p--) {
      const t = n.toExponential(p - 1).replace("e+", "E");
      if (t.length <= width) return t;
    }
  }
  for (let p = width; p >= 1; p--) {
    const t = String(Number(n.toPrecision(p)));
    if (t.length <= width) return t;
  }
  return n.toExponential(0);
}

/**
 * At most `maxRows` by `maxCols` cells of the sheet, chosen around the first mismatched formula cell
 * in verify order, else the first formula cell, else the top left of the used range.
 */
export function bootWindow(sheet: WireSheet, results: readonly CellResult[], maxCols = 8, maxRows = 12): BootWindow {
  const cells = sheet.cells;
  if (cells.length === 0) return { cols: [], rows: [], cells: [], formulas: 0, gaps: [], ghosts: [] };
  const target = results.find((r) => r.status === "mismatched") ?? results[0];
  const lo = { col: Math.min(...cells.map((c) => c.col)), row: Math.min(...cells.map((c) => c.row)) };
  const hi = { col: Math.max(...cells.map((c) => c.col)), row: Math.max(...cells.map((c) => c.row)) };
  const at = target ?? lo;
  // Columns stay inside the used range (a wide sheet scrolls there). A dead input column that the
  // window does not hold goes in front of it, and the formula columns give up the room.
  const colsOf = (count: number) => {
    const start = at.col - lo.col < count ? lo.col : Math.max(lo.col, Math.min(at.col - Math.floor(count / 2), hi.col - count + 1));
    return range(start, count);
  };
  const dead = deadCell(results);
  let cols = colsOf(maxCols);
  const missing = dead ? pinnedCols(dead.inputs.map((i) => i.col)).filter((c) => !cols.includes(c)) : [];
  if (missing.length > 0 && missing.length < maxCols) cols = [...missing, ...colsOf(maxCols - missing.length)].sort((a, b) => a - b);
  const gaps = cols.filter((c, i) => i < cols.length - 1 && cols[i + 1]! - c > 1);
  // Rows: around the anchor, but the screen ends two empty rows after the file's last row.
  const rows = span(at.row, lo.row, maxRows, 2).filter((r) => r <= hi.row + PAD_ROWS);
  const inside = (c: { col: number; row: number }) => cols.includes(c.col) && rows.includes(c.row);
  const byKey = new Map(results.map((r) => [`${r.col}:${r.row}`, r]));
  // Verify order, with the mismatched cells last: the boot ends on the cell the file cannot prove.
  const ordered = bootOrder(results).filter(inside);
  let rank = 0;
  const order = new Map(ordered.map((r) => [`${r.col}:${r.row}`, rank++]));
  const taken = new Set(cells.filter(inside).map((c) => `${c.col}:${c.row}`));
  const spill = (col: number, row: number) => {
    let n = 1;
    for (let i = cols.indexOf(col) + 1; i < cols.length && !taken.has(`${cols[i]}:${row}`); i++) n++;
    return n;
  };
  const shown = cells.filter(inside).map((c): BootCell => {
    if (c.kind === "label") return { col: c.col, row: c.row, text: c.text, align: "left", span: spill(c.col, c.row) };
    if (c.kind !== "formula") return { col: c.col, row: c.row, text: fitNumber(c.value), align: "right", span: 1 };
    const r = byKey.get(`${c.col}:${c.row}`);
    const text = r?.cached?.t === "num" ? fitNumber(r.cached.v) : r ? formatValue(r.cached, "cached") : fitNumber(c.cached);
    return { col: c.col, row: c.row, text, align: "right", span: 1, ...(r ? { rank: order.get(`${c.col}:${c.row}`)!, status: r.status } : {}) };
  });
  const ghosts = (dead?.inputs ?? []).filter((i) => inside(i) && !taken.has(`${i.col}:${i.row}`)).map((i): BootGhost => ({ address: i.address, col: i.col, row: i.row, cell: dead!.cell }));
  return { cols, rows, cells: shown, formulas: order.size, gaps, ghosts };
}

/** The line the boot ends on, from the engine's totals (or the values read, for a file without formulas). */
export function countLine(t: Totals, values: number): string {
  if (t.formulas === 0) return COPY.bootValues(formatNumber(values));
  if (t.matched === t.formulas) return COPY.bootAllMatched(formatNumber(t.matched), formatNumber(t.formulas));
  const rest = [`${formatNumber(t.mismatched)} mismatched`, ...(t.unverifiable > 0 ? [`${formatNumber(t.unverifiable)} unverifiable`] : [])];
  return COPY.bootCounts(formatNumber(t.matched), formatNumber(t.formulas), rest.join(", "));
}

/**
 * The second line the boot ends on when a formula disagrees: the first mismatched cell, what the file
 * remembers for it, and its empty inputs when that is why. Null when every formula matched.
 */
export function findingLine(results: readonly CellResult[]): string | null {
  const r = results.find((c) => c.status === "mismatched");
  if (!r || r.cached?.t !== "num") return null;
  const empty = (r.inputs ?? []).filter((i) => i.kind === "empty").map((i) => i.address);
  return empty.length > 0 ? COPY.bootFindingEmpty(r.address, fitNumber(r.cached.v, 10), empty.join(" and ")) : COPY.bootFinding(r.address, fitNumber(r.cached.v, 10));
}
