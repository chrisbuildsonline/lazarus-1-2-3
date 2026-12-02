// The floppy boot (floppy-boot spec): a labelled modal dialog over the Sheet view for under 4 s. The
// disk goes into the drive, a text-mode screen shows a window of the file's cells exactly as stored,
// then each formula cell in it rises and takes its real colour as the screen turns into the modern
// grid, and it ends on the engine's counts. Skip (focused first) or Escape end it at once; reduced
// motion shows the final frame, still, with Continue. The art is aria-hidden; the one status line
// holds the final counts. Nothing here changes a value: every number is stored or an engine total.
import { type CSSProperties, useEffect, useMemo, useRef } from "react";
import type { RaisedFile } from "../../workers/verify-protocol.ts";
import { COPY } from "../copy.ts";
import { useBoot } from "../hooks/useBoot.ts";
import { BOOT, BOOT_HOLD_MS, BOOT_TEXT_DELAY_MS, BOOT_TOTAL_MS, bootPartial, bootWindow, countLine, findingLine, phaseAt, risenAt } from "../model/boot.ts";
import { formatNumber } from "../model/format-value.ts";
import { columnLetters } from "../model/grid-model.ts";
import { FloppyDrive } from "./FloppyDrive.tsx";

export type BootOverlayProps = { file: RaisedFile; phone: boolean; reduced: boolean; onEnd: () => void };

export function BootOverlay({ file, phone, reduced, onEnd }: BootOverlayProps) {
  const sheet = file.sheets[0]!;
  const { cells, totals } = sheet.verification;
  const win = useMemo(() => bootWindow(sheet.sheet, cells, phone ? 4 : 8, phone ? 9 : 12), [sheet, cells, phone]);
  const t = useBoot(reduced, onEnd);
  const phase = reduced ? "count" : phaseAt(t);
  const risen = reduced ? win.formulas : risenAt(t, win.formulas);
  // The status line counts in the window's rise order (the mismatched cell last), so it never gets ahead of the screen.
  const partial = bootPartial(cells, totals, reduced ? cells.length : risenAt(t, cells.length));
  const final = phase === "count" || phase === "done" || t >= BOOT_TOTAL_MS;
  const finding = useMemo(() => findingLine(cells), [cells]);
  const skip = useRef<HTMLButtonElement>(null);
  useEffect(() => skip.current?.focus(), []);

  // One track for the row numbers, one per window column, and a narrow one after a column that is
  // followed by a gap (the next window column is not its neighbour in the sheet).
  const tracks = ["4ch"];
  const col = new Map<number, number>();
  const gapTracks: number[] = [];
  for (const c of win.cols) {
    tracks.push("minmax(0, 1fr)");
    col.set(c, tracks.length);
    if (win.gaps.includes(c)) {
      tracks.push("var(--space-3)");
      gapTracks.push(tracks.length);
    }
  }
  const row = new Map(win.rows.map((r, i) => [r, i + 2]));
  const raised = phase === "rise" || final;

  return (
    <div
      className="boot"
      role="dialog"
      aria-modal="true"
      aria-label={COPY.bootLabel(file.name)}
      data-phase={phase}
      data-reduced={reduced || undefined}
      style={{ "--boot-hold": `${BOOT_HOLD_MS}ms`, "--boot-out": `${BOOT.countMs - BOOT_HOLD_MS}ms`, "--boot-text": `${BOOT_TEXT_DELAY_MS}ms` } as CSSProperties}
    >
      <div className="boot__floor" aria-hidden="true">
        <div className="boot__plane" />
      </div>
      <div className="boot__stage" aria-hidden="true">
        <FloppyDrive label={file.name} />
        <div className="boot__screen">
          <div className="boot__bar">
            <span>{COPY.bootDrive(file.name)}</span>
            <span>{raised ? COPY.bootRaised : COPY.bootStored}</span>
          </div>
          <div className="boot__sheet" style={{ gridTemplateColumns: tracks.join(" ") }}>
            {win.cols.map((c) => (
              <span key={`c${c}`} className="boot__head" style={{ gridColumn: col.get(c), gridRow: 1 }}>
                {columnLetters(c)}
              </span>
            ))}
            {win.rows.map((r) => (
              <span key={`r${r}`} className="boot__head boot__head--row" style={{ gridColumn: 1, gridRow: row.get(r) }}>
                {r + 1}
              </span>
            ))}
            {gapTracks.map((g) => (
              <span key={`g${g}`} className="boot__gap" aria-hidden="true" style={{ gridColumn: g, gridRow: `1 / span ${win.rows.length + 1}` }} />
            ))}
            {win.ghosts.map((g) => (
              <span key={`ghost${g.address}`} className="boot__cell boot__ghost" style={{ gridColumn: col.get(g.col), gridRow: row.get(g.row) }}>
                <span className="boot__text">{COPY.deadGhost}</span>
              </span>
            ))}
            {win.cells.map((c) => {
              const up = c.rank !== undefined && c.rank < risen;
              const classes = ["boot__cell", `boot__cell--${c.align}`];
              if (c.rank !== undefined) classes.push("is-formula");
              if (up) classes.push("is-risen", `is-${c.status}`);
              return (
                <span key={`${c.col}:${c.row}`} className={classes.join(" ")} style={{ gridColumn: `${col.get(c.col)} / span ${c.span}`, gridRow: row.get(c.row) }}>
                  <span className="boot__text">{c.text}</span>
                </span>
              );
            })}
          </div>
          <div className="boot__bar boot__bar--status">
            <span>{`${formatNumber(file.byteLength)} bytes`}</span>
            <span>{totals.formulas === 0 ? COPY.noFormulas : COPY.bootRising(formatNumber(partial.matched), formatNumber(partial.mismatched))}</span>
          </div>
        </div>
      </div>
      <div className="boot__end" role="status">
        {final && <p className="boot__count">{countLine(totals, sheet.sheet.cells.length)}</p>}
        {final && finding && <p className="boot__finding">{finding}</p>}
      </div>
      <button ref={skip} type="button" className="btn-ghost boot__skip" onClick={onEnd}>
        {reduced ? COPY.bootContinue : COPY.bootSkip}
      </button>
    </div>
  );
}
