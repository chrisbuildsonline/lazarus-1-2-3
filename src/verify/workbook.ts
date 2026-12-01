// Verification of a whole workbook: one SheetVerification per sheet.
// - WK1, WKS and unreadable input: the classifier, exactly as verifySheet.
// - WK3: classifyWorkbook, which decodes the RPN with the WK3 token table (opcodes-wk3.ts) and recalculates
//   all sheets in one dependency order, so a formula may read a formula on another sheet. A reference to a
//   sheet the workbook lacks is unverifiable (wk3-formula-not-decoded) with its stored result.
// - DBF: no formulas, so no results.
import { parseWorkbook, type Diagnostic, type Sheet, type Workbook } from "../parser/index.ts";
import { classifySheet, classifyWorkbook, type CellResult } from "./classify.ts";
import { sheetVerification, type SheetVerification } from "./report.ts";

export type VerifyWorkbookResult = { diagnostics: Diagnostic[]; verifications: SheetVerification[] };
/** `classify`: classify each sheet on its own, as WK1 and the tests do; without it a WK3 workbook is classified as a whole. */
export type VerifyWorkbookDeps = { classify?: (sheet: Sheet) => CellResult[] };

export function verifyWorkbook(workbook: Workbook, name = "", deps: VerifyWorkbookDeps = {}): SheetVerification[] {
  // One recalculation across the sheets, so a formula reads the outcome of a formula on another sheet.
  const whole = workbook.format === "wk3" && !deps.classify ? classifyWorkbook(workbook) : null;
  const classify = deps.classify ?? classifySheet;
  return workbook.sheets.map(({ sheet }, i) => {
    if (sheet.format === "dbf") return sheetVerification(name, "dbf", []);
    return sheetVerification(name, sheet.format, whole ? whole[i]! : classify(sheet));
  });
}

export function verifyWorkbookBytes(bytes: Uint8Array, name = ""): VerifyWorkbookResult {
  const { workbook, diagnostics } = parseWorkbook(bytes);
  return { diagnostics, verifications: verifyWorkbook(workbook, name) };
}
