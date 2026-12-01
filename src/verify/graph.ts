// The dependency graph between formula cells (requirements 30 to 33, rule S26). Nothing here
// recurses: the AST walk and the depth-first search keep their own stacks.
import type { Expr } from "../formula/index.ts";
import { cellKey } from "../parser/index.ts";

/** `sheet`: WK3 only, set when the corner is on a sheet other than the formula's own. */
export type Corner = { col: number; row: number; sheet?: number };
export type Rect = { from: Corner; to: Corner };

/** Requirement 41: the two corners as min and max. */
export function corners(r: Rect): Rect {
  const sheet = r.from.sheet === undefined ? {} : { sheet: r.from.sheet };
  return {
    from: { col: Math.min(r.from.col, r.to.col), row: Math.min(r.from.row, r.to.row), ...sheet },
    to: { col: Math.max(r.from.col, r.to.col), row: Math.max(r.from.row, r.to.row), ...sheet },
  };
}

export type Precedents = { refs: Corner[]; ranges: Rect[] };

const byKey = (a: Corner, b: Corner) => (a.sheet ?? -1) - (b.sheet ?? -1) || cellKey(a.col, a.row) - cellKey(b.col, b.row);

const colOf = (key: number) => key % 65536;
const rowOf = (key: number) => Math.floor(key / 65536);

/** The keys in the rectangle that pass `has`, by visiting every cell of it, row-major. */
export function enumerateRange(r: Rect, has: (key: number) => boolean): number[] {
  const out: number[] = [];
  for (let row = r.from.row; row <= r.to.row; row++) {
    for (let col = r.from.col; col <= r.to.col; col++) if (has(cellKey(col, row))) out.push(cellKey(col, row));
  }
  return out;
}

/** The keys in the rectangle, by testing each of `sorted` (ascending keys, so row-major) against it. */
export function filterRange(r: Rect, sorted: readonly number[]): number[] {
  return sorted.filter((k) => colOf(k) >= r.from.col && colOf(k) <= r.to.col && rowOf(k) >= r.from.row && rowOf(k) <= r.to.row);
}

const area = (r: Rect) => (r.to.col - r.from.col + 1) * (r.to.row - r.from.row + 1);

/**
 * One node per formula cell, an edge to each formula cell a reference or range reaches, edges in
 * ascending key order. A range of area A over F formula cells is enumerated when A <= F, and
 * otherwise each formula cell is tested against it, so a sparse full-grid range costs F.
 */
export function buildGraph(formulas: ReadonlyMap<number, Precedents>): Map<number, number[]> {
  const sorted = [...formulas.keys()].sort((a, b) => a - b);
  const graph = new Map<number, number[]>();
  for (const [key, p] of formulas) {
    const edges = new Set<number>();
    for (const r of p.refs) if (formulas.has(cellKey(r.col, r.row))) edges.add(cellKey(r.col, r.row));
    for (const r of p.ranges) {
      for (const k of area(r) <= sorted.length ? enumerateRange(r, (k) => formulas.has(k)) : filterRange(r, sorted)) edges.add(k);
    }
    graph.set(key, [...edges].sort((a, b) => a - b));
  }
  return graph;
}

export type Component = { members: number[]; cycle: boolean };

/**
 * Iterative Tarjan over `graph` (S26). Roots in ascending key order, edges in the ascending order
 * buildGraph gives. A component is emitted only after every component it points to, so the list is
 * a natural order that depends on addresses only. Members are sorted (row-major).
 */
export function naturalOrder(graph: ReadonlyMap<number, readonly number[]>): Component[] {
  const index = new Map<number, number>();
  const low = new Map<number, number>();
  const onStack = new Set<number>();
  const stack: number[] = [];
  const out: Component[] = [];
  const visit = (cell: number) => {
    index.set(cell, index.size);
    low.set(cell, index.get(cell)!);
    stack.push(cell);
    onStack.add(cell);
  };
  for (const root of [...graph.keys()].sort((a, b) => a - b)) {
    if (index.has(root)) continue;
    visit(root);
    const frames = [{ cell: root, next: 0 }];
    while (frames.length > 0) {
      const frame = frames[frames.length - 1]!;
      const edges = graph.get(frame.cell) ?? [];
      if (frame.next < edges.length) {
        const w = edges[frame.next++]!;
        if (!index.has(w)) {
          visit(w);
          frames.push({ cell: w, next: 0 });
        } else if (onStack.has(w)) low.set(frame.cell, Math.min(low.get(frame.cell)!, index.get(w)!));
        continue;
      }
      frames.pop();
      const parent = frames[frames.length - 1];
      if (parent) low.set(parent.cell, Math.min(low.get(parent.cell)!, low.get(frame.cell)!));
      if (low.get(frame.cell) !== index.get(frame.cell)) continue;
      const members: number[] = [];
      for (let w = stack.pop()!; ; w = stack.pop()!) {
        onStack.delete(w);
        members.push(w);
        if (w === frame.cell) break;
      }
      // Two or more members, or one cell with an edge to itself, is a circular reference.
      out.push({ members: members.sort((a, b) => a - b), cycle: members.length > 1 || edges.includes(frame.cell) });
    }
  }
  return out;
}

/** Node key of a cell in the workbook graph: sheet byte first, then row-major. cellKey stays below 2^29. */
export const nodeKey = (sheet: number, col: number, row: number): number => sheet * 2 ** 30 + cellKey(col, row);

/**
 * One node per formula cell of every sheet, an edge to each formula cell a reference or range reaches,
 * on whichever sheet it names. `sheets` maps a sheet byte to its formulas' precedents, keyed by
 * nodeKey (sheet, col, row); a corner with no `sheet` is on the formula's own sheet. Edges ascend.
 */
export function buildWorkbookGraph(sheets: ReadonlyMap<number, ReadonlyMap<number, Precedents>>): Map<number, number[]> {
  const sorted = new Map<number, number[]>();
  for (const [sheet, formulas] of sheets) sorted.set(sheet, [...formulas.keys()].map((k) => k - sheet * 2 ** 30).sort((a, b) => a - b));
  const graph = new Map<number, number[]>();
  for (const [own, formulas] of sheets) {
    for (const [node, p] of formulas) {
      const edges = new Set<number>();
      const has = (sheet: number, key: number) => sheets.get(sheet)?.has(sheet * 2 ** 30 + key) === true;
      for (const r of p.refs) {
        const sheet = r.sheet ?? own;
        if (has(sheet, cellKey(r.col, r.row))) edges.add(nodeKey(sheet, r.col, r.row));
      }
      for (const r of p.ranges) {
        const sheet = r.from.sheet ?? own;
        const keys = sorted.get(sheet);
        if (!keys) continue;
        const hits = area(r) <= keys.length ? enumerateRange(r, (k) => has(sheet, k)) : filterRange(r, keys);
        for (const k of hits) edges.add(sheet * 2 ** 30 + k);
      }
      graph.set(node, [...edges].sort((a, b) => a - b));
    }
  }
  return graph;
}

/** Every reference and range in the AST, in every branch (requirement 30); no repeats, sheet then row-major. */
export function precedents(ast: Expr): Precedents {
  const refs = new Map<string, Corner>();
  const ranges = new Map<string, Rect>();
  const sheetOf = (c: Corner) => c.sheet ?? -1;
  const corner = (c: Corner): Corner => (c.sheet === undefined ? { col: c.col, row: c.row } : { col: c.col, row: c.row, sheet: c.sheet });
  const stack: Expr[] = [ast];
  for (let e = stack.pop(); e; e = stack.pop()) {
    if (e.type === "ref") refs.set(`${sheetOf(e.ref)}:${cellKey(e.ref.col, e.ref.row)}`, corner(e.ref));
    else if (e.type === "range") {
      const r = corners(e);
      const rect = { from: corner(r.from), to: corner(r.to) };
      ranges.set(`${sheetOf(rect.from)}:${cellKey(rect.from.col, rect.from.row)}:${cellKey(rect.to.col, rect.to.row)}`, rect);
    } else if (e.type === "unary") stack.push(e.arg);
    else if (e.type === "binary") stack.push(e.left, e.right);
    else if (e.type === "paren") stack.push(e.inner);
    else if (e.type === "call") stack.push(...e.args);
  }
  return {
    refs: [...refs.values()].sort(byKey),
    ranges: [...ranges.values()].sort((a, b) => byKey(a.from, b.from) || byKey(a.to, b.to)),
  };
}
