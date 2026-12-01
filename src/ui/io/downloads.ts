// The three downloads of a raised file (requirements 52 to 55, 57). The writer and the report are
// loaded by import() on the first download, so the Summon view never loads them. The functions are
// called unchanged: nothing here formats, rounds or replaces a value.
import { toReportItems, type MacroQueue } from "../../macro/index.ts";
import { sheetFromWire, type RaisedFile } from "../../workers/verify-protocol.ts";
import { emptyLog, type RepairLog } from "../../verify/repair.ts";
import { COPY } from "../copy.ts";
import { downloadName, type DownloadKind } from "../model/file-names.ts";
import { repairExport } from "../model/repairs.ts";
import type { ReportData } from "../model/report-view.ts";

export type Download = { name: string; data: Uint8Array | string; mime: string };
export type DownloadResult = { ok: true; download: Download } | { ok: false; reason: string };

const MIME: Record<DownloadKind, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "report-html": "text/html;charset=utf-8",
  "report-json": "application/json;charset=utf-8",
};

const oneSheet = (raised: RaisedFile) => raised.format !== "wk3" && raised.format !== "dbf";

const loadReport = () => import("../../report/index.ts");
type ReportModule = Awaited<ReturnType<typeof loadReport>>;

/**
 * The report of a raised file, from the person's decisions: the one place its inputs are put together,
 * so the Report tab and both report downloads cannot differ. The queue goes in as the person's
 * decisions; every decided repair and the log go in too, and the totals stay as found.
 */
function reportFor(mod: ReportModule, raised: RaisedFile & { sha256: string }, version: string, queue: MacroQueue | undefined, exported: ReturnType<typeof repairExport>) {
  // Typed numbers beside @SUM totals, with the sheet each is on; only when there are any, so a report without
  // them is byte-identical to before. They are a separate reading and change no total or row.
  const hardTotals = raised.sheets.flatMap((s) => (s.hardTotals ?? []).map((f) => ({ sheet: s.name, ...f })));
  const scalars = { fileName: raised.name, sha256: raised.sha256, byteLength: raised.byteLength, toolVersion: version, ...(queue ? { macros: toReportItems(queue) } : {}), ...exported.report, ...(hardTotals.length > 0 ? { hardTotals } : {}) };
  const fields = raised.table ? { fields: raised.table.fields.map((f) => f.name) } : {};
  return oneSheet(raised)
    ? mod.buildReport({ ...scalars, verification: raised.sheets[0]!.verification })
    : mod.buildReport({ ...scalars, format: raised.format, sheets: raised.sheets.map((s) => ({ name: s.name, verification: s.verification, values: s.sheet.cells.length, ...fields })) });
}

/** The report the Report tab shows, as it stands now; the reason when the file has no fingerprint. */
export async function buildReportData(raised: RaisedFile, version: string, queue?: MacroQueue, repairs: RepairLog = emptyLog): Promise<{ ok: true; report: ReportData } | { ok: false; reason: string }> {
  if (raised.sha256 === null) return { ok: false, reason: COPY.noFingerprint };
  const mod = await loadReport();
  return { ok: true, report: reportFor(mod, { ...raised, sha256: raised.sha256 }, version, queue, repairExport(raised, repairs)) };
}

/**
 * The queue goes into both reports as the person's decisions; the XLSX never reads it. Approved
 * repairs (approve-fix) restore their input in the XLSX with a note; every decided repair and the
 * log go into both reports, whose totals stay as found.
 */
export async function buildDownload(kind: DownloadKind, raised: RaisedFile, version: string, queue?: MacroQueue, repairs: RepairLog = emptyLog): Promise<DownloadResult> {
  const done = (data: Uint8Array | string): DownloadResult => ({ ok: true, download: { name: downloadName(raised.name, kind), data, mime: MIME[kind] } });
  const exported = repairExport(raised, repairs);
  if (kind === "xlsx") {
    const { writeXlsx } = await import("../../xlsx/index.ts");
    // The whole workbook (requirement 58); a WK1 or WKS file keeps the one-sheet input and its bytes.
    const sheets = raised.sheets.map((s, i) => ({ name: s.name, sheet: sheetFromWire(exported.sheets[i]!.sheet), verification: s.verification, notes: exported.sheets[i]!.notes }));
    return done((await writeXlsx(oneSheet(raised) ? sheets[0]! : { sheets })).bytes);
  }
  if (raised.sha256 === null) return { ok: false, reason: COPY.noFingerprint };
  const mod = await loadReport();
  const report = reportFor(mod, { ...raised, sha256: raised.sha256 }, version, queue, exported);
  return done(kind === "report-html" ? mod.renderReportHtml(report) : mod.serializeReportJson(report));
}

export type AnchorLike = { href: string; download: string; click(): void; remove(): void };
export type DocLike<A extends AnchorLike> = { createElement(tag: "a"): A; body: { append(node: A): void } };
export type UrlLike = { createObjectURL(blob: Blob): string; revokeObjectURL(url: string): void };

/** Hands the data to the browser as a Blob download, then revokes the object URL. */
export function saveBlob<A extends AnchorLike>(doc: DocLike<A>, url: UrlLike, name: string, data: BlobPart, mime: string): void {
  const href = url.createObjectURL(new Blob([data], { type: mime }));
  const a = doc.createElement("a");
  a.href = href;
  a.download = name;
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => url.revokeObjectURL(href), 0);
}
