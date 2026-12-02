// What-if for typed totals (what-if-typed-totals spec): the sum a typed total stands in for, with one figure
// changed. Pure arithmetic over stored cells; it reads the sheet and never writes it, and the typed number
// never moves. The numbers are added here, by the engine, never by a model.
import { getCell, parseA1, type Sheet } from "../parser/index.ts";
import { figure, type HardTotalFinding } from "./hard-totals.ts";
import { withinTolerance } from "./tolerance.ts";

export type WhatIfFigure = { address: string; value: number; label?: string };
export type WhatIfEdit = { address: string; value: number };
export type WhatIfRun = {
  /** The figures added in order, with the edited one replaced. */
  sum: number;
  /** The typed number, as stored. It does not follow. */
  typed: number;
  /** typed minus sum. */
  difference: number;
  agrees: boolean;
  /** An edit that names a listed figure and differs from its stored value. */
  changed: boolean;
};

/** The first label on the figure's row (column axis) or column (row axis), if any. */
function labelFor(sheet: Sheet, axis: HardTotalFinding["axis"], col: number, row: number): string | undefined {
  const upTo = axis === "column" ? col : row;
  for (let i = 0; i < upTo; i++) {
    const c = axis === "column" ? getCell(sheet, i, row) : getCell(sheet, col, i);
    if (c?.kind === "label" && c.text.trim() !== "") return c.text.trim();
  }
  return undefined;
}

/** The numeric cells of a finding's range ("F15:F17, F22") in range order, as `findHardTotals` added them. */
export function whatIfFigures(sheet: Sheet, finding: Pick<HardTotalFinding, "range" | "axis">): WhatIfFigure[] {
  const out: WhatIfFigure[] = [];
  for (const part of finding.range.split(",")) {
    const [a, b = a] = part.trim().split(":");
    const from = parseA1(a ?? "");
    const to = parseA1(b ?? "");
    if (!from || !to) continue;
    for (let row = Math.min(from.row, to.row); row <= Math.max(from.row, to.row); row++) {
      for (let col = Math.min(from.col, to.col); col <= Math.max(from.col, to.col); col++) {
        const cell = getCell(sheet, col, row);
        const value = cell === undefined ? null : figure(cell);
        if (cell === undefined || value === null) continue;
        const label = labelFor(sheet, finding.axis, col, row);
        const address = `${columnName(col)}${row + 1}`;
        out.push(label === undefined ? { address, value } : { address, value, label });
      }
    }
  }
  return out;
}

function columnName(col: number): string {
  let name = "";
  for (let c = col + 1; c > 0; c = Math.floor((c - 1) / 26)) name = String.fromCharCode(65 + ((c - 1) % 26)) + name;
  return name;
}

/** Adds the figures with the edit applied. An unknown address, a non-finite value or null is no edit. */
export function whatIf(figures: readonly WhatIfFigure[], typed: number, edit: WhatIfEdit | null): WhatIfRun {
  const hit = edit !== null && Number.isFinite(edit.value) ? figures.find((f) => f.address === edit.address) : undefined;
  let sum = 0;
  for (const f of figures) sum += hit !== undefined && f === hit ? edit!.value : f.value;
  return {
    sum,
    typed,
    difference: typed - sum,
    agrees: withinTolerance(typed, sum),
    changed: hit !== undefined && edit!.value !== hit.value,
  };
}
