// The finding, carried from the floppy boot into the sheet (fix round 3): a banner over the grid that
// names the cell the file cannot prove and why, with a short shine when it arrives (Magic UI
// ShineBorder, finite). After the person approves the repair it says so, in green. Static under
// reduced motion (the CSS drops the shine and the fade).
import { COPY } from "../copy.ts";

export type FindingBannerProps = { finding: string; repaired: { input: string; value: string; cell: string } | null };

export function FindingBanner({ finding, repaired }: FindingBannerProps) {
  return (
    <aside className={repaired ? "finding finding--repaired" : "finding"} role="note" aria-label={COPY.findingLabel}>
      <span className="finding__shine" aria-hidden="true" />
      <p className="finding__eyebrow">{repaired ? COPY.findingRepairedEyebrow : COPY.findingEyebrow}</p>
      <p className="finding__text">{repaired ? COPY.findingRepaired(repaired.input, repaired.value, repaired.cell) : finding}</p>
    </aside>
  );
}
