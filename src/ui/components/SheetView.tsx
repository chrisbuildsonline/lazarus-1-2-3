// The Sheet view (DESIGN.md 4.2, requirements 26 to 41): the title block with the report links, the
// batch list when there is one, the totals, the filters, and the grid (desktop and tablet) or the
// status list (phone).
import { parseA1 } from "../../parser/address.ts";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { cellKey, type Sheet } from "../../parser/index.ts";
import type { Status } from "../../verify/index.ts";
import type { RaisedFile } from "../../workers/verify-protocol.ts";
import { COPY } from "../copy.ts";
import { STEP_PANEL } from "./StepTabs.tsx";
import type { FileItem } from "../model/batch-rows.ts";
import type { Skipped } from "../model/entries.ts";
import { formatNumber } from "../model/format-value.ts";
import { buildGridModel, columnLetters } from "../model/grid-model.ts";
import type { GridPos } from "../model/grid-nav.ts";
import { filterRows, statusCounts, type Filter } from "../model/status-groups.ts";
import { useFocusReturn } from "../hooks/useFocusReturn.ts";
import { REDUCED_MOTION, useMatchMedia } from "../hooks/useMatchMedia.ts";
import { useSweep } from "../hooks/useSweep.ts";
import { deadCell } from "../model/dead-cell.ts";
import { drawerModel } from "../model/drawer-model.ts";
import { pinnedCols } from "../model/pinned.ts";
import { afterRepairs, repairFor } from "../model/repairs.ts";
import { findingLine } from "../model/boot.ts";
import { FindingBanner } from "./FindingBanner.tsx";
import { HardTotalsNote } from "./HardTotalsNote.tsx";
import { WhatIfPanel } from "./WhatIfPanel.tsx";
import { typedTotalsView } from "../model/hard-totals-view.ts";
import { emptyLog, type RepairAction, type RepairLog } from "../../verify/repair.ts";
import { BatchList } from "./BatchList.tsx";
import { Drawer } from "./Drawer.tsx";
import { Filters } from "./Filters.tsx";
import { Grid } from "./Grid.tsx";
import { SheetTabs } from "./SheetTabs.tsx";
import { StatusList } from "./StatusList.tsx";
import { TotalsSurface } from "./TotalsSurface.tsx";

export type SheetViewProps = {
  /** A cell to bring into view and ring without opening the drawer (juror 6). */
  aim?: string | null;
  file: RaisedFile;
  items: readonly FileItem[];
  skipped: readonly Skipped[];
  selectedId: number | null;
  phone: boolean;
  filter: Filter;
  /** The shown sheet of a multi-sheet workbook. */
  sheetIndex?: number;
  onSelectSheet?: (index: number) => void;
  /** The drawer's cell address. */
  cell: string | null;
  /** The source line of a bundled sample, after the meta line; null for the person's own file. */
  sampleLine: string | null;
  /** Ref callback for the h1, which takes focus when the view appears. */
  titleRef: (el: HTMLHeadingElement | null) => void;
  /** The report links beside the title. */
  links: ReactNode;
  /** The step tabs on a phone, under the title (requirement 59 of the macro spec). */
  steps?: ReactNode;
  onSelectFile: (id: number) => void;
  onFilter: (f: Filter) => void;
  onOpenCell: (address: string) => void;
  onCloseCell: () => void;
  onCopy: (text: string) => void;
  /** The person's repair decisions on this file (approve-fix); the file passed in already shows the approved ones. */
  repairs?: RepairLog;
  onRepair?: (cell: string, action: RepairAction) => void;
  /** The floppy boot played for this file: its rise took the sweep's place, so the sweep does not run. */
  quiet?: boolean;
};

const address = (p: GridPos) => `${columnLetters(p.col)}${p.row + 1}`;

/** Sheets already shown, so the sweep runs once per sheet, also across batch file switches (requirement 17). */
const swept = new WeakSet<object>();

export function SheetView(p: SheetViewProps) {
  const { file, phone, filter } = p;
  const sheetIndex = Math.min(p.sheetIndex ?? 0, file.sheets.length - 1);
  const current = file.sheets[sheetIndex]!;
  const model = useMemo(() => buildGridModel(file, sheetIndex), [file, sheetIndex]);
  const counts = useMemo(() => statusCounts(current.verification.cells), [current]);
  const [focus, setFocus] = useState<GridPos>({ col: 0, row: 0 });
  const [expanded, setExpanded] = useState<ReadonlySet<Status>>(new Set());

  // The verification sweep: once, for the sheet this view opens on. A filter or sheet change ends it
  // in its final state; reduced motion, a DBF or a sheet without formulas never start it.
  const reduced = useMatchMedia(REDUCED_MOTION);
  const [opening] = useState(() => ({ filter, sheetIndex, fresh: !swept.has(current.verification) }));
  const [ended, setEnded] = useState(false);
  const moved = filter !== opening.filter || sheetIndex !== opening.sheetIndex;
  useEffect(() => {
    swept.add(current.verification);
    if (moved) setEnded(true);
  }, [current.verification, moved]);
  const engine = current.verification.totals;
  const sweepable = file.format !== "dbf" && engine.formulas > 0;
  const sweep = useSweep(current.verification.cells, engine, sweepable && opening.fresh && !reduced && !ended && !moved && !p.quiet);
  // Once it has run, it stays ended: a repair decision gives new cells, which must not sweep again.
  useEffect(() => {
    if (!sweep.running) setEnded(true);
  }, [sweep.running]);
  const formulaCols = useMemo(() => {
    const cols = model.formulaCells.map((c) => c.col);
    return cols.length === 0 ? null : { first: Math.min(...cols), last: Math.max(...cols) };
  }, [model]);
  // The empty inputs of the dead cell stay beside the row numbers while the grid scrolls (dead-cell spec).
  const pinned = useMemo(() => {
    const dead = deadCell(current.verification.cells);
    return dead ? pinnedCols(dead.inputs.map((i) => i.col)) : undefined;
  }, [current]);
  const selected = useMemo(() => {
    const r = p.cell === null ? undefined : model.formulaCells.find((c) => c.address === p.cell);
    if (r) return { col: r.col, row: r.row };
    return p.cell === null && p.aim ? parseA1(p.aim) : null;
  }, [model, p.cell, p.aim]);
  const rowsShown = useMemo(() => (filter === "all" ? undefined : model.rowsWithStatus(filter)), [model, filter]);
  const empty = filterRows(current.verification.cells, filter).empty;
  const batch = p.items.length > 1;
  const formulas = file.sheets.reduce((n, s) => n + s.verification.totals.formulas, 0);
  const sheetCount = file.sheets.length > 1 ? [COPY.sheetCount(formatNumber(file.sheets.length))] : [];
  const meta = [file.format.toUpperCase(), ...sheetCount, `${formatNumber(formulas)} formulas`, `${formatNumber(file.byteLength)} bytes`].join(" · ");
  // A DBF sheet has no formulas: its values are shown as read (header row included).
  // A worksheet saved as values only (the 1993 budget table) reads the same way.
  const asRead = file.format === "dbf" || engine.formulas === 0 ? current.sheet.cells.length : undefined;
  // A DBF has no formulas: no status filters, and the grid on every screen size (it scrolls in its box).
  const filters = asRead === undefined ? <Filters counts={counts} value={filter} onChange={p.onFilter} /> : null;
  const statusList = phone && asRead === undefined;
  const toggle = (s: Status) =>
    setExpanded((old) => {
      const next = new Set(old);
      if (!next.delete(s)) next.add(s);
      return next;
    });

  const result = p.cell === null ? undefined : current.verification.cells.find((c) => c.address === p.cell);
  const log = p.repairs ?? emptyLog;
  const shownRepair = result ? repairFor(file, sheetIndex, result.address, log) : null;
  const approved = shownRepair?.state === "approved" ? { input: shownRepair.proposal.input.address, value: shownRepair.proposal.value, recheck: shownRepair.proposal.recheck } : undefined;
  const details = useMemo(() => (result ? drawerModel(result, current.verification.tolerance, approved) : null), [result, current, approved?.recheck, approved?.input]);
  useFocusReturn(details?.address ?? null, (a) => {
    if (phone) return document.querySelector<HTMLElement>(`.status-row[data-address="${a}"]`);
    const r = model.formulaCells.find((c) => c.address === a);
    return r ? document.querySelector<HTMLElement>(`[role="grid"] [data-col="${r.col}"][data-row="${r.row}"]`) : null;
  });
  // While the drawer is open it follows the focused formula cell (requirement 47).
  const focusCell = (pos: GridPos) => {
    setFocus(pos);
    if (p.cell !== null && model.at(pos.col, pos.row).kind === "formula") p.onOpenCell(address(pos));
  };
  // Phone: the sheet covers the lower part of the screen, so the row it explains scrolls to sit just
  // above it (its scroll margins in app.css), the red cell and its cause on screen together (F19).
  const opened = phone ? (details?.address ?? null) : null;
  useEffect(() => {
    if (opened !== null) document.querySelector<HTMLElement>(`.status-row[data-address="${opened}"]`)?.scrollIntoView({ block: "nearest" });
  }, [opened]);
  const repair = shownRepair && details ? { repair: shownRepair, log, onDecide: (a: RepairAction) => p.onRepair?.(details.address, a) } : undefined;
  const drawer = details && <Drawer model={details} mode={phone ? "phone" : "desktop"} onClose={p.onCloseCell} onCopyExcel={p.onCopy} repair={repair} />;
  const after = afterRepairs(current, log);
  // The finding of the boot, carried into the sheet: the first cell the file cannot prove, and why.
  const finding = useMemo(() => findingLine(current.verification.cells), [current]);
  const findingCell = finding ? current.verification.cells.find((c) => c.status === "mismatched") : undefined;
  const findingFix = findingCell ? repairFor(file, sheetIndex, findingCell.address, log) : null;
  const findingRepaired = findingFix?.state === "approved" ? { input: findingFix.proposal.input.address, value: formatNumber(findingFix.proposal.value), cell: findingFix.proposal.cell } : null;
  const afterLine = after && COPY.repairAfter(after.repaired, `${formatNumber(after.matched)} matched, ${formatNumber(after.repaired)} repaired, ${formatNumber(after.mismatched)} mismatched, ${formatNumber(after.unverifiable)} unverifiable`);
  const classes = ["sheet", batch && "sheet--batch", details && !phone && "has-drawer"].filter(Boolean).join(" ");
  // Typed numbers beside @SUM totals (hard-typed-totals spec): a separate reading, so no count, bar or filter reads it.
  const typed = useMemo(() => typedTotalsView(current.hardTotals ?? []), [current]);
  // The What-if reads the cells as a Sheet; only built when there is a finding. It never writes them.
  const whatIfSheet = useMemo<Sheet | null>(() => (current.hardTotals ? { ...current.sheet, cells: new Map(current.sheet.cells.map((c) => [cellKey(c.col, c.row), c])) } : null), [current]);

  return (
    <main id={STEP_PANEL} className={classes}>
      {/* Two rows so the grid starts high enough for 14 rows above the fold at 1440x900:
          the title with the filters, then the meta line with the report links. */}
      <div className="sheet__top">
        <div className="sheet__row">
          <h1 ref={p.titleRef} className="title" tabIndex={-1}>
            {file.name}
          </h1>
          {!phone && filters}
        </div>
        {p.steps}
        <div className="sheet__row">
          <p className="sheet__meta">
            {meta}
            {p.sampleLine && ` · ${p.sampleLine}`}
          </p>
          <div className="sheet__links">{p.links}</div>
        </div>
      </div>
      <div className="sheet__body">
        {batch && <BatchList items={p.items} skipped={p.skipped} selectedId={p.selectedId} onSelect={p.onSelectFile} />}
        <div className="sheet__main">
          <SheetTabs names={file.sheets.map((s) => s.name)} selected={sheetIndex} onSelect={(i) => p.onSelectSheet?.(i)} />
          <TotalsSurface totals={engine} asRead={asRead} partial={sweep.partial} running={sweep.running} after={after && afterLine ? { line: afterLine, repaired: after.repaired } : undefined} />
          {finding && <FindingBanner finding={finding} lost={findingCell?.inputs?.find((i) => i.kind === "empty")?.address} repaired={findingRepaired} waiting={sweep.running} />}
          {typed && <HardTotalsNote view={typed} />}
          {statusList ? (
            <>
              {filters}
              <section className="surface">
                <StatusList cells={current.verification.cells} expanded={expanded} filter={filter} selected={p.cell} onToggle={toggle} onOpen={p.onOpenCell} />
              </section>
            </>
          ) : (
            <section className="surface grid-surface" aria-label={COPY.sheetLabel}>
              <Grid
                model={model}
                label={file.name}
                focus={focus}
                selected={selected}
                rowsShown={rowsShown}
                empty={empty}
                onFocusCell={focusCell}
                onOpenCell={(pos) => p.onOpenCell(address(pos))}
                onEscape={p.cell === null ? undefined : p.onCloseCell}
                sweep={sweepable ? { lit: sweep.lit, rank: sweep.plan.rank } : undefined}
                formulaCols={formulaCols}
                pinned={pinned}
              />
            </section>
          )}
          {/* Right after the grid or the list in tab order (requirement 48). */}
          {drawer}
          {/* Below the grid so the typed total itself stays on the first screen; the simulation is the follow-up. */}
          {typed && whatIfSheet && current.hardTotals && <WhatIfPanel key={`${sheetIndex}:${file.name}`} sheet={whatIfSheet} findings={current.hardTotals} />}
          {/* Phone: the list sits above, so a long sheet ends with a way back to it (requirement 61). */}
          {phone && batch && (
            <p className="sheet__back">
              <button type="button" className="btn-ghost" onClick={() => document.querySelector<HTMLElement>(".batch-row.is-selected")?.focus()}>
                {COPY.backToFiles}
              </button>
            </p>
          )}
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {details ? COPY.cellOpen(details.address, details.repaired ? COPY.repaired : COPY.status[details.status]) : ""}
      </p>
    </main>
  );
}
