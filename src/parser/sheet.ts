// The sheet model every reader (WK1/WKS, WK3, DBF) produces. Columns and rows are 0-based.

export type SheetFormat = "wk1" | "wks" | "wk3" | "dbf" | "unknown";
/** Kept so existing imports do not change. */
export type Wk1Format = SheetFormat;

/** The five label prefixes Lotus defines. A parsed label may carry another byte (see Cell). */
export type LabelPrefix = "'" | '"' | "^" | "\\" | "|";

export type Cell =
  | { kind: "integer"; col: number; row: number; value: number }
  | { kind: "number"; col: number; row: number; value: number }
  | { kind: "label"; col: number; row: number; prefix: string; text: string }
  /**
   * `text`: WK1/WKS only. The text of the STRING record (0x33) that follows a formula whose stored double
   * is the STRING pattern. Absent, not undefined, when the file stores none.
   */
  | { kind: "formula"; col: number; row: number; cached: number; rpn: Uint8Array; text?: string };

export type Sheet = {
  format: Wk1Format;
  /** BOF version word, null if there is no BOF. */
  version: number | null;
  sawEof: boolean;
  declaredDimensions: { firstCol: number; firstRow: number; lastCol: number; lastRow: number } | null;
  /** Keyed by cellKey(col, row). */
  cells: Map<number, Cell>;
  /** WK3 only: the sheet byte of its records, which formula references name. */
  sheetIndex?: number;
  /**
   * WK1/WKS only: COLW1 records (opcode 0x08: column u16, width u8), 0-based column to width in
   * characters. Absent when the file has none (column-widths spec).
   */
  columnWidths?: Record<number, number>;
  /** WK1/WKS only: the column width of WINDOW1 (opcode 0x07, body bytes 6-7), the width of a column with no COLW1. */
  defaultColumnWidth?: number;
  /**
   * WK1/WKS only (fix round 6): the format byte of each value or formula cell (WSFF Appendix A), keyed by
   * cellKey, for cells whose format is not general or default. Absent when every cell is.
   */
  formats?: Record<number, number>;
};

export type NamedSheet = { name: string; sheet: Sheet };
export type Workbook = { format: SheetFormat; sheets: NamedSheet[] };

/** Unique, safe-integer key for a u16 column and row. */
export function cellKey(col: number, row: number): number {
  return row * 65536 + col;
}

export function getCell(sheet: Sheet, col: number, row: number): Cell | undefined {
  return sheet.cells.get(cellKey(col, row));
}

export function cellsInRowMajorOrder(sheet: Sheet): Cell[] {
  return [...sheet.cells.values()].sort((a, b) => a.row - b.row || a.col - b.col);
}
