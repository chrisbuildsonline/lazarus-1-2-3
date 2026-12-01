// classify: compare the recalculated outcome with the cached value (design.md "Classification"),
// and build one CellResult per formula cell. Decoding happens in recalc.ts, before evaluation.
import { excelSheetNames, printLotus, sheetLetter, translateFormula, type Expr, type SheetNamer } from "../formula/index.ts";
import { a1, cellKey, cellsInRowMajorOrder, type Cell, type Sheet, type Workbook } from "../parser/index.ts";
import { filterRange, precedents } from "./graph.ts";
import { dialectOf, recalcSheet, recalcWorkbook, type CellOutcome } from "./recalc.ts";
import { withinTolerance } from "./tolerance.ts";
import { cachedNotANumber, labelResult, matchedReason, mismatchedReason, str, stringResult, valueFromDouble, type Outcome, type Reason, type Value } from "./value.ts";

export type Status = "matched" | "mismatched" | "unverifiable";

export type InputRow = { address: string; kind: "number" | "label" | "empty" | "formula"; value: Value | null; cached: Value | null };

export type CellResult = {
  address: string;
  col: number;
  row: number;
  status: Status;
  /** null only for a cached NaN. */
  cached: Value | null;
  /** null when the engine could not compute one. */
  recalculated: Value | null;
  reason: Reason;
  /** Excel text, for display; null when the translation fails. */
  formula: string | null;
  /** Lotus @ text of the decoded formula, for the report; null when decoding fails. */
  lotusFormula: string | null;
  candidateOpcodes: number[];
  /** Mismatched only: the first 20 direct precedents. */
  inputs?: InputRow[];
  inputsOmitted?: number;
  /** Never set by the engine: the app's copy of a cell the person repaired (src/ui/model/repairs.ts). */
  repaired?: { input: string; value: number; at: string };
};

const MAX_INPUTS = 20;

/**
 * What the file remembers for a formula cell: the text of its STRING record when it has one, else the
 * stored double (null for NaN). The one place that decides it, for classification and for repairs.
 */
export function storedValue(cell: Extract<Cell, { kind: "formula" }>): Value | null {
  return cell.text !== undefined ? str(cell.text) : valueFromDouble(cell.cached);
}

/** One sheet as classification reads it: its cells, the outcomes of its formulas, its Excel-side name. */
type Member = { sheet: Sheet; outcomes: ReadonlyMap<number, CellOutcome>; all: Cell[]; allKeys: number[] };

const member = (sheet: Sheet, outcomes: ReadonlyMap<number, CellOutcome>): Member => {
  const all = cellsInRowMajorOrder(sheet);
  return { sheet, outcomes, all, allKeys: all.map((c) => cellKey(c.col, c.row)) };
};

/**
 * One result per formula cell of `own`, in row-major order (requirement 13). `find` gives another sheet
 * by its WK3 sheet byte; `sheetName` names a sheet byte for the Excel text (both only for a workbook).
 */
function classifyMember(own: Member, find: (sheetByte: number) => Member | undefined, sheetName?: SheetNamer): CellResult[] {
  const { sheet, outcomes } = own;

  /** Requirement 35: each direct precedent (references, and the cells a range holds) with both values. */
  const inputs = (ast: Expr): InputRow[] => {
    const p = precedents(ast);
    // Own-sheet cells first, as before, then each other sheet by its byte.
    const bySheet = new Map<number, Set<number>>();
    const add = (sheetByte: number, key: number) => bySheet.set(sheetByte, (bySheet.get(sheetByte) ?? new Set<number>()).add(key));
    for (const r of p.refs) add(r.sheet ?? -1, cellKey(r.col, r.row));
    for (const r of p.ranges) {
      const target = r.from.sheet === undefined ? own : find(r.from.sheet);
      if (target) for (const k of filterRange(r, target.allKeys)) add(r.from.sheet ?? -1, k);
    }
    return [...bySheet.keys()]
      .sort((x, y) => x - y)
      .flatMap((sheetByte) =>
        [...bySheet.get(sheetByte)!]
          .sort((x, y) => x - y)
          .map((k): InputRow => {
            const target = sheetByte === -1 ? own : find(sheetByte);
            const c = target?.sheet.cells.get(k);
            const address = `${sheetByte === -1 ? "" : `${sheetLetter(sheetByte)}:`}${a1(k % 65536, Math.floor(k / 65536))}`;
            if (!c) return { address, kind: "empty", value: null, cached: null };
            if (c.kind === "label") return { address, kind: "label", value: null, cached: null };
            if (c.kind !== "formula") return { address, kind: "number", value: valueFromDouble(c.value), cached: valueFromDouble(c.value) };
            const o = target!.outcomes.get(k)!.outcome;
            return { address, kind: "formula", value: o.ok ? o.v : null, cached: storedValue(c) };
          }),
      );
  };

  return own.all.flatMap((cell: Cell): CellResult[] => {
    if (cell.kind !== "formula") return [];
    const { outcome, ast, candidateOpcodes } = outcomes.get(cellKey(cell.col, cell.row))!;
    const cached = storedValue(cell);
    const { status, reason } = classify(cached, outcome);
    const formula = translateFormula(cell.rpn, { col: cell.col, row: cell.row, sheet: sheet.sheetIndex }, dialectOf(sheet), sheetName).excel;
    const recalculated = outcome.ok ? outcome.v : null;
    const result: CellResult = { address: a1(cell.col, cell.row), col: cell.col, row: cell.row, status, cached, recalculated, reason, formula, lotusFormula: ast ? printLotus(ast) : null, candidateOpcodes };
    if (status === "mismatched" && ast) {
      const rows = inputs(ast);
      result.inputs = rows.slice(0, MAX_INPUTS);
      if (rows.length > MAX_INPUTS) result.inputsOmitted = rows.length - MAX_INPUTS;
    }
    return [result];
  });
}

/** One result per formula cell, in row-major order (requirement 13). A sheet alone: it cannot read another sheet. */
export function classifySheet(sheet: Sheet): CellResult[] {
  return classifyMember(member(sheet, recalcSheet(sheet)), () => undefined);
}

/**
 * One result list per sheet of the workbook, in order, from one recalculation across all sheets (a formula
 * may read a formula on another sheet). The Excel text names other sheets as the XLSX writer names them.
 */
export function classifyWorkbook(workbook: Workbook): CellResult[][] {
  const outcomes = recalcWorkbook(workbook);
  const members = workbook.sheets.map((s, i) => member(s.sheet, outcomes[i]!));
  const byByte = new Map(workbook.sheets.map((s, i) => [s.sheet.sheetIndex ?? i, members[i]!] as const));
  const names = excelSheetNames(workbook.sheets.map((s) => s.name));
  const nameOf = new Map(workbook.sheets.map((s, i) => [s.sheet.sheetIndex ?? i, names[i]!] as const));
  return members.map((m) => classifyMember(m, (b) => byByte.get(b), (b) => nameOf.get(b)));
}

export function classify(cached: Value | null, outcome: Outcome<Value>): { status: Status; reason: Reason } {
  const unverifiable = (reason: Reason) => ({ status: "unverifiable" as const, reason });
  if (!outcome.ok) return unverifiable(outcome.u);
  const r = outcome.v;
  if (r.t === "str") {
    // Only text the file stored can be compared with text; a stored number or NaN gives nothing to compare.
    if (cached?.t !== "str") return unverifiable(stringResult());
    return cached.v === r.v
      ? { status: "matched", reason: { code: "exact", message: `The recalculated text "${r.v}" equals the stored text.` } }
      : { status: "mismatched", reason: mismatchedReason(cached, r) };
  }
  if (r.t === "num" && r.label) return unverifiable(labelResult());
  if (cached === null) return unverifiable(cachedNotANumber());
  if (r.t === "num" && cached.t === "num" && withinTolerance(cached.v, r.v)) return { status: "matched", reason: matchedReason(cached.v, r.v) };
  if ((r.t === "err" || r.t === "na") && cached.t === r.t) return { status: "matched", reason: { code: "exact", message: `The recalculated value is ${r.t.toUpperCase()}, as stored.` } };
  return { status: "mismatched", reason: mismatchedReason(cached, r) };
}
