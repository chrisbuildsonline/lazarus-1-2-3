// The person's repairs on the file as shown and as exported (approve-fix). The engine's proposals come
// from the worker (RaisedSheet.repairs); the decisions are a RepairLog per file. The file as found is
// never changed: an approved repair is shown on a copy, with its input restored in the sheet and its
// cell marked, while the cell's engine status and the totals stay as found.
import type { CellResult } from "../../verify/index.ts";
import { afterRepairTotals, decidedAt, repairState, type RepairLog, type RepairProposal, type RepairState, type ReportRepairs } from "../../verify/repair.ts";
import type { RaisedFile, RaisedSheet, WireSheet } from "../../workers/verify-protocol.ts";
import { COPY } from "../copy.ts";

export const repairId = (sheet: RaisedSheet, cell: string) => `${sheet.name}!${cell}`;

export type ShownRepair = { id: string; proposal: RepairProposal; state: RepairState; at: string | null };

export function repairFor(file: RaisedFile, sheetIndex: number, cell: string, log: RepairLog): ShownRepair | null {
  const sheet = file.sheets[sheetIndex];
  const proposal = sheet?.repairs?.find((r) => r.cell === cell);
  if (!sheet || !proposal) return null;
  const id = repairId(sheet, cell);
  return { id, proposal, state: repairState(log, id), at: decidedAt(log, id) };
}

const approvedOf = (sheet: RaisedSheet, log: RepairLog) => (sheet.repairs ?? []).filter((r) => repairState(log, repairId(sheet, r.cell)) === "approved");

/** The wire sheet with each approved input added as a number cell, in row-major order. */
function restore(sheet: WireSheet, approved: readonly RepairProposal[]): WireSheet {
  if (approved.length === 0) return sheet;
  const added = approved.map((r) => ({ kind: "number" as const, col: r.input.col, row: r.input.row, value: r.value }));
  return { ...sheet, cells: [...sheet.cells, ...added].sort((a, b) => a.row - b.row || a.col - b.col) };
}

export function withRepairs(file: RaisedFile, log: RepairLog): RaisedFile {
  if (!file.sheets.some((s) => approvedOf(s, log).length > 0)) return file;
  return {
    ...file,
    sheets: file.sheets.map((s) => {
      const approved = approvedOf(s, log);
      if (approved.length === 0) return s;
      const marks = new Map(approved.map((r) => [r.cell, { input: r.input.address, value: r.value, at: decidedAt(log, repairId(s, r.cell))! }]));
      const cells = s.verification.cells.map((c): CellResult => (marks.has(c.address) ? { ...c, repaired: marks.get(c.address)! } : c));
      return { ...s, sheet: restore(s.sheet, approved), verification: { ...s.verification, cells } };
    }),
  };
}

/** The after-repair counts of one sheet, or null while nothing on it is approved. */
export function afterRepairs(sheet: RaisedSheet, log: RepairLog) {
  const approved = approvedOf(sheet, log).length;
  return approved === 0 ? null : afterRepairTotals(sheet.verification.totals, approved);
}

/** Per sheet: the sheet to write (approved inputs restored) and its cell notes; for the report: every decided repair. */
export function repairExport(file: RaisedFile, log: RepairLog): { sheets: { sheet: WireSheet; notes: Record<string, string> }[]; report: { repairs?: ReportRepairs } } {
  const sheets = file.sheets.map((s) => {
    const approved = approvedOf(s, log);
    const notes: Record<string, string> = {};
    for (const r of approved) {
      notes[r.input.address] = COPY.repairNoteInput(r.cell, decidedAt(log, repairId(s, r.cell))!);
      notes[r.cell] = COPY.repairNoteTarget(r.input.address);
    }
    return { sheet: restore(s.sheet, approved), notes };
  });
  if (log.events.length === 0) return { sheets, report: {} };
  const items = file.sheets.flatMap((s) =>
    (s.repairs ?? []).flatMap((r) => {
      const id = repairId(s, r.cell);
      const state = repairState(log, id);
      if (!log.events.some((e) => e.id === id)) return [];
      const { cell, value, solve, arithmetic, remembered, recheck, neighbours } = r;
      return [{ id, sheet: s.name, cell, input: r.input.address, value, solve, arithmetic, remembered, recheck, neighbours: neighbours.map((x) => ({ ...x })), state, decidedAt: decidedAt(log, id) }];
    }),
  );
  const approved = file.sheets.reduce((n, s) => n + approvedOf(s, log).length, 0);
  const totals = file.sheets.map((s) => s.verification.totals);
  const sum = (k: "formulas" | "matched" | "mismatched" | "unverifiable") => totals.reduce((n, t) => n + t[k], 0);
  const after = { formulas: sum("formulas"), matched: sum("matched"), repaired: approved, mismatched: sum("mismatched") - approved, unverifiable: sum("unverifiable") };
  return { sheets, report: { repairs: { items, events: [...log.events], after } } };
}
