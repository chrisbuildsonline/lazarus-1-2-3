// The windowed sheet grid (DESIGN.md section 3, requirements 33 to 39). One scroll container; only the
// rows and columns inside the viewport plus the overscan, plus the focused cell, are in the DOM.
// Positions are set through the style property (transform), which a strict CSP allows.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { COPY } from "../copy.ts";
import { cellLabel, columnLetters, type GridModel } from "../model/grid-model.ts";
import { moveFocus, type GridPos } from "../model/grid-nav.ts";
import { leftEdges, openScrollLeft, slotsScrolledOut, windowByEdges } from "../model/col-widths.ts";
import { LAYOUT } from "../model/layout.ts";
import { colOfSlot, hiddenLetters, pinnedCols, slotOf } from "../model/pinned.ts";
import { windowRange } from "../model/window.ts";

export type GridProps = {
  model: GridModel;
  /** The grid's accessible name (the file name). */
  label: string;
  focus: GridPos;
  /** The drawer's cell. */
  selected: GridPos | null;
  /** With a filter: the 0-based rows to show, ascending. */
  rowsShown?: readonly number[];
  /** The empty-filter sentence. */
  empty?: string | null;
  /** The size used before the first measurement (and in server markup). */
  viewport?: { width: number; height: number };
  onFocusCell: (pos: GridPos) => void;
  onOpenCell: (pos: GridPos) => void;
  /** Escape in the grid: closes the drawer, and focus stays on the cell. */
  onEscape?: () => void;
  /**
   * The verification sweep (seance-visuals requirement 18): formula cells whose verify-order rank is
   * `lit` or more show as unlit ghosts. Presentation only; labels keep the real status.
   */
  sweep?: { lit: number; rank: ReadonlyMap<string, number> };
  /** First and last column holding a formula: the grid opens scrolled to show them (requirement 26). */
  formulaCols?: { first: number; last: number } | null;
  /**
   * Columns kept at the left of the scrolling area, right after the row numbers, like frozen panes: the
   * empty inputs of the dead cell (dead-cell spec). The other columns follow in sheet order.
   */
  pinned?: readonly number[];
};

/** A cell whose value is cut or shown shorter, peeked by the pointer or by focus. */
type Peek = GridPos & { text: string; by: "hover" | "focus" };

/** The peek for a cell element, or null when its value fits. */
function peekOf(el: EventTarget | null, by: Peek["by"]): Peek | null {
  const cell = el instanceof Element ? el.closest<HTMLElement>("[data-col]") : null;
  const value = cell?.querySelector<HTMLElement>(".cell__value");
  if (!cell || !value) return null;
  // A number shown shorter than stored carries its full text; a label is cut by the ellipsis.
  const full = value.dataset.full;
  if (full === undefined && value.scrollWidth <= value.clientWidth) return null;
  return { col: Number(cell.dataset.col), row: Number(cell.dataset.row), text: full ?? value.textContent ?? "", by };
}

const range = (w: { start: number; end: number }) => Array.from({ length: Math.max(0, w.end - w.start) }, (_, i) => w.start + i);
const withIndex = (list: number[], i: number, count: number) => (i < 0 || i >= count || list.includes(i) ? list : [...list, i].sort((a, b) => a - b));
const sameCell = (a: GridPos | null, col: number, row: number) => a !== null && a.col === col && a.row === row;

export function Grid({ model, label, focus, selected, rowsShown, empty, viewport, onFocusCell, onOpenCell, onEscape, sweep, formulaCols, pinned }: GridProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ top: 0, left: 0 });
  const [size, setSize] = useState(viewport ?? { width: 1200, height: 600 });
  const keyed = useRef(false);
  // Values solidify once per file (DESIGN.md section 3); scrolling later mounts cells without the effect.
  const [fresh, setFresh] = useState(true);
  // The full value of a cut cell, on hover and on focus (F19): a tooltip under the cell, outside the
  // scroll box so nothing clips it, kept on the cell while the grid or the page scrolls.
  const tip = useRef<HTMLDivElement>(null);
  const tipId = useId();
  const [peek, setPeek] = useState<Peek | null>(null);
  const showPeek = (next: Peek | null) => setPeek((old) => (old && next && old.col === next.col && old.row === next.row && old.by === next.by ? old : next));

  const place = useCallback(() => {
    const el = tip.current;
    if (!el || !peek) return;
    const cell = ref.current?.querySelector<HTMLElement>(`[data-col="${peek.col}"][data-row="${peek.row}"]`);
    if (!cell) {
      setPeek(null);
      return;
    }
    const r = cell.getBoundingClientRect();
    const { clientWidth: vw, clientHeight: vh } = document.documentElement;
    const edge = 8;
    const gap = 4;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    // Numbers line up with the cell's right edge, text with its left edge; above it near the bottom.
    const x = cell.classList.contains("cell--right") ? r.right - w : r.left;
    el.style.left = `${Math.max(edge, Math.min(x, vw - edge - w))}px`;
    el.style.top = `${r.bottom + gap + h <= vh - edge ? r.bottom + gap : r.top - gap - h}px`;
  }, [peek]);
  useLayoutEffect(place);
  useEffect(() => {
    if (!peek) return;
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [peek, place]);

  const count = rowsShown ? rowsShown.length : model.rows;
  const rowAt = (i: number) => (rowsShown ? rowsShown[i]! : i);
  const indexOf = (row: number) => (rowsShown ? rowsShown.indexOf(row) : row);
  const bodyHeight = Math.max(0, size.height - LAYOUT.headerHeight);
  // The pinned columns are drawn first and stay put; the other columns count by slot (their place among
  // the unpinned ones), so the virtual window below runs over slots and the room left beside the pins.
  // A sheet that fits the grid scrolls nowhere, so nothing needs pinning.
  // Every column has the width the file stored for it (column-widths spec); a slot's edges are the
  // running sum of those widths, so the window and every position below work from edges, not from one size.
  const px = model.columns.px;
  const fits = LAYOUT.rowHeaderWidth + model.columns.total <= size.width;
  const pins = fits ? [] : pinnedCols(pinned ?? []).filter((c) => c < model.cols);
  const pinLefts = leftEdges(pins.map(px));
  const pinWidth = pinLefts[pins.length]!;
  const slotCount = model.cols - pins.length;
  const edges = leftEdges(Array.from({ length: slotCount }, (_, s) => px(colOfSlot(pins, s))));
  const edgeAt = (slot: number) => edges[Math.min(Math.max(0, slot), slotCount)]!;
  const bodyWidth = Math.max(0, size.width - LAYOUT.rowHeaderWidth - pinWidth);
  const page = Math.max(1, Math.floor(bodyHeight / LAYOUT.rowHeight));

  // The tab stop: the focused cell, or the first shown row when a filter hid the focused one.
  const at: GridPos = count === 0 || indexOf(focus.row) >= 0 ? focus : { col: focus.col, row: rowAt(0) };

  const rowWindow = windowRange({ scroll: scroll.top, viewport: bodyHeight, size: LAYOUT.rowHeight, count, overscan: LAYOUT.overscanRows });
  const colWindow = windowByEdges({ edges, scroll: scroll.left, viewport: bodyWidth, overscan: LAYOUT.overscanCols });
  const indices = withIndex(range(rowWindow), indexOf(at.row), count);
  const slotCols = range(colWindow).map((slot) => colOfSlot(pins, slot));
  const cols = pins.includes(at.col) ? slotCols : withIndex(slotCols, at.col, model.cols);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Open on the proof: once per sheet, before the first paint, scroll just far enough to show the
  // formula columns. Under reduced motion too: it is a starting position, not motion.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !formulaCols || slotCount < 1) return;
    const lastSlot = slotCount - 1;
    const first = Math.min(slotOf(pins, formulaCols.first), lastSlot);
    const last = Math.min(slotOf(pins, formulaCols.last), lastSlot);
    const body = el.clientWidth - LAYOUT.rowHeaderWidth - pinWidth;
    // A view that opens on a cell keeps the row labels in column A when that cell fits beside them (juror 6).
    if (selected && (edges[Math.min(slotOf(pins, selected.col), lastSlot) + 1] ?? Infinity) <= body) return;
    const left = openScrollLeft(edges, first, last, body);
    if (left <= 0) return;
    el.scrollLeft = left;
    setScroll({ top: el.scrollTop, left: el.scrollLeft });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per model (sheet), never on a later render
  }, [model]);

  const [tail, setTail] = useState(0);
  const opening = useRef<number | null>(null);
  const applyOpening = () => {
    const el = ref.current;
    if (!el || opening.current === null) return;
    el.scrollTop = opening.current;
    opening.current = null;
    setScroll({ top: el.scrollTop, left: el.scrollLeft });
    // The row the view opens on is in the window too, not only in the grid (fix round 4): a note above
    // the grid can push it below the fold, so the page scrolls just enough to show it.
    if (selected) {
      const r = el.getBoundingClientRect();
      const bottom = r.top + LAYOUT.headerHeight + (indexOf(selected.row) + 1) * LAYOUT.rowHeight - el.scrollTop;
      if (bottom > window.innerHeight) window.scrollBy({ top: bottom - window.innerHeight + LAYOUT.rowHeight });
    }
  };

  // Open on rows that hold something: when the sheet opens or the filter changes, the open cell (or
  // the first formula) is brought into view if it is below the fold, so "All" on a file whose data
  // starts at row 44 does not open on 43 empty rows.
  useLayoutEffect(() => {
    const el = ref.current;
    const target = selected ?? model.formulaCells[0] ?? null;
    if (!el || !target) return;
    const i = indexOf(target.row);
    if (i < 0) return;
    // The target row goes to the top, led by up to four rows of context that hold something: the
    // budget opens on its column heads and totals, and the 1991 file on row 44, not on empty rows.
    const filled = (k: number) => Array.from({ length: model.cols }, (_, c) => model.at(c, rowAt(k)).kind !== "empty").some(Boolean);
    let first = i;
    for (let k = Math.max(0, i - 4); k < i; k++) {
      if (filled(k)) {
        first = k;
        break;
      }
    }
    // Near the end of the used range the body gets blank rows below it (a spreadsheet goes on), so
    // the target can still reach the top; the scroll is applied once that height is there.
    const rows = Math.floor((el.clientHeight - LAYOUT.headerHeight) / LAYOUT.rowHeight);
    const need = first > 0 ? Math.max(0, first + rows - count) : 0;
    opening.current = first * LAYOUT.rowHeight;
    if (need !== tail) setTail(need);
    else applyOpening();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on a new sheet or a new filter only
  }, [model, rowsShown]);
  useLayoutEffect(() => applyOpening(), [tail]);

  useLayoutEffect(() => {
    if (!keyed.current) return;
    keyed.current = false;
    const cell = ref.current?.querySelector<HTMLElement>(`[data-col="${at.col}"][data-row="${at.row}"]`);
    cell?.focus({ preventScroll: true });
    // reveal() scrolled the grid; this brings the cell into the page's viewport too (requirement 38).
    cell?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [at.col, at.row]);

  /** Scrolls just enough to bring a cell inside the viewport. */
  const reveal = (pos: GridPos) => {
    const el = ref.current;
    if (!el) return;
    const top = indexOf(pos.row) * LAYOUT.rowHeight;
    // A pinned column is always in view: no sideways scroll for it.
    const slot = slotOf(pins, pos.col);
    const left = edgeAt(slot);
    const right = edgeAt(slot + 1);
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + LAYOUT.rowHeight > el.scrollTop + bodyHeight) el.scrollTop = top + LAYOUT.rowHeight - bodyHeight;
    if (!pins.includes(pos.col)) {
      if (left < el.scrollLeft) el.scrollLeft = left;
      else if (right > el.scrollLeft + bodyWidth) el.scrollLeft = right - bodyWidth;
    }
    setScroll({ top: el.scrollTop, left: el.scrollLeft });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Escape dismisses the peek without moving focus (WCAG 1.4.13), and closes the drawer as before.
    if (e.key === "Escape") setPeek(null);
    if (e.key === "Escape" && onEscape) {
      e.preventDefault();
      onEscape();
      return;
    }
    if (e.key === "Enter") {
      if (model.at(at.col, at.row).kind === "formula") {
        e.preventDefault();
        onOpenCell(at);
      }
      return;
    }
    const next = moveFocus(at, e.key, e.ctrlKey || e.metaKey, { cols: model.cols, rows: model.rows, page, rowsShown });
    if (!next) return;
    e.preventDefault();
    keyed.current = true;
    reveal(next);
    onFocusCell(next);
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-col]");
    if (!cell) return;
    const pos = { col: Number(cell.dataset.col), row: Number(cell.dataset.row) };
    // The drawer shows the full value now; a peek left behind would float over it as the grid reflows.
    setPeek(null);
    onFocusCell(pos);
    if (model.at(pos.col, pos.row).kind === "formula") onOpenCell(pos);
  };

  const width = LAYOUT.rowHeaderWidth + model.columns.total;
  const sweeping = sweep !== undefined && sweep.lit < sweep.rank.size;
  const sweepAttrs = sweep && { "data-sweep": sweeping ? "running" : "done", "data-lit": sweep.lit };
  const x = (col: number) => `translateX(${LAYOUT.rowHeaderWidth + pinWidth + edgeAt(slotOf(pins, col))}px)`;

  // Columns scrolled out of view on the left (the grid opens on the formulas): a chip names them and
  // brings them back, so no column is hidden without a word (F22).
  const hidden = hiddenLetters(pins, slotsScrolledOut(edges, scroll.left));
  const showLeft = () => {
    const el = ref.current;
    if (!el) return;
    el.scrollLeft = 0;
    setScroll({ top: el.scrollTop, left: 0 });
  };

  return (
    <div className="grid-frame">
      {hidden && (
        <button type="button" className="grid__more" aria-label={COPY.columnsLeft(hidden)} style={pins.length > 0 ? { left: LAYOUT.rowHeaderWidth + pinWidth } : undefined} onClick={showLeft}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          {/* Beside pinned columns there is no room for the letters over a header: the label names them. */}
          {pins.length === 0 && hidden}
        </button>
      )}
      <div
        ref={ref}
        className={fresh ? "grid is-fresh" : "grid"}
        role="grid"
        aria-label={label}
        aria-rowcount={model.rows + 1}
        aria-colcount={model.cols + 1}
        onScroll={(e) => setScroll({ top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft })}
        onKeyDown={onKeyDown}
        onClick={onClick}
        onMouseOver={(e) => showPeek(peekOf(e.target, "hover"))}
        onMouseLeave={() => setPeek((old) => (old?.by === "hover" ? null : old))}
        onFocus={(e) => showPeek(peekOf(e.target, "focus"))}
        onBlur={() => setPeek((old) => (old?.by === "focus" ? null : old))}
        onAnimationEnd={() => setFresh(false)}
        {...sweepAttrs}
      >
        <div className="grid__head" role="row" aria-rowindex={1} style={{ width }}>
          <div className="grid__corner" role="columnheader" aria-colindex={1}>
            <span className="visually-hidden">{COPY.rowHeader}</span>
          </div>
          {pins.map((c, k) => (
            <div key={`pin${c}`} className={k === pins.length - 1 ? "grid__colhead grid__colhead--pinned grid__colhead--pin-last" : "grid__colhead grid__colhead--pinned"} role="columnheader" aria-colindex={c + 2} style={{ "--pin": k, left: LAYOUT.rowHeaderWidth + pinLefts[k]!, width: px(c) } as Record<string, number>}>
              {columnLetters(c)}
            </div>
          ))}
          {cols.map((c) => (
            <div key={c} className="grid__colhead" role="columnheader" aria-colindex={c + 2} style={{ transform: x(c), width: px(c) }}>
              {columnLetters(c)}
            </div>
          ))}
        </div>
        <div className="grid__body" style={{ width, height: (count + tail) * LAYOUT.rowHeight }}>
          {indices.map((i) => {
            const row = rowAt(i);
            return (
              <div key={row} className="grid__row" role="row" aria-rowindex={row + 2} style={{ transform: `translateY(${i * LAYOUT.rowHeight}px)` }}>
                <div className="grid__rowhead" role="rowheader" aria-colindex={1}>
                  {row + 1}
                </div>
                {[...pins, ...cols].map((col) => {
                  const cell = model.at(col, row);
                  const pin = pins.indexOf(col);
                  const address = `${columnLetters(col)}${row + 1}`;
                  const classes = ["cell", `cell--${cell.align}`];
                  if (cell.kind === "formula") classes.push("cell--formula");
                  const rank = sweeping && cell.status ? sweep.rank.get(address) : undefined;
                  const unlit = rank !== undefined && rank >= sweep!.lit;
                  if (unlit) classes.push("cell--unlit");
                  else if (cell.status) classes.push(cell.repaired ? "cell--repaired" : `cell--${cell.status}`);
                  if (cell.restored) classes.push("cell--restored");
                  if (cell.typedTotal) classes.push("cell--typed-total");
                  if (cell.ghost) classes.push("cell--ghost");
                  if (pin >= 0) classes.push("cell--pinned");
                  if (pin >= 0 && pin === pins.length - 1) classes.push("cell--pin-last");
                  // A label runs over the empty cells to its right; the pinned columns are not to its right on screen.
                  const span = cell.span ? cell.span - pins.filter((p) => p > col && p < col + cell.span!).length : 0;
                  if (span > 1) classes.push("cell--spill");
                  if (sameCell(selected, col, row)) classes.push("is-selected");
                  // A label's box is as wide as the columns it covers (their stored widths added).
                  let boxPx = px(col);
                  if (span > 1) for (let k = 1; k < cell.span!; k++) if (!pins.includes(col + k)) boxPx += px(col + k);
                  const style =
                    pin >= 0
                      ? ({ "--pin": pin, left: LAYOUT.rowHeaderWidth + pinLefts[pin]!, width: boxPx } as Record<string, number>)
                      : span > 1
                        ? ({ transform: x(col), "--span": span, width: boxPx } as Record<string, string | number>)
                        : { transform: x(col), width: boxPx };
                  return (
                    <div
                      key={col}
                      className={classes.join(" ")}
                      role="gridcell"
                      aria-rowindex={row + 2}
                      aria-colindex={col + 2}
                      aria-label={cellLabel(address, cell)}
                      aria-selected={sameCell(selected, col, row) || undefined}
                      aria-describedby={sameCell(peek, col, row) ? tipId : undefined}
                      tabIndex={sameCell(at, col, row) ? 0 : -1}
                      data-col={col}
                      data-row={row}
                      data-sweep={rank === undefined ? undefined : unlit ? "unlit" : "lit"}
                      style={style}
                    >
                      <span className="cell__value" data-full={cell.short === undefined ? undefined : cell.text}>
                        {cell.short ?? cell.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {count === 0 && empty && <p className="grid__empty">{empty}</p>}
      {peek && (
        <div ref={tip} id={tipId} role="tooltip" className="cell-peek">
          {peek.text}
        </div>
      )}
    </div>
  );
}
