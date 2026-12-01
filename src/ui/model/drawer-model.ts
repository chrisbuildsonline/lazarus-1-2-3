// What the cell drawer shows for one formula cell (requirements 43 to 46). The status is always
// CellResult.status; the difference is computed only to be shown (no number in the UI decides matched).
import type { CellResult, InputRow, Status, Value } from "../../verify/index.ts";
import { COPY } from "../copy.ts";
import { formatNumber, formatValue } from "./format-value.ts";

export type DrawerModel = {
  address: string;
  status: Status;
  sentence: string;
  remembered: string;
  raised: string;
  difference: string | null;
  lotus: string;
  excel: string;
  inputs: { address: string; kind: string; value: string; cached: string }[];
  inputsOmitted: number;
  diagnostics: string[];
  /** Mismatched only: why the stored value cannot be raised again from this file, when the inputs show it. */
  cause: string | null;
  /** The person approved a repair of this cell (approve-fix): shown as Repaired, the status stays as found. */
  repaired: boolean;
  /** The label of the raised value: "Raised, with C44 restored" once a repair is approved. */
  raisedLabel: string;
  /** Repaired only: the as-found story and what the restored input gives back, in place of the red "Why". */
  repairedNote: string | null;
};

/** An approved repair of the cell: the restored input, its value and the formula's result with it. */
export type ApprovedRepair = { input: string; value: number; recheck: number };

const hex = (n: number) => `0x${n.toString(16).toUpperCase().padStart(2, "0")}`;

/** An empty input says so; a label input has no value to show; any other missing value gets the missing-value copy. */
const inputText = (i: InputRow, v: Value | null, missing: "cached" | "recalculated") =>
  i.kind === "empty" ? COPY.emptyCell : v === null && i.kind === "label" ? "" : formatValue(v, missing);

/**
 * A stored number that now recalculates to ERR, with inputs the file no longer holds: the file kept a
 * result of cells that were cleared after it was last recalculated (m21tab.wk3 V44 = L44/C44, no C44).
 * Only the engine's own fields are read: the status, the two values and the input kinds.
 */
function causeOf(r: CellResult): string | null {
  if (r.status !== "mismatched" || r.cached?.t !== "num" || r.recalculated?.t !== "err") return null;
  const empty = (r.inputs ?? []).filter((i) => i.kind === "empty").map((i) => i.address);
  return empty.length === 0 ? null : COPY.causeEmptyInput(empty);
}

export function drawerModel(r: CellResult, tol: { relative: number; absolute: number }, repair?: ApprovedRepair): DrawerModel {
  const { cached, reason } = r;
  const recalculated: Value | null = repair ? { t: "num", v: repair.recheck } : r.recalculated;
  const difference = cached?.t === "num" && recalculated?.t === "num" ? COPY.differsBy(formatNumber(recalculated.v - cached.v), tol.relative, tol.absolute) : null;
  const code = reason.rule ? `${reason.code} (rule ${reason.rule})` : reason.code;
  // After an approved repair the diagnostics lead with it; the as-found code stays, named as such.
  const diagnostics = repair ? [`${COPY.repairedBy} ${COPY.asFound(code)}`] : [code];
  if (r.status !== "unverifiable") diagnostics.push(reason.message);
  if (r.candidateOpcodes.length > 0) diagnostics.push(`${r.candidateOpcodes.map(hex).join(", ")}: ${COPY.unconfirmedOpcode}`);
  return {
    address: r.address,
    status: r.status,
    sentence: repair ? COPY.repairApprovedSentence(repair.input) : r.repaired ? COPY.repairApprovedSentence(r.repaired.input) : r.status === "unverifiable" ? reason.message : COPY.sentence[r.status],
    remembered: formatValue(cached, "cached"),
    raised: formatValue(recalculated, "recalculated"),
    difference,
    lotus: r.lotusFormula ?? COPY.formulaUnreadable,
    excel: r.formula ?? COPY.formulaUnreadable,
    inputs: (r.inputs ?? []).map((i) =>
      repair && i.address === repair.input
        ? { address: i.address, kind: "restored", value: formatNumber(repair.value), cached: COPY.emptyCell }
        : { address: i.address, kind: i.kind, value: inputText(i, i.value, "recalculated"), cached: inputText(i, i.cached, "cached") },
    ),
    inputsOmitted: r.inputsOmitted ?? 0,
    diagnostics,
    cause: repair ? null : causeOf(r),
    repaired: r.repaired !== undefined || repair !== undefined,
    raisedLabel: repair ? COPY.raisedRestored(repair.input) : COPY.raised,
    repairedNote: repair ? COPY.repairedNote(r.address, repair.input, formatNumber(repair.value)) : null,
  };
}
