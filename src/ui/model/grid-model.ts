// What the grid shows for each cell of a raised file (requirements 33 to 35). The used range comes
// from the cells, not the declared dimensions; a formula cell's status comes from its CellResult.
import { lotusFormat } from "./lotus-format.ts";
import { a1, cellKey } from "../../parser/index.ts";
import type { CellResult, Status } from "../../verify/index.ts";
import type { RaisedFile } from "../../workers/verify-protocol.ts";
import { COPY } from "../copy.ts";
import { buildColumns, type Columns } from "./col-widths.ts";
import { deadCell } from "./dead-cell.ts";
import { formatNumber, formatValue } from "./format-value.ts";
import { fitNumber } from "./fit-number.ts";

/** Characters of a number that fit the default 9-character column (112 px) beside the status mark. */
export const COLUMN_CHARS = 8;
/** Characters of a number that fit a column of `chars` characters: one is the status mark's. */
const roomIn = (chars: number) => Math.max(1, chars - 1);
/** Whole numbers keep their thousands separators while they fit (commas are narrow): "3,231,510". */
const fits = (text: string, value: number, room: number) => text.length <= room || (Number.isInteger(value) && text.length <= room + 1);
const fit = (cell: DisplayCell, value: number | undefined, chars: number): DisplayCell => {
  const room = roomIn(chars);
  return value !== undefined && !fits(cell.text, value, room) ? { ...cell, short: fitNumber(value, room) } : cell;
};
/** A number in the cell format the file stored (fix round 6), when it fits; else the general display above. */
const formatted = (cell: DisplayCell, value: number | undefined, chars: number, fmt: number | undefined): DisplayCell => {
  const f = value !== undefined && fmt !== undefined ? lotusFormat(value, fmt) : null;
  if (f !== null && f.length <= roomIn(chars)) return f === cell.text ? cell : { ...cell, short: f };
  return fit(cell, value, chars);
};

export type DisplayCell = {
  kind: "empty" | "number" | "label" | "formula";
  text: string;
  align: "left" | "right" | "center";
  /** Formula cells only. */
  status: Status | null;
  /** Formula cells only: the file stored no value (a cached NaN). */
  noStoredValue?: true;
  /** A number longer than the column, as 1-2-3's General format showed it (fewer digits, never cut mid-number). The full value stays in `text`, the cell's label, the peek and the drawer. */
  short?: string;
  /** Formula cells only: matches after a repair the person approved (shown green, never as Matched). */
  repaired?: true;
  /** An input the person restored by approving a repair; the file as found had no value here. */
  restored?: true;
  /** An empty cell that the first mismatched formula reads and the file no longer holds: a ghost. The formula's address. */
  ghost?: string;
  /** A number typed where the cells beside it are @SUM totals (hard-typed-totals spec): marked, never recoloured as a status. */
  typedTotal?: true;
  /** Labels only: the columns the text may run over, itself included, while the cells to its right are empty (as 1-2-3 showed it). */
  span?: number;
};

/** The most columns a label runs over. */
const MAX_SPILL = 8;

export type GridModel = {
  /** Used range as 1-based counts. */
  rows: number;
  cols: number;
  /** Each column's width: the file's COLW1 and WINDOW1 records, else 9 characters (column-widths spec). */
  columns: Columns;
  at(col: number, row: number): DisplayCell;
  /** Ascending 0-based rows holding a formula cell of that status. */
  rowsWithStatus(s: Status): number[];
  /** Verify order. */
  formulaCells: CellResult[];
};

const EMPTY: DisplayCell = Object.freeze({ kind: "empty", text: "", align: "left", status: null });

const LABEL_ALIGN: Record<string, DisplayCell["align"]> = { '"': "right", "^": "center" };

export function columnLetters(col: number): string {
  return a1(col, 0).slice(0, -1);
}

export function buildGridModel(raised: RaisedFile, sheetIndex = 0): GridModel {
  const file = raised.sheets[sheetIndex]!;
  const results = new Map(file.verification.cells.map((r) => [cellKey(r.col, r.row), r]));
  const display = new Map<number, DisplayCell>();
  const restored = new Set(file.verification.cells.flatMap((r) => (r.repaired ? [r.repaired.input] : [])));
  const charsOf = buildColumns(0, file.sheet.columnWidths, file.sheet.defaultColumnWidth).chars;
  let rows = 0;
  let cols = 0;
  for (const c of file.sheet.cells) {
    rows = Math.max(rows, c.row + 1);
    cols = Math.max(cols, c.col + 1);
    const key = cellKey(c.col, c.row);
    if (c.kind === "label") display.set(key, { kind: "label", text: c.text, align: LABEL_ALIGN[c.prefix] ?? "left", status: null });
    else if (c.kind !== "formula") display.set(key, formatted({ kind: "number", text: formatNumber(c.value), align: "right", status: null, ...(restored.has(a1(c.col, c.row)) ? { restored: true as const } : {}) }, c.value, charsOf(c.col), file.sheet.formats?.[key]));
    else {
      const r = results.get(key);
      const cell: DisplayCell = r
        ? { kind: "formula", text: formatValue(r.cached, "cached"), align: "right", status: r.status }
        : { kind: "formula", text: formatNumber(c.cached), align: "right", status: null };
      if (r && r.cached === null) cell.noStoredValue = true;
      if (r?.repaired) cell.repaired = true;
      const stored = r ? (r.cached?.t === "num" ? r.cached.v : undefined) : c.cached;
      display.set(key, formatted(cell, stored, charsOf(c.col), file.sheet.formats?.[key]));
    }
  }
  // Typed totals (hard-typed-totals spec, fix round 4): the finding's cell gets a mark; its value and status do not change.
  for (const h of file.hardTotals ?? []) {
    const d = display.get(cellKey(h.col, h.row));
    if (d?.kind === "number") d.typedTotal = true;
  }
  // The dead cell's empty inputs are ghosts (dead-cell spec). A restored input is a cell in the sheet, so it is none.
  const dead = deadCell(file.verification.cells);
  for (const i of dead?.inputs ?? []) {
    const key = cellKey(i.col, i.row);
    if (!display.has(key)) display.set(key, { kind: "empty", text: "", align: "right", status: null, ghost: dead!.cell });
  }
  for (const [key, d] of display) {
    if (d.kind !== "label" || d.align !== "left") continue;
    const col = key % 65536;
    const row = Math.floor(key / 65536);
    let span = 1;
    while (span < MAX_SPILL && col + span < cols && !display.has(cellKey(col + span, row))) span++;
    if (span > 1) d.span = span;
  }
  return {
    rows,
    cols,
    columns: buildColumns(cols, file.sheet.columnWidths, file.sheet.defaultColumnWidth),
    at: (col, row) => display.get(cellKey(col, row)) ?? EMPTY,
    rowsWithStatus: (s) => [...new Set(file.verification.cells.filter((r) => r.status === s).map((r) => r.row))].sort((a, b) => a - b),
    formulaCells: file.verification.cells,
  };
}

/** "B3, 18,330, Mismatched", "A1, OBSERV", "D9, empty", "B2, no stored value, Unverifiable". */
export function cellLabel(address: string, c: DisplayCell): string {
  if (c.kind === "empty") return c.ghost ? COPY.deadInput(address, c.ghost) : `${address}, ${COPY.emptyCell}`;
  // A number shown shorter names what is on screen first (label in name), then every stored digit.
  const value = c.short === undefined ? c.text : COPY.shownStored(c.short, c.text);
  if (c.status === null) return c.restored ? `${COPY.restoredInput(address)}, ${value}` : c.typedTotal ? `${address}, ${value}, ${COPY.typedCell}` : `${address}, ${value}`;
  return `${address}, ${c.noStoredValue ? COPY.noStoredValue : value}, ${c.repaired ? COPY.repaired : COPY.status[c.status]}`;
}
