// The floppy boot (floppy-boot spec): a labelled modal dialog over the Sheet view for under 4 s. The
// disk goes into the drive, a text-mode screen shows a window of the file's cells exactly as stored,
// then each formula cell in it rises and takes its real colour as the screen turns into the modern
// grid, and it ends on the engine's counts. Skip (focused first) or Escape end it at once; reduced
// motion shows the final frame, still, with Continue. The art is aria-hidden; the one status line
// holds the final counts. Nothing here changes a value: every number is stored or an engine total.
import { useEffect, useMemo, useRef } from "react";
import type { RaisedFile } from "../../workers/verify-protocol.ts";
import { COPY } from "../copy.ts";
import { useBoot } from "../hooks/useBoot.ts";
import { BOOT_TOTAL_MS, bootWindow, countLine, findingLine, phaseAt, risenAt } from "../model/boot.ts";
import { formatNumber } from "../model/format-value.ts";
import { columnLetters } from "../model/grid-model.ts";
import { partialTotals } from "../model/sweep.ts";
import { FloppyDrive } from "./FloppyDrive.tsx";

export type BootOverlayProps = { file: RaisedFile; phone: boolean; reduced: boolean; onEnd: () => void };

export function BootOverlay({ file, phone, reduced, onEnd }: BootOverlayProps) {
  const sheet = file.sheets[0]!;
  const { cells, totals } = sheet.verification;
  const win = useMemo(() => bootWindow(sheet.sheet, cells, phone ? 4 : 8, phone ? 9 : 12), [sheet, cells, phone]);
  const t = useBoot(reduced, onEnd);
  const phase = reduced ? "count" : phaseAt(t);
  const risen = reduced ? win.formulas : risenAt(t, win.formulas);
  const partial = partialTotals(cells, totals, reduced ? cells.length : risenAt(t, cells.length));
  const final = phase === "count" || phase === "done" || t >= BOOT_TOTAL_MS;
  const finding = useMemo(() => findingLine(cells), [cells]);
  const skip = useRef<HTMLButtonElement>(null);
  useEffect(() => skip.current?.focus(), []);

  const col = new Map(win.cols.map((c, i) => [c, i + 2]));
  const row = new Map(win.rows.map((r, i) => [r, i + 2]));
  const raised = phase === "rise" || final;

  return (
    <div className="boot" role="dialog" aria-modal="true" aria-label={COPY.bootLabel(file.name)} data-phase={phase} data-reduced={reduced || undefined}>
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
          <div className="boot__sheet" style={{ "--boot-cols": win.cols.length, "--boot-rows": win.rows.length } as Record<string, number>}>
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
            {win.cells.map((c) => {
              const up = c.rank !== undefined && c.rank < risen;
              const classes = ["boot__cell", `boot__cell--${c.align}`];
              if (c.rank !== undefined) classes.push("is-formula");
              if (up) classes.push("is-risen", `is-${c.status}`);
              return (
                <span key={`${c.col}:${c.row}`} className={classes.join(" ")} style={{ gridColumn: `${col.get(c.col)} / span ${c.span}`, gridRow: row.get(c.row) }}>
                  {c.text}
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
