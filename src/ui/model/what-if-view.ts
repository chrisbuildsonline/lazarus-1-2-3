// The What-if view model (what-if-typed-totals spec): strings and tone from a picked figure and the typed text.
// No React and no DOM. The numbers come from `whatIf` in src/verify; every digit is printed.
import { whatIf, type HardTotalFinding, type WhatIfFigure } from "../../verify/index.ts";
import { COPY } from "../copy.ts";
import { formatNumber } from "./format-value.ts";

/** A finite number from the typed text, otherwise null (empty and invalid input are no change). */
export function parseEdit(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export const figureOption = (f: WhatIfFigure): string => COPY.whatIfOption(f.address, f.label, formatNumber(f.value));

export type WhatIfView = {
  /** "C64 stays 1,272,032,000, as typed." */
  typed: string;
  /** "SUM(C5:C63) would give 1,272,032,001." */
  would: string;
  /** "The typed number is 1,000 away from it.", or null when the two agree. */
  difference: string | null;
  state: string;
  tone: "agrees" | "differs";
  changed: boolean;
};

export function whatIfView(finding: Pick<HardTotalFinding, "address" | "value" | "expected">, figures: readonly WhatIfFigure[], figureAddress: string | null, editText: string): WhatIfView {
  const value = parseEdit(editText);
  const run = whatIf(figures, finding.value, figureAddress !== null && value !== null ? { address: figureAddress, value } : null);
  return {
    typed: COPY.whatIfTyped(finding.address, formatNumber(run.typed)),
    would: COPY.whatIfWould(finding.expected, formatNumber(run.sum)),
    difference: run.agrees ? null : COPY.whatIfAway(formatNumber(Math.abs(run.difference))),
    state: run.agrees ? COPY.hardTotalsAgrees : COPY.hardTotalsDiffers,
    tone: run.agrees ? "agrees" : "differs",
    changed: run.changed,
  };
}
