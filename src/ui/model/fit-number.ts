// A number at a fixed width, as 1-2-3 General format showed it: used by the boot screen and the grid.

/**
 * A number as a 1-2-3 screen showed it in a column `width` characters wide (9 wide, less the gap and the sign): the shortest form that
 * fits, fewer digits before it is cut (General format). Only the screen is rounded; the sheet and the
 * checks use the stored double.
 */
export function fitNumber(n: number, width = 7): string {
  const plain = String(n);
  if (plain.length <= width) return plain;
  if (Math.abs(n) >= 1) {
    for (let p = width; p >= 1; p--) {
      const t = n.toExponential(p - 1).replace("e+", "E");
      if (t.length <= width) return t;
    }
  }
  for (let p = width; p >= 1; p--) {
    const t = String(Number(n.toPrecision(p)));
    if (t.length <= width) return t;
  }
  return n.toExponential(0);
}
