import { describe, expect, it } from "vitest";
import type { Expr, Ref } from "../../../src/formula/index.ts";
import { buildWorkbookGraph, naturalOrder, nodeKey, precedents, type Precedents } from "../../../src/verify/graph.ts";
import { evaluate, type CellRead, type EvalContext } from "../../../src/verify/evaluate.ts";

const r = (col: number, row: number, sheet?: number): Ref => ({ col, row, colAbs: false, rowAbs: false, ...(sheet === undefined ? {} : { sheet }) });
const ref = (col: number, row: number, sheet?: number): Expr => ({ type: "ref", ref: r(col, row, sheet) });
const range = (a: Ref, b: Ref): Expr => ({ type: "range", from: a, to: b });
const sum = (...args: Expr[]): Expr => ({ type: "call", name: "SUM", args });

describe("precedents carry the sheet", () => {
  it("keeps the sheet of a reference and a range, and tells the same cell on two sheets apart", () => {
    const p = precedents({ type: "binary", op: "add", left: ref(0, 0, 1), right: { type: "binary", op: "add", left: ref(0, 0), right: sum(range(r(0, 0, 2), r(1, 1, 2))) } });
    expect(p.refs).toEqual([{ col: 0, row: 0 }, { col: 0, row: 0, sheet: 1 }]);
    expect(p.ranges).toEqual([{ from: { col: 0, row: 0, sheet: 2 }, to: { col: 1, row: 1, sheet: 2 } }]);
  });
  it("leaves a tree with no sheet exactly as before (no sheet key)", () => {
    expect(JSON.stringify(precedents(ref(3, 4)))).toBe('{"refs":[{"col":3,"row":4}],"ranges":[]}');
  });
});

describe("buildWorkbookGraph", () => {
  const empty: Precedents = { refs: [], ranges: [] };
  it("links a formula to a formula on another sheet and orders the precedent first", () => {
    const sheets = new Map<number, Map<number, Precedents>>([
      [0, new Map([[nodeKey(0, 0, 0), { refs: [{ col: 0, row: 0, sheet: 1 }], ranges: [] }]])],
      [1, new Map([[nodeKey(1, 0, 0), empty]])],
    ]);
    const graph = buildWorkbookGraph(sheets);
    expect(graph.get(nodeKey(0, 0, 0))).toEqual([nodeKey(1, 0, 0)]);
    expect(naturalOrder(graph).map((c) => c.members)).toEqual([[nodeKey(1, 0, 0)], [nodeKey(0, 0, 0)]]);
  });
  it("links through a range on another sheet", () => {
    const sheets = new Map<number, Map<number, Precedents>>([
      [0, new Map([[nodeKey(0, 0, 0), { refs: [], ranges: [{ from: { col: 0, row: 0, sheet: 1 }, to: { col: 0, row: 5, sheet: 1 } }] }]])],
      [1, new Map([[nodeKey(1, 0, 3), empty]])],
    ]);
    expect(buildWorkbookGraph(sheets).get(nodeKey(0, 0, 0))).toEqual([nodeKey(1, 0, 3)]);
  });
  it("finds a cycle that passes through two sheets", () => {
    const sheets = new Map<number, Map<number, Precedents>>([
      [0, new Map([[nodeKey(0, 0, 0), { refs: [{ col: 0, row: 0, sheet: 1 }], ranges: [] }]])],
      [1, new Map([[nodeKey(1, 0, 0), { refs: [{ col: 0, row: 0, sheet: 0 }], ranges: [] }]])],
    ]);
    const order = naturalOrder(buildWorkbookGraph(sheets));
    expect(order).toHaveLength(1);
    expect(order[0]).toMatchObject({ cycle: true, members: [nodeKey(0, 0, 0), nodeKey(1, 0, 0)] });
  });
  it("does not link the same address on two different sheets", () => {
    const sheets = new Map<number, Map<number, Precedents>>([
      [0, new Map([[nodeKey(0, 1, 0), { refs: [{ col: 0, row: 0 }], ranges: [] }]])],
      [1, new Map([[nodeKey(1, 0, 0), empty]])],
    ]);
    expect(buildWorkbookGraph(sheets).get(nodeKey(0, 1, 0))).toEqual([]);
  });
});

describe("evaluate reads the sheet of a reference", () => {
  const ctx: EvalContext = {
    read: (col, row, sheet) => (sheet === 1 ? ({ t: "number", v: 100 + col + row } satisfies CellRead) : { t: "number", v: col + row }),
    *rangeItems(from, _to, sheet) {
      yield { col: from.col, row: from.row, read: { t: "number", v: sheet === 1 ? 1000 : 1 } };
    },
  };
  it("a reference on sheet 1 reads sheet 1, one without a sheet reads the own sheet", () => {
    expect(evaluate(ref(2, 3, 1), ctx)).toEqual({ ok: true, v: { t: "num", v: 105 } });
    expect(evaluate(ref(2, 3), ctx)).toEqual({ ok: true, v: { t: "num", v: 5 } });
  });
  it("a range on sheet 1 reads sheet 1", () => {
    expect(evaluate(sum(range(r(0, 0, 1), r(0, 2, 1))), ctx)).toEqual({ ok: true, v: { t: "num", v: 1000 } });
  });
});
