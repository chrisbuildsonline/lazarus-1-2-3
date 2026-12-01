// The engine's proposed repair in the cell drawer (approve-fix 17 to 22): the value, the arithmetic
// behind it, the neighbours in its column, the recheck and the caveat, then Approve repair and Reject.
// After a decision: the decision with its time and Undo, and this repair's audit log. Focus stays in
// the drawer: it moves to Undo after a decision and back to Approve after an undo.
import { useEffect, useRef } from "react";
import type { RepairLog } from "../../verify/repair.ts";
import { COPY } from "../copy.ts";
import { formatNumber } from "../model/format-value.ts";
import type { ShownRepair } from "../model/repairs.ts";
import { StatusPill } from "./StatusPill.tsx";

export type RepairCardProps = {
  repair: ShownRepair;
  log: RepairLog;
  onDecide: (action: "approve" | "reject" | "undo") => void;
};

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function RepairCard({ repair, log, onDecide }: RepairCardProps) {
  const { proposal: p, state, at } = repair;
  const approve = useRef<HTMLButtonElement>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    (state === "proposed" ? approve : undo).current?.focus();
  }, [state]);
  const events = log.events.filter((e) => e.id === repair.id);
  const near = p.neighbours.map((n) => `${n.address} ${formatNumber(n.value)}`).join(", ");
  const details = (
    <div className="repair__details">
      <p className="repair__line">{COPY.repairSolved}</p>
      {near && <p className="repair__line">{COPY.repairNeighbours(near)}</p>}
      <p className="repair__line">{COPY.repairRecheck(p.cell, formatNumber(p.recheck))}</p>
      <p className="repair__caveat">{COPY.repairCaveat}</p>
    </div>
  );
  return (
    <section className={`repair repair--${state}`} aria-labelledby="repair-title">
      {state === "proposed" && <span className="repair__beam" aria-hidden="true" />}
      <h3 id="repair-title" className="drawer__label repair__label">
        {state === "proposed" ? COPY.repairTitle : state === "approved" ? COPY.repairApprovedTitle : COPY.repairRejectedTitle}
      </h3>
      <p className="repair__restore">{COPY.repairRestore(p.input.address, formatNumber(p.value))}</p>
      <pre className="mono-block repair__math">{`${p.solve} = ${p.arithmetic}`}</pre>
      {state === "proposed" ? (
        <div className="repair__actions">
          <button ref={approve} type="button" className="btn-repair" onClick={() => onDecide("approve")}>
            {COPY.repairApprove}
          </button>
          <button type="button" className="btn-ghost" onClick={() => onDecide("reject")}>
            {COPY.repairReject}
          </button>
        </div>
      ) : (
        <div className="repair__decided">
          <StatusPill status="mismatched" repaired={state === "approved"} />
          <span className="repair__when">{state === "approved" ? COPY.repairApproved(time(at!)) : COPY.repairRejected(time(at!))}</span>
          <button ref={undo} type="button" className="btn-text" onClick={() => onDecide("undo")}>
            {COPY.repairUndo}
          </button>
        </div>
      )}
      {state === "proposed" ? (
        details
      ) : (
        <details className="repair__more">
          <summary>{COPY.repairHow}</summary>
          {details}
        </details>
      )}
      {events.length > 1 && (
        <ol className="repair__log" aria-label={COPY.repairLog}>
          {events.map((e, i) => (
            <li key={i}>
              <time dateTime={e.at}>{time(e.at)}</time> {COPY.repairEvent[e.action]}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
