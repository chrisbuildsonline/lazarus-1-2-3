// Verified headline, the three counts with their pills, the proof bar and the honest-limits line
// (requirements 27 to 30). Counts are SheetVerification.totals as they are. During the verification
// sweep the visible figures count up from `partial` and are hidden from assistive tech, which reads
// the engine's figures from the first frame (seance-visuals requirements 19 and 21).
import { useId } from "react";
import { REDUCED_MOTION, useMatchMedia } from "../hooks/useMatchMedia.ts";
import { useTicker } from "../hooks/useTicker.ts";
import type { Status, Totals } from "../../verify/index.ts";
import { COPY } from "../copy.ts";
import { formatNumber } from "../model/format-value.ts";
import { describeTotals, headline, percentVerified, STATUS_ORDER } from "../model/totals.ts";
import { ProofBar } from "./ProofBar.tsx";
import { StatusPill } from "./StatusPill.tsx";

function CountTile({ status, count }: { status: Status; count: number }) {
  return (
    <div className={`tile tile--${status}`}>
      <span className="tile__label">{COPY.status[status]}</span>
      <span className="tile__value">{formatNumber(count)}</span>
      <StatusPill status={status} />
    </div>
  );
}

/** `asRead` is set for a DBF sheet: no formulas to check, so the values read take the place of the counts. */
const tenths = (t: Totals) => {
  const p = percentVerified(t);
  return p.kind === "pct" ? p.tenths / 10 : 0;
};

/** The after-repair figure counts up from the as-found one (Magic UI NumberTicker); still under reduced motion. */
function AfterRepair({ totals, repaired }: { totals: Totals; repaired: number }) {
  const reduced = useMatchMedia(REDUCED_MOTION);
  const to = tenths({ ...totals, matched: totals.matched + repaired });
  const shown = useTicker(to, tenths(totals), reduced);
  return (
    <span className="tile__after">
      {COPY.afterRepairPct(`${shown.toFixed(1)}%`)}
    </span>
  );
}

/**
 * `after`: the person's approved repairs (approve-fix 20): the line under the bar, the after-repair
 * percentage next to the as-found one, and the repaired part of the bar. The counts stay as found.
 */
export function TotalsSurface({ totals, asRead, partial, running, after }: { totals: Totals; asRead?: number; partial?: Totals; running?: boolean; after?: { line: string; repaired: number } }) {
  const countsId = useId();
  const engineId = useId();
  const sweeping = running === true && partial !== undefined;
  const shown = sweeping ? partial : totals;
  if (asRead !== undefined) {
    return (
      <section className="surface totals" aria-label={COPY.totals}>
        <div className="totals__tiles">
          <div className="tile tile--headline">
            <span className="tile__value tile__value--display tile__value--words">{COPY.noFormulas}</span>
          </div>
          <div className="tile tile--as-read">
            <span className="tile__value">{COPY.asRead(formatNumber(asRead))}</span>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className={sweeping ? "surface totals is-sweeping" : "surface totals"} aria-label={COPY.totals}>
      <div className="totals__tiles" id={countsId} aria-hidden={sweeping || undefined}>
        <div className="tile tile--headline">
          <span className="tile__label">{COPY.verified}</span>
          {/* "No formulas" is words, not a number: one step smaller so the tiles stay on one line. */}
          <span className={totals.formulas === 0 ? "tile__value tile__value--display tile__value--words" : "tile__value tile__value--display"}>{headline(shown)}</span>
          {after && !sweeping && <AfterRepair totals={totals} repaired={after.repaired} />}
        </div>
        {STATUS_ORDER.map((s) => (
          <CountTile key={s} status={s} count={shown[s]} />
        ))}
      </div>
      {sweeping && (
        <p className="visually-hidden" id={engineId}>
          {`${COPY.verified} ${headline(totals)}: ${describeTotals(totals)}`}
        </p>
      )}
      <ProofBar totals={totals} describedBy={sweeping ? engineId : countsId} shown={sweeping ? partial : undefined} repaired={after?.repaired ?? 0} />
      {after && (
        <p className="totals__note totals__note--repaired">
          <span className="pill__glyph glyph--check" aria-hidden="true" />
          {after.line}
        </p>
      )}
      {totals.unverifiable > 0 && <p className="totals__note">{COPY.honestLimits}</p>}
    </section>
  );
}
