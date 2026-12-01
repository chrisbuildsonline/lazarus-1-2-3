// The Report tab's view model: strings and flags from a report, no React, no DOM, nothing rounded
// (report-tab requirements 12 to 20). The page text is checked against the downloaded HTML report.
import { beforeAll, describe, expect, it } from "vitest";
import { approve, buildQueue, type MacroQueue } from "../../../../src/macro/index.ts";
import { buildDownload, buildReportData } from "../../../../src/ui/io/downloads.ts";
import { reportView, valueText, type ReportData } from "../../../../src/ui/model/report-view.ts";
import { TOLERANCE } from "../../../../src/verify/index.ts";
import { approveRepair, emptyLog } from "../../../../src/verify/repair.ts";
import type { RaisedFile } from "../../../../src/workers/verify-protocol.ts";
import { raiseFixture } from "../../helpers/raised.ts";

const T = "2026-12-01T10:00:00.000Z";
let ksbase: RaisedFile;
let m21: RaisedFile;
let macros: RaisedFile;
beforeAll(async () => {
  [ksbase, m21, macros] = await Promise.all([raiseFixture("fixtures/ksbase/KSBASE.WK1"), raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3"), raiseFixture("fixtures/macros/macros.wk1")]);
});

async function dataOf(file: RaisedFile, queue?: MacroQueue, repairs = emptyLog): Promise<ReportData> {
  const r = await buildReportData(file, "1.2.3", queue, repairs);
  if (!r.ok) throw new Error(r.reason);
  return r.report;
}

const totals = (matched: number, formulas: number) => ({ formulas, matched, mismatched: formulas - matched, unverifiable: 0, exact: 0, withinTolerance: 0, byReason: {} });
const synthetic = (over: Partial<ReportData> = {}): ReportData => ({
  tool: { name: "lazarus-1-2-3", version: "9.9.9" },
  source: { fileName: "BOOK.WK1", sha256: "ab".repeat(32), byteLength: 50381, format: "wk1" },
  tolerance: { ...TOLERANCE },
  totals: totals(0, 0),
  unsupportedFeatures: [],
  unknownOpcodes: [],
  rows: [],
  ...over,
});

describe("valueText", () => {
  it("prints every stored digit, ERR, NA, a quoted string, or none; the same text as the downloaded page", () => {
    expect(valueText({ t: "num", v: 0.25153768659966846 })).toBe("0.25153768659966846");
    expect(valueText({ t: "num", v: 1234567.5 })).toBe("1234567.5");
    expect(valueText({ t: "num", v: -0 })).toBe("0");
    expect(valueText({ t: "str", v: "Even" })).toBe('"Even"');
    expect(valueText({ t: "err" })).toBe("ERR");
    expect(valueText({ t: "na" })).toBe("NA");
    expect(valueText(null)).toBe("none");
  });
});

describe("facts and headline", () => {
  it("the file facts, in order, with the size grouped", () => {
    const v = reportView(synthetic());
    expect(v.facts.map((f) => f.label)).toEqual(["File", "Format", "Size", "SHA-256", "Tool", "Tolerance"]);
    const by = Object.fromEntries(v.facts.map((f) => [f.label, f.value]));
    expect(by).toEqual({ File: "BOOK.WK1", Format: "WK1", Size: "50,381 bytes", "SHA-256": "ab".repeat(32), Tool: "lazarus-1-2-3 9.9.9", Tolerance: `relative ${TOLERANCE.relative}, absolute ${TOLERANCE.absolute}` });
    expect(v.facts.find((f) => f.label === "SHA-256")!.mono).toBe(true);
  });

  it("the percentage is tenths rounded down; no formulas gives null", () => {
    const pct = (m: number, f: number) => reportView(synthetic({ totals: totals(m, f) })).headline.pct;
    expect(pct(7, 8)).toBe("87.5%");
    expect(pct(2, 1000)).toBe("0.2%");
    expect(pct(999, 1000)).toBe("99.9%");
    expect(pct(8, 8)).toBe("100.0%");
    expect(pct(0, 0)).toBeNull();
  });

  it("KSBASE.WK1: 160 of 160 as found, no repair figure, the kept sentence", async () => {
    const v = reportView(await dataOf(ksbase));
    expect(v.headline.pct).toBe("100.0%");
    expect(v.headline.after).toBeNull();
    expect(v.headline.counts).toEqual({ formulas: "160", matched: "160", mismatched: "0", unverifiable: "0" });
    expect(v.headline.kept).toBe("Stored values were not changed.");
    expect(v.repairs).toBeNull();
    expect(v.macros).toBeNull();
    expect(v.sheets).toEqual([]);
  });
});

describe("rows", () => {
  it("one row per report row in order, with the stored digits of O3 and the finding on V44", async () => {
    const ks = reportView(await dataOf(ksbase));
    expect(ks.rows).toHaveLength(160);
    const o3 = ks.rows.find((r) => r.address === "O3")!;
    expect(o3).toMatchObject({ status: "matched", stored: "0.25153768659966846", recalculated: "0.25153768659966846", excel: "IF(N3=1,0.5*(J3+J4),FALSE())", lotus: "@IF(N3=1,0.5*(J3+J4),@FALSE)", repaired: false });

    const m = reportView(await dataOf(m21));
    expect(m.rows.map((r) => r.address)).toEqual(["T44", "V44", "T45", "U45", "V45", "T46", "U46", "V46"]);
    expect(m.rows.find((r) => r.address === "V44")).toMatchObject({ status: "mismatched", stored: "0.012281069011234387", recalculated: "ERR", excel: "L44/C44", repaired: false });
    expect(m.rows.find((r) => r.address === "V44")!.reason).toContain("ERR");
  });

  it("the stored and recalculated text of every row is the text in the downloaded HTML page", async () => {
    for (const file of [ksbase, m21]) {
      const page = await buildDownload("report-html", file, "1.2.3");
      if (!page.ok) throw new Error(page.reason);
      const html = page.download.data as string;
      for (const row of reportView(await dataOf(file)).rows) {
        expect(html, row.address).toContain(`<td class="num c-stored">${row.stored}</td>`);
        expect(html, row.address).toContain(`<td class="num c-recalc">${row.recalculated}</td>`);
      }
    }
  });
});

describe("repairs", () => {
  it("an approved repair: the as-found figures stay, 100.0% after repair appears, V44 is marked and the log is listed", async () => {
    const log = approveRepair(emptyLog, "A!V44", T);
    const v = reportView(await dataOf(m21, undefined, log));
    expect(v.headline.pct).toBe("87.5%");
    expect(v.headline.counts.mismatched).toBe("1");
    expect(v.headline.after).toBe("100.0% after repair");
    expect(v.rows.filter((r) => r.repaired).map((r) => r.address)).toEqual(["V44"]);
    expect(v.rows.find((r) => r.address === "V44")!.status).toBe("mismatched");
    expect(v.repairs).not.toBeNull();
    expect(v.repairs!.items).toHaveLength(1);
    expect(v.repairs!.items[0]).toMatchObject({ title: "A!V44", state: "Approved by you", when: T });
    expect(v.repairs!.items[0]!.restore).toMatch(/^Restore C44 = 14\.\d+/);
    expect(v.repairs!.afterLine).toBe("After the approved repairs: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable.");
    expect(v.repairs!.log).toEqual([{ at: T, text: "approve A!V44" }]);
  });

  it("without a decision there is no repairs section and no after figure", async () => {
    const v = reportView(await dataOf(m21));
    expect(v.repairs).toBeNull();
    expect(v.headline.after).toBeNull();
    expect(v.rows.some((r) => r.repaired)).toBe(false);
  });
});

describe("features, opcodes and macros", () => {
  it("a file without them has empty lists and no macro section", async () => {
    const v = reportView(await dataOf(ksbase));
    expect(v.features).toEqual([]);
    expect(v.opcodes).toEqual([]);
  });

  it("macros.wk1: the unknown opcode names its cell; each macro item shows the person's decision", async () => {
    const queue = buildQueue({ macros: macros.macros, sheets: macros.sheets.map((s) => ({ name: s.name, cells: s.verification.cells })) }, null);
    const decided = approve(queue, queue.items[0]!.id, T);
    const v = reportView(await dataOf(macros, decided));
    expect(v.opcodes.length).toBeGreaterThan(0);
    expect(v.opcodes[0]!.detail).toContain("A10");
    expect(v.macros).toHaveLength(queue.items.length);
    expect(v.macros!.filter((m) => m.decision === "Approved by you")).toHaveLength(1);
    expect(v.macros!.find((m) => m.decision === "Approved by you")!.when).toBe(T);
    expect(v.macros!.filter((m) => m.decision === "Waiting").length).toBe(queue.items.length - 1);
    expect(v.macrosNotice).toBe("Macros were not run. Each item below needs a person's decision.");
  });

  it("sheets of a workbook are listed with their counts", async () => {
    const v = reportView(await dataOf(m21));
    expect(v.sheets).toHaveLength(1);
    expect(v.sheets[0]!.name).toBe("A");
    expect(v.sheets[0]!.line).toBe("Sheet A: 8 formulas, 7 matched, 1 mismatched, 0 unverifiable");
    expect(v.sheets[0]!.line).not.toMatch(/WK3/);
    expect(v.sheets[0]!.wording).toContain("WK3 formulas are recalculated across the sheets");
  });
});
