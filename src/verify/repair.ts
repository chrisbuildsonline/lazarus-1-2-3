// proposeRepair: for a mismatched formula whose only missing input is one empty cell, the value that
// input must have held for the formula to give the result the file remembers. Solved exactly, by
// undoing + - * / and unary minus along the path from the formula to that one reference, then
// checked by recalculating the formula with the input restored. Anything else gets no proposal.
// The sheet passed in is only read; the restored input lives in a copy.
import { decodeRpn, printLotus, type Expr } from "../formula/index.ts";
import { a1, cellKey, cellsInRowMajorOrder, getCell, parseA1, type Sheet } from "../parser/index.ts";
import { classify, storedValue, type CellResult } from "./classify.ts";
import { evaluate } from "./evaluate.ts";
import { filterRange, precedents } from "./graph.ts";
import { dialectOf, recalcSheet, sheetContext } from "./recalc.ts";
import type { Totals } from "./report.ts";
import type { Reason } from "./value.ts";

export type RepairProposal = {
  /** The mismatched formula cell. */
  cell: string;
  /** The empty input to restore. */
  input: { address: string; col: number; row: number };
  /** The restored value. */
  value: number;
  /** The equation solved for the input, e.g. "C44 = L44 / V44". */
  solve: string;
  /** The same right-hand side with numbers, e.g. "0.176 / 0.012281069011234387". */
  arithmetic: string;
  /** The value the file remembers for the formula cell. */
  remembered: number;
  /** The formula recalculated with the input restored. */
  recheck: number;
  /** exact or within-tolerance: how the recheck compares with the remembered value. */
  reason: Reason;
  /** Up to two numbers nearest the input in its own column, top to bottom. */
  neighbours: { address: string; value: number }[];
};

type Target = { col: number; row: number };

const isTarget = (e: Expr, t: Target) => e.type === "ref" && e.ref.col === t.col && e.ref.row === t.row;

/** How often the expression reads the target: by reference, or anywhere inside a range (counted high). */
function reads(e: Expr, t: Target): number {
  switch (e.type) {
    case "ref":
      return isTarget(e, t) ? 1 : 0;
    case "range":
      return filterRange({ from: e.from, to: e.to }, [cellKey(t.col, t.row)]).length > 0 ? 2 : 0;
    case "paren":
      return reads(e.inner, t);
    case "unary":
      return reads(e.arg, t);
    case "binary":
      return reads(e.left, t) + reads(e.right, t);
    case "call":
      return e.args.reduce((n, a) => n + reads(a, t), 0);
    default:
      return 0;
  }
}

const group = (s: string) => (s.includes(" ") ? `(${s})` : s);

export function proposeRepair(sheet: Sheet, result: CellResult): RepairProposal | null {
  if (result.status !== "mismatched" || result.cached?.t !== "num" || result.inputsOmitted) return null;
  const empty = (result.inputs ?? []).filter((i) => i.kind === "empty");
  if (empty.length !== 1) return null;
  const target = parseA1(empty[0]!.address);
  const cell = getCell(sheet, result.col, result.row);
  if (!target || cell?.kind !== "formula") return null;
  const ast = decodeRpn(cell.rpn, { col: cell.col, row: cell.row, sheet: sheet.sheetIndex }, dialectOf(sheet)).ast;
  if (!ast || reads(ast, target) !== 1) return null;
  // Repairs work on one sheet: a formula that reads another sheet has inputs this check does not follow.
  const other = precedents(ast);
  if (other.refs.some((r) => r.sheet !== undefined) || other.ranges.some((r) => r.from.sheet !== undefined)) return null;

  const asFound = recalcSheet(sheet);
  const ctx = sheetContext(sheet, asFound);
  const remembered = result.cached.v;
  let want = remembered;
  let solve = result.address;
  let arithmetic = String(remembered);
  let node = ast;
  while (!isTarget(node, target)) {
    if (node.type === "paren") node = node.inner;
    else if (node.type === "unary" && (node.op === "neg" || node.op === "plus")) {
      if (node.op === "neg") {
        want = -want;
        solve = `-${group(solve)}`;
        arithmetic = `-${group(arithmetic)}`;
      }
      node = node.arg;
    } else if (node.type === "binary") {
      const left = reads(node.left, target) === 1;
      const other = left ? node.right : node.left;
      const o = evaluate(other, ctx);
      if (!o.ok || o.v.t !== "num" || o.v.label) return null;
      const k = o.v.v;
      const [ks, kn, s, a] = [printLotus(other), String(k), group(solve), group(arithmetic)];
      const step = (value: number, sym: string, num: string) => {
        want = value;
        solve = sym;
        arithmetic = num;
      };
      if (node.op === "add") step(want - k, `${s} - ${group(ks)}`, `${a} - ${kn}`);
      else if (node.op === "sub" && left) step(want + k, `${s} + ${group(ks)}`, `${a} + ${kn}`);
      else if (node.op === "sub") step(k - want, `${group(ks)} - ${s}`, `${kn} - ${a}`);
      else if (node.op === "mul" && k !== 0) step(want / k, `${s} / ${group(ks)}`, `${a} / ${kn}`);
      else if (node.op === "div" && left) step(want * k, `${s} * ${group(ks)}`, `${a} * ${kn}`);
      else if (node.op === "div" && want !== 0) step(k / want, `${group(ks)} / ${s}`, `${kn} / ${a}`);
      else return null;
      node = left ? node.left : node.right;
    } else return null;
  }
  if (!Number.isFinite(want)) return null;

  const key = cellKey(target.col, target.row);
  const restored: Sheet = { ...sheet, cells: new Map(sheet.cells).set(key, { kind: "number", col: target.col, row: target.row, value: want }) };
  const recalculated = recalcSheet(restored);
  const after = recalculated.get(cellKey(result.col, result.row))?.outcome;
  if (!after?.ok || after.v.t !== "num") return null;
  const check = classify(result.cached, after);
  if (check.status !== "matched") return null;
  // The restored input must not change the standing of any other formula on the sheet.
  for (const c of cellsInRowMajorOrder(sheet)) {
    if (c.kind !== "formula" || (c.col === result.col && c.row === result.row)) continue;
    const k = cellKey(c.col, c.row);
    const cached = storedValue(c);
    if (classify(cached, asFound.get(k)!.outcome).status !== classify(cached, recalculated.get(k)!.outcome).status) return null;
  }

  const neighbours = [...sheet.cells.values()]
    .filter((c) => c.col === target.col && c.row !== target.row && (c.kind === "number" || c.kind === "integer"))
    .sort((x, y) => Math.abs(x.row - target.row) - Math.abs(y.row - target.row) || x.row - y.row)
    .slice(0, 2)
    .sort((x, y) => x.row - y.row)
    .map((c) => ({ address: a1(c.col, c.row), value: (c as { value: number }).value }));

  return {
    cell: result.address,
    input: { address: a1(target.col, target.row), col: target.col, row: target.row },
    value: want,
    solve: `${a1(target.col, target.row)} = ${solve}`,
    arithmetic,
    remembered,
    recheck: after.v.v,
    reason: check.reason,
    neighbours,
  };
}

// ---------------------------------------------------------------------------------------------
// The person's decisions: an append-only log, folded into a state per repair. The caller passes the
// time; nothing here reads a clock. A decision that changes nothing returns the same log.

export type RepairAction = "approve" | "reject" | "undo";
/** `id` is the sheet name, "!" and the repaired cell, e.g. "A!V44". */
export type RepairEvent = { id: string; action: RepairAction; at: string };
export type RepairLog = { events: readonly RepairEvent[] };
export type RepairState = "proposed" | "approved" | "rejected";

export const emptyLog: RepairLog = { events: [] };

export function repairState(log: RepairLog, id: string): RepairState {
  const states: RepairState[] = ["proposed"];
  for (const e of log.events) {
    if (e.id !== id) continue;
    if (e.action !== "undo") states.push(e.action === "approve" ? "approved" : "rejected");
    else if (states.length > 1) states.pop();
  }
  return states.at(-1)!;
}

/** The time of the decision in force, null while the repair is only proposed. */
export function decidedAt(log: RepairLog, id: string): string | null {
  const live: RepairEvent[] = [];
  for (const e of log.events) {
    if (e.id !== id) continue;
    if (e.action === "undo") live.pop();
    else live.push(e);
  }
  return live.at(-1)?.at ?? null;
}

const decide = (log: RepairLog, id: string, action: "approve" | "reject", at: string): RepairLog =>
  repairState(log, id) === (action === "approve" ? "approved" : "rejected") ? log : { events: [...log.events, { id, action, at }] };

export const approveRepair = (log: RepairLog, id: string, at: string) => decide(log, id, "approve", at);
export const rejectRepair = (log: RepairLog, id: string, at: string) => decide(log, id, "reject", at);
/** Takes back the decision in force for this repair; nothing to take back returns the same log. */
export const undoRepair = (log: RepairLog, id: string, at: string): RepairLog => (repairState(log, id) === "proposed" ? log : { events: [...log.events, { id, action: "undo", at }] });

/** The counts after the approved repairs. A repaired cell is counted as repaired, never as matched. */
export function afterRepairTotals(totals: Totals, approved: number): { formulas: number; matched: number; repaired: number; mismatched: number; unverifiable: number } {
  return { formulas: totals.formulas, matched: totals.matched, repaired: approved, mismatched: totals.mismatched - approved, unverifiable: totals.unverifiable };
}

// ---------------------------------------------------------------------------------------------
// How the provenance report lists the decided repairs (src/report/types.ts re-exports these).

/** A repair the person decided on (approve-fix): the engine's proposal and the decision in force. */
export type ReportRepairItem = {
  id: string;
  sheet: string;
  cell: string;
  input: string;
  value: number;
  solve: string;
  arithmetic: string;
  remembered: number;
  recheck: number;
  neighbours: { address: string; value: number }[];
  state: RepairState;
  decidedAt: string | null;
};

/** Every decided repair, the decisions in order (the audit log), and the counts after the approved ones. */
export type ReportRepairs = {
  items: ReportRepairItem[];
  events: { id: string; action: RepairAction; at: string }[];
  after: { formulas: number; matched: number; repaired: number; mismatched: number; unverifiable: number };
};

