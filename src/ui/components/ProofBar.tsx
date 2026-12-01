// The 8px proof bar: one segment per non-zero status, matched, mismatched, unverifiable (requirement 29).
// The figures are also visible as text; the bar is never their only carrier.
import type { Totals } from "../../verify/index.ts";
import { sweepSegments } from "../model/sweep.ts";
import { describeTotals, proofSegments } from "../model/totals.ts";

/**
 * `shown` is set during the sweep: the bar fills with it while its label keeps the engine's totals.
 * `repaired`: mismatched cells the person repaired (approve-fix); they take a hatched green segment of
 * their own, cut from the mismatched one, and the label says so.
 */
export function ProofBar({ totals, describedBy, shown, repaired = 0 }: { totals: Totals; describedBy?: string; shown?: Totals; repaired?: number }) {
  const base = shown ? sweepSegments(shown, totals) : proofSegments(totals);
  const segments: { status: string; fraction: number }[] =
    repaired > 0 && !shown
      ? base.flatMap((s) =>
          s.status !== "mismatched"
            ? [s]
            : [
                { status: "repaired", fraction: repaired / totals.formulas },
                ...(totals.mismatched > repaired ? [{ status: "mismatched", fraction: (totals.mismatched - repaired) / totals.formulas }] : []),
              ],
        )
      : base;
  return (
    <div className="proof" role="img" aria-label={describeTotals(totals) + (repaired > 0 ? `, ${repaired} of them repaired by you` : "")} aria-describedby={describedBy}>
      {segments.map((s) => (
        <span key={s.status} className={`proof__seg proof__seg--${s.status}`} style={{ flexGrow: s.fraction }} />
      ))}
    </div>
  );
}
