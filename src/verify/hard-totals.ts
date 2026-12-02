// findHardTotals: typed numbers where the cells beside them are @SUM totals (hard-typed-totals spec).
// A second, independent reading of the sheet as found: it never feeds the recalculation, the
// classification, the totals or the XLSX, and changes no stored value. The sum it states is added
// here from stored values, by the engine, never by a model.
//
// The rules that keep the false alarms down are numbered as in requirements.md (4 to 9).
import { decodeRpn, type Expr } from "../formula/index.ts";
import { a1, cellKey, cellsInRowMajorOrder, getCell, type Cell, type Sheet } from "../parser/index.ts";
import { corners } from "./graph.ts";
import { dialectOf } from "./recalc.ts";
import { withinTolerance } from "./tolerance.ts";
import { valueFromDouble } from "./value.ts";

export type HardTotalAxis = "column" | "row";

export type HardTotalFinding = {
  address: string;
  col: number;
  row: number;
  /** The typed number, as stored. */
  value: number;
  /** column: a total for figures in its own column; row: for figures in its own row. */
  axis: HardTotalAxis;
  /** The cells it should add up: "F5:F12", or "F15:F17, F22:F25" for several runs. */
  range: string;
  /** The Excel text of the sum it stands in for: "SUM(F5:F12)". */
  expected: string;
  /** The @SUM total it touches. */
  neighbour: string;
  /** @SUM totals of this axis on its totals line. */
  peers: number;
  /** Those cells added up from the stored values. */
  sum: number;
  /** The typed number is within the one tolerance of `sum`. */
  agrees: boolean;
  message: string;
};

/** Requirement 5: a typed number reaches a total through at most this many other typed numbers... */
export const MAX_TYPED_BETWEEN = 2;
/** ...and at most this many empty cells (the gap column of a layout with a total in every second column). */
export const MAX_EMPTY_BETWEEN = 1;
/** Requirement 4: @SUM totals needed on the totals line. */
export const MIN_PEERS = 2;
/** Requirement 6: numbers needed among the figures. */
export const MIN_FIGURES = 2;

type Typed = Extract<Cell, { kind: "integer" | "number" }>;
/** `covered`: the positions its arguments cover, ascending, no repeats. */
type Peer = { line: number; pos: number; covered: number[] };

const isTyped = (c: Cell | undefined): c is Typed => c !== undefined && (c.kind === "integer" || c.kind === "number") && Number.isFinite(c.value);

/** A figure the stored sheet holds: a finite typed number, or a formula's finite stored number. */
export function figure(c: Cell): number | null {
  if (c.kind === "integer" || c.kind === "number") return Number.isFinite(c.value) ? c.value : null;
  if (c.kind === "formula" && c.text === undefined) {
    const v = valueFromDouble(c.cached);
    return v !== null && v.t === "num" ? v.v : null;
  }
  return null;
}

const lineOf = (axis: HardTotalAxis, c: Cell) => (axis === "column" ? c.col : c.row);
const posOf = (axis: HardTotalAxis, c: Cell) => (axis === "column" ? c.row : c.col);
const addressAt = (axis: HardTotalAxis, line: number, pos: number) => (axis === "column" ? a1(line, pos) : a1(pos, line));

/** Requirements 4 and 7: one @SUM of cells and ranges in the formula's own line, next to its figures, on its own sheet. */
function peerOf(axis: HardTotalAxis, cell: Cell, ast: Expr | null): Peer | null {
  if (!ast || ast.type !== "call" || ast.name.toUpperCase() !== "SUM" || ast.args.length === 0) return null;
  const own = lineOf(axis, cell);
  const pos = posOf(axis, cell);
  const covered = new Set<number>();
  for (const arg of ast.args) {
    if (arg.type === "ref") {
      if (arg.ref.sheet !== undefined) return null;
      if ((axis === "column" ? arg.ref.col : arg.ref.row) !== own) return null;
      covered.add(axis === "column" ? arg.ref.row : arg.ref.col);
    } else if (arg.type === "range") {
      if (arg.from.sheet !== undefined || arg.to.sheet !== undefined) return null;
      const r = corners({ from: arg.from, to: arg.to });
      if (axis === "column" ? r.from.col !== own || r.to.col !== own : r.from.row !== own || r.to.row !== own) return null;
      for (let p = axis === "column" ? r.from.row : r.from.col; p <= (axis === "column" ? r.to.row : r.to.col); p++) covered.add(p);
    } else return null;
  }
  const list = [...covered].sort((a, b) => a - b);
  if (list.length < 2) return null;
  const below = list[0]! > pos && list[0] === pos + 1;
  const above = list[list.length - 1]! < pos && list[list.length - 1] === pos - 1;
  return below || above ? { line: own, pos, covered: list } : null;
}

/** Positions 3, 4, 5 and 9 on column F -> F4:F6 and F10, as text. */
function runs(axis: HardTotalAxis, line: number, covered: readonly number[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < covered.length; ) {
    let j = i;
    while (j + 1 < covered.length && covered[j + 1] === covered[j]! + 1) j++;
    out.push(i === j ? addressAt(axis, line, covered[i]!) : `${addressAt(axis, line, covered[i]!)}:${addressAt(axis, line, covered[j]!)}`);
    i = j + 1;
  }
  return out;
}

const message = (f: Pick<HardTotalFinding, "address" | "value" | "axis" | "range" | "sum" | "agrees">): string => {
  const same = f.axis === "column" ? "rows" : "columns";
  const head = `${f.address} is a typed number, ${f.value}. The cells beside it are @SUM totals of the figures in the same ${same}. ${f.range} adds up to ${f.sum} today`;
  return f.agrees ? `${head}, but a typed number will not follow a change.` : `${head}, so the typed number is ${Math.abs(f.value - f.sum)} away from it.`;
};

function scan(sheet: Sheet, axis: HardTotalAxis, cells: readonly Cell[], asts: ReadonlyMap<number, Expr | null>): HardTotalFinding[] {
  // Totals lines: position -> line -> peer.
  const lines = new Map<number, Map<number, Peer>>();
  for (const c of cells) {
    if (c.kind !== "formula") continue;
    const peer = peerOf(axis, c, asts.get(cellKey(c.col, c.row)) ?? null);
    if (!peer) continue;
    const onLine = lines.get(peer.pos) ?? new Map<number, Peer>();
    onLine.set(peer.line, peer);
    lines.set(peer.pos, onLine);
  }
  const cellAt = (line: number, pos: number) => (axis === "column" ? getCell(sheet, line, pos) : getCell(sheet, pos, line));
  const out: HardTotalFinding[] = [];
  for (const x of cells) {
    if (!isTyped(x)) continue;
    const pos = posOf(axis, x);
    const onLine = lines.get(pos);
    if (!onLine || onLine.size < MIN_PEERS) continue;
    const line = lineOf(axis, x);
    // Requirement 5: the nearest total on each side, passing a few typed numbers and one empty cell.
    const reach: { peer: Peer; steps: number; dir: -1 | 1 }[] = [];
    for (const dir of [-1, 1] as const) {
      let typed = 0;
      let empty = 0;
      for (let l = line + dir; ; l += dir) {
        const peer = onLine.get(l);
        if (peer) {
          reach.push({ peer, steps: typed + empty, dir });
          break;
        }
        const c = cellAt(l, pos);
        if (c === undefined && empty < MAX_EMPTY_BETWEEN) empty++;
        else if (isTyped(c) && typed < MAX_TYPED_BETWEEN) typed++;
        else break;
      }
    }
    reach.sort((a, b) => a.steps - b.steps || a.dir - b.dir);
    for (const { peer } of reach) {
      // Requirement 6: no label or non-number in the figures, and at least two numbers.
      let sum = 0;
      let numbers = 0;
      let plain = true;
      for (const p of peer.covered) {
        const c = cellAt(line, p);
        if (c === undefined) continue;
        const v = figure(c);
        if (v === null) {
          plain = false;
          break;
        }
        sum += v;
        numbers++;
      }
      if (!plain || numbers < MIN_FIGURES) continue;
      // Requirement 8: nothing in it can go stale.
      if (x.value === 0 && sum === 0) break;
      const parts = runs(axis, line, peer.covered);
      const agrees = withinTolerance(x.value, sum);
      const base = { address: a1(x.col, x.row), value: x.value, axis, range: parts.join(", "), sum, agrees };
      out.push({ ...base, col: x.col, row: x.row, expected: `SUM(${parts.join(",")})`, neighbour: addressAt(axis, peer.line, pos), peers: onLine.size, message: message(base) });
      break;
    }
  }
  return out;
}

/** The findings of one sheet, in row-major order, at most one per cell (requirements 1 to 9, 19). */
export function findHardTotals(sheet: Sheet): HardTotalFinding[] {
  const cells = cellsInRowMajorOrder(sheet);
  const asts = new Map<number, Expr | null>();
  for (const c of cells) {
    if (c.kind === "formula") asts.set(cellKey(c.col, c.row), decodeRpn(c.rpn, { col: c.col, row: c.row, sheet: sheet.sheetIndex }, dialectOf(sheet)).ast);
  }
  const found = new Map<number, HardTotalFinding>();
  // Requirement 9: the column axis first, so a cell that fits both is reported once, there.
  for (const axis of ["column", "row"] as const) {
    for (const f of scan(sheet, axis, cells, asts)) if (!found.has(cellKey(f.col, f.row))) found.set(cellKey(f.col, f.row), f);
  }
  return [...found.values()].sort((a, b) => a.row - b.row || a.col - b.col);
}
