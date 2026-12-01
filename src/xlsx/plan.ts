// planWorkbook: one plain-data CellPlan per Lotus cell inside the Excel grid, in row-major
// order, plus a WriterNote for each problem (design "Cell plan"). No exceljs here. For formula
// cells it reads only the cached value, Excel text, Lotus text and reason of the CellResult.
import { a1, cellKey, cellsInRowMajorOrder, type Cell, type Sheet } from "../parser/index.ts";
import type { CellResult, SheetVerification } from "../verify/index.ts";
import { alignmentFor, ERR_CODE, sanitizeXmlText, storedValue, type Alignment, type PlannedValue } from "./labels.ts";

export type CellPlan = {
  address: string;
  col: number;
  row: number;
  /** For a formula cell: the stored result. */
  value: PlannedValue;
  /** Excel text without "="; null for a plain cell. */
  formula: string | null;
  alignment: Alignment | null;
  note: string | null;
};

export type WriterNoteCode =
  | "non-finite-number"
  | "label-prefix"
  | "xml-characters-replaced"
  | "untranslatable-formula"
  | "no-stored-result"
  | "no-verification-result"
  | "outside-excel-grid"
  | "wk3-formula-not-translated"
  | "sheet-name-changed"
  | "zip-not-normalised";

/** `sheet` is the worksheet name, set for workbook input only. */
export type WriterNote = { sheet?: string; address: string; code: WriterNoteCode; message: string };

/** `notes`: extra cell notes by A1 address, such as an approved repair's (approve-fix); added after the writer's own. */
export type XlsxInput = { sheet: Sheet; verification: SheetVerification; notes?: Readonly<Record<string, string>> };
export type XlsxSheetInput = { name: string; sheet: Sheet; verification: SheetVerification; notes?: Readonly<Record<string, string>> };
export type XlsxWorkbookInput = { sheets: XlsxSheetInput[] };

const EXCEL_COLS = 16384;
const EXCEL_ROWS = 1048576;

/** A stored Lotus double as a cell value, with the S27 note for a non-finite one. */
function fromDouble(d: number): { value: PlannedValue; note: string | null } {
  if (Number.isFinite(d)) return { value: { kind: "number", value: d }, note: null };
  if (d === Infinity) return { value: { kind: "error", code: ERR_CODE }, note: "Lotus stored ERR here." };
  if (d === -Infinity) return { value: { kind: "error", code: "#N/A" }, note: "Lotus stored NA here." };
  return { value: { kind: "none" }, note: "Lotus stored a marker that is not a number." };
}

export function planWorkbook({ sheet, verification, notes: extra = {} }: XlsxInput): { cells: CellPlan[]; notes: WriterNote[] } {
  const results = new Map<number, CellResult>(verification.cells.map((r) => [cellKey(r.col, r.row), r]));
  const cells: CellPlan[] = [];
  const notes: WriterNote[] = [];

  for (const cell of cellsInRowMajorOrder(sheet)) {
    const address = a1(cell.col, cell.row);
    if (cell.col >= EXCEL_COLS || cell.row >= EXCEL_ROWS) {
      notes.push({ address, code: "outside-excel-grid", message: `Lotus cell ${address} lies outside the Excel grid and was not written.` });
      continue;
    }
    const cellNotes: [WriterNoteCode, string][] = [];
    const plan = planCell(cell, results.get(cellKey(cell.col, cell.row)), cellNotes);
    for (const [code, message] of cellNotes) notes.push({ address, code, message });
    const lines = [...cellNotes.map(([, m]) => m), ...(Object.hasOwn(extra, address) ? [extra[address]!] : [])];
    cells.push({ address, col: cell.col, row: cell.row, ...plan, note: lines.length ? lines.join("\n") : null });
  }
  return { cells, notes };
}

function planCell(cell: Cell, result: CellResult | undefined, notes: [WriterNoteCode, string][]): Pick<CellPlan, "value" | "formula" | "alignment"> {
  switch (cell.kind) {
    case "integer":
    case "number": {
      const { value, note } = fromDouble(cell.value);
      if (note) notes.push(["non-finite-number", note]);
      return { value, formula: null, alignment: null };
    }
    case "label": {
      const { alignment, note } = alignmentFor(cell.prefix);
      if (note) notes.push(["label-prefix", note]);
      const { text, replaced } = sanitizeXmlText(cell.text);
      if (replaced > 0) notes.push(["xml-characters-replaced", `${replaced} characters could not be written to XML and were replaced with U+FFFD.`]);
      return { value: { kind: "text", value: text }, formula: null, alignment };
    }
    case "formula": {
      if (!result) {
        notes.push(["no-verification-result", "No verification result was supplied for this formula; its stored value is written as a plain value."]);
        return { value: fromDouble(cell.cached).value, formula: null, alignment: null };
      }
      const value = storedValue(result.cached);
      if (result.reason.code === "wk3-formula-not-decoded") {
        notes.push(["wk3-formula-not-translated", "This WK3 formula reads another sheet, which is not followed yet, so it has no Excel formula. The stored value is written as a plain value."]);
        return { value, formula: null, alignment: null };
      }
      if (result.formula === null) {
        const lotus = result.lotusFormula === null ? "The Lotus formula could not be read." : `Lotus formula ${result.lotusFormula} has no Excel translation.`;
        notes.push(["untranslatable-formula", `${lotus} ${result.reason.message} The stored value is written as a plain value.`]);
        return { value, formula: null, alignment: null };
      }
      if (result.cached === null) notes.push(["no-stored-result", "Lotus kept no remembered value for this formula: its stored result is a marker that is not a number, and no text record follows it."]);
      return { value, formula: result.formula, alignment: null };
    }
  }
}
