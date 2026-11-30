// A short tinted pill with a shape glyph, so status is never colour alone (DESIGN.md section 3).
// Repaired (approve-fix): the Matched tint with its own check glyph and word, never read as Matched.
import type { Status } from "../../verify/index.ts";
import { COPY } from "../copy.ts";

const GLYPH: Record<Status, string> = { matched: "glyph--dot", mismatched: "glyph--bar", unverifiable: "glyph--ring" };

export function StatusPill({ status, repaired }: { status: Status; repaired?: boolean }) {
  if (repaired) {
    return (
      <span className="pill pill--repaired">
        <span className="pill__glyph glyph--check" aria-hidden="true" />
        {COPY.repaired}
      </span>
    );
  }
  return (
    <span className={`pill pill--${status}`}>
      <span className={`pill__glyph ${GLYPH[status]}`} aria-hidden="true" />
      {COPY.status[status]}
    </span>
  );
}
