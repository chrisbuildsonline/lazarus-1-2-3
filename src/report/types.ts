// The provenance report model (design "Report model"). Values reuse the verify Value type.
import type { ReportRepairs } from "../verify/repair.ts";
import type { HardTotalFinding, InputRow, Reason, ReasonCode, SheetVerification, Status, Tolerance, Totals, Value } from "../verify/index.ts";

export type ReportSheetInput = {
  name: string;
  verification: SheetVerification;
  /** Cells read on the sheet, for the DBF as-read line. */
  values: number;
  /** DBF only: the field names. */
  fields?: string[];
};

/** A macro or unknown opcode and the person's decision (macro-translator requirement 51). */
export type ReportMacroItem = {
  kind: "macro" | "unknown-opcode";
  title: string;
  sheet: string;
  steps: { label: string; raw: string }[];
  /** The local model's text, unchecked; plain text. */
  explanation: string | null;
  rationale: string | null;
  confidence: "Low" | "Medium" | "High" | null;
  model: string | null;
  status: "pending" | "approved" | "rejected";
  decidedAt: string | null;
  cells: string[];
};

export type { ReportRepairItem, ReportRepairs } from "../verify/repair.ts";

/** A typed number that sits where its neighbours are @SUM totals, with the sheet it is on (hard-typed-totals spec). */
export type ReportHardTotal = HardTotalFinding & { sheet: string };

export type ReportInput = {
  /** May include a path; buildReport keeps the base name. */
  fileName: string;
  /** 64 lowercase hex. */
  sha256: string;
  byteLength: number;
  toolVersion: string;
  /** Additive: missing or empty leaves the report as it was. */
  macros?: ReportMacroItem[];
  /** Additive: only when the person decided on a repair. Totals and rows stay as found. */
  repairs?: ReportRepairs;
  /** Additive: typed numbers beside @SUM totals. Missing or empty leaves the report as it was. Totals and rows stay as found. */
  hardTotals?: ReportHardTotal[];
} & ({ verification: SheetVerification } | { format: SheetVerification["format"]; sheets: ReportSheetInput[] });

export type ReportSheet = {
  name: string;
  format: SheetVerification["format"];
  totals: Totals;
  /** DBF only: values shown as read. */
  asRead?: number;
  fields?: string[];
  /** A plain line on what was and was not checked, for WK3 and DBF. */
  wording?: string;
};

export type ReportRow = {
  address: string;
  lotusFormula: string | null;
  excelFormula: string | null;
  cached: Value | null;
  recalculated: Value | null;
  status: Status;
  reason: Reason;
  /** "0x08" form, only when non-empty. */
  candidateOpcodes?: string[];
  inputs?: InputRow[];
  inputsOmitted?: number;
};

export type UnknownOpcodeEntry = { opcode: string | null; count: number; addresses: string[] };
export type UnsupportedFeatureEntry = { code: ReasonCode; rule: string | null; name: string | null; count: number; addresses: string[] };

export type ProvenanceReport = {
  schemaVersion: 1;
  tool: { name: "lazarus-1-2-3"; version: string };
  source: { fileName: string; sha256: string; byteLength: number; format: SheetVerification["format"] };
  tolerance: Tolerance;
  totals: Totals;
  /** Only for a report built from sheets; totals is their sum. */
  sheets?: ReportSheet[];
  unsupportedFeatures: UnsupportedFeatureEntry[];
  unknownOpcodes: UnknownOpcodeEntry[];
  rows: ReportRow[];
  /** Only when the input has at least one item. */
  macros?: ReportMacroItem[];
  /** Only when the person decided on a repair. */
  repairs?: ReportRepairs;
  /** Only when a typed number sits where its neighbours are @SUM totals. The counts and rows above are not changed by it. */
  hardTotals?: ReportHardTotal[];
};
