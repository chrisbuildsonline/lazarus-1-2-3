// recalcSheet: decode every formula, order them naturally (S26) and evaluate each once, reading
// precedent outcomes that the order guarantees are already set. The Sheet is only read.
import { decodeRpn, sheetLetter, type Dialect, type Expr } from "../formula/index.ts";
import { a1, cellKey, cellsInRowMajorOrder, type Cell, type Sheet, type Workbook } from "../parser/index.ts";
import { evaluate, type CellRead, type EvalContext, type RangeItem } from "./evaluate.ts";
import { buildGraph, buildWorkbookGraph, naturalOrder, nodeKey, precedents, type Precedents } from "./graph.ts";
import { circularReference, crossSheetAlone, decodeError, labelResult, missingSheet, stringResult, unknownOpcode, type Outcome, type Unverifiable, type Value } from "./value.ts";

export type CellOutcome = {
  outcome: Outcome<Value>;
  /** The Lotus AST, null when decoding failed. */
  ast: Expr | null;
  /** Candidate opcodes the formula uses (unconfirmed-opcode warnings), sorted, no repeats. */
  candidateOpcodes: number[];
};

type FormulaCell = Extract<Cell, { kind: "formula" }>;

/** The RPN dialect of a sheet: WK3 sheets use the Release 3 token table. */
export const dialectOf = (sheet: Sheet): Dialect => (sheet.format === "wk3" ? "wk3" : "wk1");

/** Requirements 66 to 69: the Lotus AST, or why there is none. */
function decode(cell: FormulaCell, sheet: Sheet): { ast: Expr | null; failure: Unverifiable | null; candidateOpcodes: number[] } {
  const d = decodeRpn(cell.rpn, { col: cell.col, row: cell.row, sheet: sheet.sheetIndex }, dialectOf(sheet));
  const candidates = d.diagnostics.flatMap((x) => (x.code === "unconfirmed-opcode" && x.opcode !== undefined ? [x.opcode] : []));
  const candidateOpcodes = [...new Set(candidates)].sort((a, b) => a - b);
  if (d.ast) return { ast: d.ast, failure: null, candidateOpcodes };
  const first = d.diagnostics.find((x) => x.severity === "error");
  const failure = d.unknown
    ? unknownOpcode(d.unknown.opcode, d.unknown.offset)
    : decodeError(first?.code ?? "decode-error", first?.message ?? "no syntax tree");
  return { ast: null, failure, candidateOpcodes };
}

/** Every sheet byte a decoded formula names, other than the formula's own sheet (a reference carries `sheet` only then). */
function sheetsRead(ast: Expr): number[] {
  const p = precedents(ast);
  const bytes = new Set<number>();
  for (const r of p.refs) if (r.sheet !== undefined) bytes.add(r.sheet);
  for (const r of p.ranges) if (r.from.sheet !== undefined) bytes.add(r.from.sheet);
  return [...bytes].sort((a, b) => a - b);
}

/** One sheet as the evaluator reads it. */
type Entry = { sheet: Sheet; all: Cell[]; out: ReadonlyMap<number, CellOutcome> };

export function recalcSheet(sheet: Sheet): Map<number, CellOutcome> {
  const all = cellsInRowMajorOrder(sheet);
  const formulas = all.filter((c): c is FormulaCell => c.kind === "formula");
  const out = new Map<number, CellOutcome>();
  const deps = new Map<number, Precedents>();
  const decoded = new Map<number, ReturnType<typeof decode>>();
  for (const c of formulas) {
    const key = cellKey(c.col, c.row);
    const d = decode(c, sheet);
    // A reference to another sheet needs the workbook (recalcWorkbook); alone, the stored result is all there is.
    if (d.ast && sheetsRead(d.ast).length > 0) d.failure = crossSheetAlone();
    decoded.set(key, d);
    deps.set(key, d.ast && !d.failure ? precedents(d.ast) : { refs: [], ranges: [] });
  }
  const ctx = sheetContext(sheet, out, all);

  for (const component of naturalOrder(buildGraph(deps))) {
    const circular = component.cycle ? circularReference(component.members.map((k) => a1(k % 65536, Math.floor(k / 65536)))) : null;
    for (const key of component.members) {
      const d = decoded.get(key)!;
      const outcome: Outcome<Value> = circular
        ? { ok: false, u: circular }
        : d.failure
          ? { ok: false, u: d.failure }
          : evaluate(d.ast!, ctx);
      out.set(key, { outcome, ast: d.ast, candidateOpcodes: d.candidateOpcodes });
    }
  }
  return out;
}

const SHEET_SPAN = 2 ** 30;

/**
 * The outcomes of every formula of a workbook, one map per sheet in workbook order, calculated in one
 * dependency order across all sheets: a formula reads the outcome of a formula on another sheet, and a
 * cycle may pass through several. A sheet is named by its WK3 sheet byte (`sheetIndex`, else its position).
 */
export function recalcWorkbook(workbook: Workbook): Map<number, CellOutcome>[] {
  const entries = new Map<number, Entry>();
  const outs = workbook.sheets.map(() => new Map<number, CellOutcome>());
  const bytes = workbook.sheets.map((s, i) => s.sheet.sheetIndex ?? i);
  workbook.sheets.forEach((s, i) => entries.set(bytes[i]!, { sheet: s.sheet, all: cellsInRowMajorOrder(s.sheet), out: outs[i]! }));

  const decoded = new Map<number, ReturnType<typeof decode>>();
  const nodes = new Map<number, Map<number, Precedents>>();
  for (const [byte, entry] of entries) {
    const mine = new Map<number, Precedents>();
    nodes.set(byte, mine);
    for (const c of entry.all) {
      if (c.kind !== "formula") continue;
      const node = nodeKey(byte, c.col, c.row);
      const d = decode(c, entry.sheet);
      const missing = d.ast ? sheetsRead(d.ast).find((b) => !entries.has(b)) : undefined;
      if (missing !== undefined) d.failure = missingSheet(sheetLetter(missing));
      decoded.set(node, d);
      mine.set(node, d.ast && !d.failure ? precedents(d.ast) : { refs: [], ranges: [] });
    }
  }

  const contexts = new Map<number, EvalContext>();
  const contextOf = (byte: number) => {
    let ctx = contexts.get(byte);
    if (!ctx) {
      ctx = entryContext(entries.get(byte)!, (b) => entries.get(b));
      contexts.set(byte, ctx);
    }
    return ctx;
  };
  const indexOf = new Map(bytes.map((b, i) => [b, i]));

  for (const component of naturalOrder(buildWorkbookGraph(nodes))) {
    const where = (k: number) => ({ byte: Math.floor(k / SHEET_SPAN), key: k % SHEET_SPAN });
    // Addresses are written from the point of view of the formula's own sheet: A1 here, B:A1 elsewhere.
    const circularFor = (own: number) => {
      const mine = component.members.filter((k) => where(k).byte === own);
      const others = component.members.filter((k) => where(k).byte !== own);
      return circularReference([...mine, ...others].map((k) => { const { byte, key } = where(k); return `${byte === own ? "" : `${sheetLetter(byte)}:`}${a1(key % 65536, Math.floor(key / 65536))}`; }));
    };
    const circulars = new Map<number, ReturnType<typeof circularReference>>();
    for (const node of component.members) {
      const { byte, key } = where(node);
      const d = decoded.get(node)!;
      let circular = null;
      if (component.cycle) {
        circular = circulars.get(byte) ?? circularFor(byte);
        circulars.set(byte, circular);
      }
      const outcome: Outcome<Value> = circular ? { ok: false, u: circular } : d.failure ? { ok: false, u: d.failure } : evaluate(d.ast!, contextOf(byte));
      outs[indexOf.get(byte)!]!.set(key, { outcome, ast: d.ast, candidateOpcodes: d.candidateOpcodes });
    }
  }
  return outs;
}

/** How a formula of this sheet reads cells: a precedent formula reads its outcome in `out`. */
export function sheetContext(sheet: Sheet, out: ReadonlyMap<number, CellOutcome>, all: Cell[] = cellsInRowMajorOrder(sheet)): EvalContext {
  // A formula checked on its own sheet has no reference to another one (recalcSheet refuses those).
  return entryContext({ sheet, out, all }, () => undefined);
}

/** The context of one sheet's formulas; `find` gives another sheet by its byte. */
function entryContext(own: Entry, find: (sheetByte: number) => Entry | undefined): EvalContext {
  const read = (entry: Entry, cell: Cell | undefined): CellRead => {
    if (!cell) return { t: "empty" };
    if (cell.kind === "label") return { t: "label" };
    if (cell.kind !== "formula") return { t: "number", v: cell.value };
    const o = entry.out.get(cellKey(cell.col, cell.row))!.outcome;
    // A text or label result is itself unverifiable (string-result, U02), so a formula that needs it is too.
    if (o.ok && o.v.t === "str") return { t: "formula", o: { ok: false, u: stringResult() } };
    if (o.ok && o.v.t === "num" && o.v.label) return { t: "formula", o: { ok: false, u: labelResult() } };
    return { t: "formula", o };
  };
  const target = (sheet: number | undefined) => (sheet === undefined ? own : find(sheet));
  const item = (entry: Entry, sheet: number | undefined) => (c: Cell): RangeItem => ({ col: c.col, row: c.row, ...(sheet === undefined ? {} : { sheet }), read: read(entry, c) });
  return {
    read: (col, row, sheet) => {
      const entry = target(sheet);
      return entry ? read(entry, entry.sheet.cells.get(cellKey(col, row))) : { t: "empty" };
    },
    rangeItems(from, to, sheet) {
      const entry = target(sheet);
      if (!entry) return [];
      const make = item(entry, sheet);
      // Visit the rectangle when it is no larger than the sheet, else filter the sheet's cells.
      const area = (to.col - from.col + 1) * (to.row - from.row + 1);
      if (area > entry.all.length) return entry.all.filter((c) => c.col >= from.col && c.col <= to.col && c.row >= from.row && c.row <= to.row).map(make);
      const items: RangeItem[] = [];
      for (let row = from.row; row <= to.row; row++) {
        for (let col = from.col; col <= to.col; col++) {
          const c = entry.sheet.cells.get(cellKey(col, row));
          if (c) items.push(make(c));
        }
      }
      return items;
    },
  };
}
