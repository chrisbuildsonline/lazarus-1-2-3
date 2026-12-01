// The Report step's view model (report-tab spec): strings and flags from a provenance report, with no
// React and no DOM. It prints values the way the downloaded HTML page does, every stored digit, and
// rounds nothing. ReportData is the part of the report this view reads; src/ui never names a type of
// src/report (the purity test), so downloads.ts returns the real report typed as this shape.
import type { HardTotalFinding, Status, Tolerance, Totals, Value } from "../../verify/index.ts";
import type { ReportRepairs } from "../../verify/repair.ts";
import { COPY } from "../copy.ts";
import { formatNumber } from "./format-value.ts";
import { typedTotalItem } from "./hard-totals-view.ts";
import { formatTenths, percentVerified } from "./totals.ts";

export type ReportData = {
  tool: { name: string; version: string };
  source: { fileName: string; sha256: string; byteLength: number; format: string };
  tolerance: Tolerance;
  totals: Totals;
  sheets?: { name: string; format: string; totals: Totals; wording?: string; fields?: string[] }[];
  unsupportedFeatures: { code: string; rule: string | null; name: string | null; count: number; addresses: string[] }[];
  unknownOpcodes: { opcode: string | null; count: number; addresses: string[] }[];
  rows: { address: string; lotusFormula: string | null; excelFormula: string | null; cached: Value | null; recalculated: Value | null; status: Status; reason: { message: string } }[];
  macros?: { kind: "macro" | "unknown-opcode"; title: string; steps: { label: string; raw: string }[]; explanation: string | null; model: string | null; status: "pending" | "approved" | "rejected"; decidedAt: string | null; cells: string[] }[];
  repairs?: ReportRepairs;
  hardTotals?: (HardTotalFinding & { sheet: string })[];
};

export type ReportRowModel = {
  address: string;
  lotus: string;
  excel: string;
  stored: string;
  recalculated: string;
  status: Status;
  reason: string;
  /** The person approved a repair of this cell. The status above stays as found. */
  repaired: boolean;
};

export type ReportModel = {
  facts: { label: string; value: string; mono?: boolean }[];
  headline: {
    /** "87.5%", or null when the file has no formulas. */
    pct: string | null;
    /** "100.0% after repair", only when the person approved a repair. */
    after: string | null;
    counts: { formulas: string; matched: string; mismatched: string; unverifiable: string };
    line: string;
    kept: string;
  };
  sheets: { name: string; line: string; wording: string | null; fields: string | null }[];
  repairs: null | {
    notice: string;
    caveat: string;
    items: { title: string; state: string; tone: "proposed" | "approved" | "rejected"; when: string | null; restore: string; detail: string; neighbours: string | null }[];
    afterLine: string;
    log: { at: string; text: string }[];
  };
  /** Typed numbers where the cells beside them are @SUM totals; null without findings. */
  hardTotals: null | {
    title: string;
    notice: string;
    limits: string;
    items: { title: string; state: string; tone: "agrees" | "differs"; message: string; stands: string }[];
  };
  features: { label: string; detail: string }[];
  opcodes: { label: string; detail: string }[];
  macrosNotice: string;
  macros:
    | null
    | {
        kind: string;
        title: string;
        decision: string;
        state: "pending" | "approved" | "rejected";
        when: string | null;
        cells: string;
        steps: { raw: string; label: string }[];
        explanation: string | null;
        model: string | null;
      }[];
  rows: ReportRowModel[];
};

/** The text of a value in the downloaded page: every digit, ERR, NA, a quoted string, or none. */
export function valueText(v: Value | null): string {
  if (v === null) return COPY.reportNoFormula;
  switch (v.t) {
    case "num":
      return String(v.v);
    case "str":
      return `"${v.v}"`;
    case "err":
      return "ERR";
    case "na":
      return "NA";
  }
}

const pctOf = (totals: Totals): string | null => {
  const p = percentVerified(totals);
  return p.kind === "none" ? null : formatTenths(p.tenths);
};

const cellCount = (n: number, addresses: readonly string[]) => COPY.reportCellCount(n, addresses.join(", "), n > addresses.length);

export function reportView(r: ReportData): ReportModel {
  const t = r.totals;
  const repairs = r.repairs;
  const qualified = (r.sheets?.length ?? 0) > 1;
  const approved = new Set((repairs?.items ?? []).filter((x) => x.state === "approved").map((x) => (qualified ? `${x.sheet}!${x.cell}` : x.cell)));
  const n = formatNumber;
  return {
    facts: [
      { label: COPY.reportFacts.file, value: r.source.fileName },
      { label: COPY.reportFacts.format, value: r.source.format.toUpperCase() },
      { label: COPY.reportFacts.size, value: COPY.reportSize(n(r.source.byteLength)) },
      { label: COPY.reportFacts.sha, value: r.source.sha256, mono: true },
      { label: COPY.reportFacts.tool, value: `${r.tool.name} ${r.tool.version}` },
      { label: COPY.reportFacts.tolerance, value: COPY.reportTolerance(r.tolerance.relative, r.tolerance.absolute) },
    ],
    headline: {
      pct: pctOf(t),
      after: repairs ? ((p) => (p === null ? null : COPY.afterRepairPct(p)))(pctOf({ ...t, matched: t.matched + repairs.after.repaired })) : null,
      counts: { formulas: n(t.formulas), matched: n(t.matched), mismatched: n(t.mismatched), unverifiable: n(t.unverifiable) },
      line: COPY.reportRecalculated(n(t.matched), n(t.formulas)),
      kept: COPY.reportKept,
    },
    sheets: (r.sheets ?? []).map((s) => ({
      name: s.name,
      line: COPY.reportSheetLine(s.name, n(s.totals.formulas), n(s.totals.matched), n(s.totals.mismatched), n(s.totals.unverifiable)),
      wording: s.wording ?? null,
      fields: s.fields?.length ? COPY.reportFields(s.fields.join(", ")) : null,
    })),
    repairs: repairs
      ? {
          notice: COPY.reportRepairNotice,
          caveat: COPY.reportRepairCaveat,
          items: repairs.items.map((x) => ({
            title: `${x.sheet}!${x.cell}`,
            state: COPY.reportRepairState[x.state],
            tone: x.state,
            when: x.decidedAt,
            restore: COPY.repairRestore(x.input, String(x.value)),
            detail: COPY.reportRepairDetail(x.solve, x.arithmetic, x.cell, String(x.recheck), String(x.remembered)),
            neighbours: x.neighbours.length === 0 ? null : COPY.repairNeighbours(x.neighbours.map((m) => `${m.address} ${m.value}`).join(", ")),
          })),
          afterLine: COPY.reportAfterRepairs(n(repairs.after.matched), n(repairs.after.repaired), n(repairs.after.mismatched), n(repairs.after.unverifiable)),
          log: repairs.events.map((e) => ({ at: e.at, text: `${e.action} ${e.id}` })),
        }
      : null,
    hardTotals:
      r.hardTotals && r.hardTotals.length > 0
        ? {
            title: COPY.hardTotalsTitle,
            notice: COPY.hardTotalsReportUnchanged,
            limits: COPY.hardTotalsLimits,
            items: r.hardTotals.map((f) => {
              const { title, state, tone, stands } = typedTotalItem(f);
              return { title, state, tone, message: f.message, stands };
            }),
          }
        : null,
    features: r.unsupportedFeatures.map((f) => ({
      label: f.name === null ? f.code : `@${f.name}`,
      detail: `${f.code}${f.rule ? ` ${f.rule}` : ""}, ${cellCount(f.count, f.addresses)}`,
    })),
    opcodes: r.unknownOpcodes.map((o) => ({ label: o.opcode ?? "unknown", detail: cellCount(o.count, o.addresses) })),
    macrosNotice: COPY.reportMacrosNotice,
    macros: r.macros
      ? r.macros.map((m) => ({
          kind: m.kind === "macro" ? COPY.macroKind : COPY.opcodeKind,
          title: m.title,
          decision: COPY.reportDecision[m.status],
          state: m.status,
          when: m.decidedAt,
          cells: COPY.reportCells(m.cells.length, m.cells.join(", ")),
          steps: m.steps.map((s) => ({ raw: s.raw, label: s.label })),
          explanation: m.explanation,
          model: m.model,
        }))
      : null,
    rows: r.rows.map((x) => ({
      address: x.address,
      lotus: x.lotusFormula ?? COPY.reportNoFormula,
      excel: x.excelFormula ?? COPY.reportNoFormula,
      stored: valueText(x.cached),
      recalculated: valueText(x.recalculated),
      status: x.status,
      reason: x.reason.message,
      repaired: approved.has(x.address),
    })),
  };
}
