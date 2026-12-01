// The dead cell (dead-cell spec): the first mismatched formula cell whose formula reads an empty cell,
// and those empty cells. The boot and the grid draw each of them as a ghost. Pure; it reads the
// engine's CellResult only and decides nothing about a value.
import { parseA1 } from "../../parser/index.ts";
import type { CellResult } from "../../verify/index.ts";

export type DeadInput = { address: string; col: number; row: number };
export type DeadCell = { cell: string; col: number; row: number; inputs: DeadInput[] };

/** The most dead inputs shown. */
export const MAX_DEAD_INPUTS = 3;

/** The first mismatched result, when it has an empty input; else null (as `findingLine` looks at the same cell). */
export function deadCell(results: readonly CellResult[]): DeadCell | null {
  const r = results.find((c) => c.status === "mismatched");
  if (!r) return null;
  const inputs = (r.inputs ?? []).flatMap((i): DeadInput[] => {
    const at = i.kind === "empty" ? parseA1(i.address) : null;
    return at ? [{ address: i.address, col: at.col, row: at.row }] : [];
  });
  return inputs.length === 0 ? null : { cell: r.address, col: r.col, row: r.row, inputs: inputs.slice(0, MAX_DEAD_INPUTS) };
}
