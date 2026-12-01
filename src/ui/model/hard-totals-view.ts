// The Typed totals view model (hard-typed-totals spec): strings from the findings the worker found, with no
// React and no DOM. It prints every stored digit, as the downloaded report does, and rounds nothing.
import type { HardTotalFinding } from "../../verify/index.ts";
import { COPY } from "../copy.ts";
import { formatNumber } from "./format-value.ts";

/** The most findings the Sheet view's note lists; the Report tab lists all of them. */
export const NOTE_MAX = 5;

export type TypedTotalsItem = {
  key: string;
  /** "B4", or "Budget!B4" when the finding carries its sheet. */
  title: string;
  /** What the cell holds and what its cells add up to today. */
  text: string;
  /** "Agrees today" or "Differs from the sum". */
  state: string;
  tone: "agrees" | "differs";
  /** Stands in for SUM(...). Touches A4, one of 2 @SUM totals on its line. */
  stands: string;
};

export type TypedTotalsView = {
  title: string;
  intro: string;
  unchanged: string;
  limits: string;
  items: TypedTotalsItem[];
  /** "and 2 more in the Report tab", or null when all are listed. */
  more: string | null;
};

export type TypedTotalFinding = HardTotalFinding & { sheet?: string };

export const typedTotalItem = (f: TypedTotalFinding): TypedTotalsItem => {
  const title = f.sheet === undefined ? f.address : `${f.sheet}!${f.address}`;
  return {
    key: title,
    title,
    text: COPY.hardTotalsItem(f.address, formatNumber(f.value), f.range, formatNumber(f.sum)),
    state: f.agrees ? COPY.hardTotalsAgrees : COPY.hardTotalsDiffers,
    tone: f.agrees ? "agrees" : "differs",
    stands: COPY.hardTotalsStands(f.expected, f.neighbour, f.peers),
  };
};

/** Null without findings, so the Sheet view shows nothing. */
export function typedTotalsView(findings: readonly TypedTotalFinding[], max = NOTE_MAX): TypedTotalsView | null {
  if (findings.length === 0) return null;
  const hidden = findings.length - max;
  return {
    title: COPY.hardTotalsTitle,
    intro: COPY.hardTotalsIntro(findings.length),
    unchanged: COPY.hardTotalsUnchanged,
    limits: COPY.hardTotalsLimits,
    items: findings.slice(0, max).map(typedTotalItem),
    more: hidden > 0 ? COPY.hardTotalsMore(hidden) : null,
  };
}
