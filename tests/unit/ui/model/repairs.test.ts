import { beforeAll, describe, expect, it } from "vitest";
import { approveRepair, emptyLog, rejectRepair, undoRepair } from "../../../../src/verify/repair.ts";
import { appReducer, initialState, type AppState } from "../../../../src/ui/model/app-state.ts";
import { buildGridModel } from "../../../../src/ui/model/grid-model.ts";
import { repairExport, repairFor, withRepairs } from "../../../../src/ui/model/repairs.ts";
import type { RaisedFile } from "../../../../src/workers/verify-protocol.ts";
import { raiseFixture } from "../../helpers/raised.ts";

let m21: RaisedFile;
beforeAll(async () => {
  m21 = await raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3");
});

const C44 = 0.176 / 0.012281069011234387;
const T = "2026-11-30T22:00:00.000Z";
const approved = () => approveRepair(emptyLog, "A!V44", T);

describe("the worker sends the repairs it can prove", () => {
  it("m21tab.wk3 has one: restore C44 for V44", () => {
    expect(m21.sheets[0]!.name).toBe("A");
    expect(m21.sheets[0]!.repairs?.map((r) => [r.cell, r.input.address])).toEqual([["V44", "C44"]]);
  });
});

describe("repairFor: the drawer's repair for a cell", () => {
  it("proposed, then approved with its time; none for a cell without a proposal", () => {
    expect(repairFor(m21, 0, "V44", emptyLog)).toMatchObject({ id: "A!V44", state: "proposed", at: null, proposal: { input: { address: "C44" } } });
    expect(repairFor(m21, 0, "V44", approved())).toMatchObject({ state: "approved", at: T });
    expect(repairFor(m21, 0, "T44", approved())).toBeNull();
  });
});

describe("withRepairs: the file as shown after the person's approvals", () => {
  it("restores C44 in the sheet and marks V44 repaired; engine status and totals stay as found", () => {
    const shown = withRepairs(m21, approved());
    const v44 = shown.sheets[0]!.verification.cells.find((c) => c.address === "V44")!;
    expect(v44.status).toBe("mismatched");
    expect(v44.repaired).toEqual({ input: "C44", value: C44, at: T });
    expect(shown.sheets[0]!.verification.totals).toEqual(m21.sheets[0]!.verification.totals);
    expect(shown.sheets[0]!.sheet.cells.find((c) => c.col === 2 && c.row === 43)).toMatchObject({ kind: "number", value: C44 });
    const grid = buildGridModel(shown);
    expect(grid.at(2, 43)).toMatchObject({ kind: "number", restored: true });
    expect(grid.at(21, 43)).toMatchObject({ status: "mismatched", repaired: true });
  });

  it("never changes the file as found", () => {
    withRepairs(m21, approved());
    expect(m21.sheets[0]!.verification.cells.find((c) => c.address === "V44")!.repaired).toBeUndefined();
    expect(m21.sheets[0]!.sheet.cells.some((c) => c.col === 2 && c.row === 43)).toBe(false);
  });

  it("a rejected or undone repair shows the file as found", () => {
    expect(withRepairs(m21, rejectRepair(emptyLog, "A!V44", T))).toBe(m21);
    expect(withRepairs(m21, undoRepair(approved(), "A!V44", T))).toBe(m21);
  });
});

describe("repairExport: what the XLSX and the report carry", () => {
  it("the restored input with notes for the workbook; the repairs, the log and the after-repair counts for the report", () => {
    const out = repairExport(m21, approved());
    expect(out.sheets[0]!.sheet.cells.some((c) => c.col === 2 && c.row === 43)).toBe(true);
    expect(out.sheets[0]!.notes["C44"]).toBe(
      `Back-solved by Lazarus 1-2-3 from the result this file remembers for V44, and approved by you on ${T}. The file as found had no value here. The match does not prove this value.`,
    );
    expect(out.sheets[0]!.notes["V44"]).toMatch(/Mismatched as found: C44 was empty/);
    expect(out.report.repairs?.items).toEqual([expect.objectContaining({ id: "A!V44", cell: "V44", input: "C44", value: C44, state: "approved", decidedAt: T })]);
    expect(out.report.repairs?.events).toEqual([{ id: "A!V44", action: "approve", at: T }]);
    expect(out.report.repairs?.after).toEqual({ formulas: 8, matched: 7, repaired: 1, mismatched: 0, unverifiable: 0 });
  });

  it("a rejected repair is reported as rejected and adds nothing to the workbook", () => {
    const out = repairExport(m21, rejectRepair(emptyLog, "A!V44", T));
    expect(out.sheets[0]!.notes).toEqual({});
    expect(out.sheets[0]!.sheet).toBe(m21.sheets[0]!.sheet);
    expect(out.report.repairs?.items[0]).toMatchObject({ state: "rejected", decidedAt: T });
  });

  it("no decision: nothing added", () => {
    expect(repairExport(m21, emptyLog).report).toEqual({});
  });
});

describe("the repair action keeps one log per file", () => {
  const opened = (): AppState => {
    const s = appReducer(initialState, { type: "summoned", batchId: 1, entries: [{ name: "m21tab.wk3", path: "m21tab.wk3", size: 1 }], skipped: [] });
    return appReducer(s, { type: "raised", batchId: 1, id: 0, file: m21 });
  };

  it("approve, approve again (ignored), undo, reject", () => {
    let s = opened();
    const act = (action: "approve" | "reject" | "undo", at: string) => (s = appReducer(s, { type: "repair", sheet: 0, cell: "V44", action, at }));
    act("approve", "t1");
    act("approve", "t2");
    act("undo", "t3");
    act("undo", "t4");
    act("reject", "t5");
    expect(s.repairs[0]!.events.map((e) => [e.action, e.at])).toEqual([
      ["approve", "t1"],
      ["undo", "t3"],
      ["reject", "t5"],
    ]);
  });

  it("a cell without a proposal records nothing, and a new summon starts empty", () => {
    const s = appReducer(opened(), { type: "repair", sheet: 0, cell: "T44", action: "approve", at: "t1" });
    expect(s.repairs[0]).toBeUndefined();
    const again = appReducer(appReducer(opened(), { type: "repair", sheet: 0, cell: "V44", action: "approve", at: "t1" }), {
      type: "summoned",
      batchId: 2,
      entries: [],
      skipped: [],
    });
    expect(again.repairs).toEqual({});
  });
});
