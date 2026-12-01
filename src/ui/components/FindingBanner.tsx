// The finding, carried from the floppy boot into the sheet (fix round 3): a banner over the grid that
// names the cell the file cannot prove and why, with a short shine when it arrives (Magic UI
// ShineBorder, finite). After the person approves the repair it says so, in green. Static under
// reduced motion (the CSS drops the shine and the fade).
import { useEffect, useState } from "react";
import { COPY } from "../copy.ts";

// The arrival plays once per finding: back from the phone cell sheet the banner is simply there.
const played = new Set<string>();

/** `waiting`: the sweep is still counting, so the banner keeps its place but shows once the count lands. */
/** `lost`: the empty input the finding names (C44), shown as a cell on phones, where the grid is a list. */
export type FindingBannerProps = { finding: string; lost?: string; repaired: { input: string; value: string; cell: string } | null; waiting?: boolean };

export function FindingBanner({ finding, lost, repaired, waiting }: FindingBannerProps) {
  const [fresh] = useState(() => !played.has(finding));
  useEffect(() => {
    if (!waiting) played.add(finding);
  }, [finding, waiting]);
  const cls = ["finding", repaired && "finding--repaired", waiting && "is-waiting", !fresh && "is-settled"].filter(Boolean).join(" ");
  return (
    <aside className={cls} role="note" aria-label={COPY.findingLabel} aria-hidden={waiting || undefined}>
      <span className="finding__shine" aria-hidden="true" />
      <p className="finding__eyebrow">{repaired ? COPY.findingRepairedEyebrow : COPY.findingEyebrow}</p>
      <p className="finding__text">{repaired ? COPY.findingRepaired(repaired.input, repaired.value, repaired.cell) : finding}</p>
      {lost && (
        <span className={repaired ? "finding__cell is-restored" : "finding__cell is-ghost"} aria-hidden="true">
          <span className="finding__ref">{lost}</span>
          <span className="finding__val">{repaired && repaired.input === lost ? repaired.value : COPY.findingEmpty}</span>
        </span>
      )}
    </aside>
  );
}
