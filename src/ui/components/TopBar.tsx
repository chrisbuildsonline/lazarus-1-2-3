// The top bar on the canvas (DESIGN.md section 4, requirement 3): the wordmark at left (not a
// heading), the view name on phone, the step tabs at centre-left once a file is raised (requirement
// 59, not on a phone, where they sit under the title), and the view's one primary pill at right.
// With a file raised the wordmark is a link home, and off a phone a ghost button says so in words.
import type { ReactNode } from "react";
import { COPY } from "../copy.ts";

/** `onReplay`: plays the floppy boot again, whatever the setting says (fix round 5). */
export type TopBarProps = { view: string; primary?: ReactNode; steps?: ReactNode; onHome?: () => void; onReplay?: () => void; compact?: boolean };

export function TopBar({ view, primary, steps, onHome, onReplay, compact }: TopBarProps) {
  const go = (e: { preventDefault(): void }) => {
    e.preventDefault();
    onHome?.();
  };
  return (
    <header className="topbar">
      <div className="topbar__brand">
        {onHome ? (
          <a className="wordmark wordmark--home" href="./" onClick={go}>
            {COPY.wordmark}
          </a>
        ) : (
          <span className="wordmark">{COPY.wordmark}</span>
        )}
        {view && <span className="topbar__view">{view}</span>}
        {steps}
      </div>
      {onReplay && !compact && (
        // An icon with a name and a tooltip (juror 6): as words it pushed over the step tabs at 1440.
        <button type="button" className="btn-icon topbar__replay" aria-label={COPY.replayBoot} title={COPY.replayBoot} onClick={onReplay}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 4v5h5" />
          </svg>
        </button>
      )}
      {onHome && !compact && (
        <button type="button" className="btn-ghost topbar__home" onClick={onHome}>
          {COPY.openAnother}
        </button>
      )}
      {primary}
    </header>
  );
}
