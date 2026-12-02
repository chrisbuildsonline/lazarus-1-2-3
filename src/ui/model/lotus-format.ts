// Lotus 1-2-3 cell formats (fix round 6). The first byte of a WK1 cell record is its format (WSFF
// Appendix A, Table 8, design/refs/lotus/WSFF3-mettalogic.TXT): bit 7 protection, bits 4-6 the type
// (0 fixed, 1 scientific, 2 currency, 3 percent, 4 comma, 7 special), bits 0-3 the decimal places.
// Presentation only: the stored value is never changed, and the cell's label and the drawer keep every digit.

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function grouped(v: number, d: number): string {
  const [int, frac] = Math.abs(v).toFixed(d).split(".");
  return frac === undefined ? group(int!) : `${group(int!)}.${frac}`;
}

/** The text 1-2-3 showed for `value` in format `fmt`, or null for general, default, +/- and the dates. */
export function lotusFormat(value: number, fmt: number): string | null {
  if (!Number.isFinite(value)) return null;
  const type = (fmt >> 4) & 7;
  const d = fmt & 15;
  switch (type) {
    case 0:
      return value.toFixed(d);
    case 1: {
      const [m, e] = value.toExponential(d).split("e");
      const n = Number(e);
      return `${m}E${n < 0 ? "-" : "+"}${String(Math.abs(n)).padStart(2, "0")}`;
    }
    case 2:
      return value < 0 ? `($${grouped(value, d)})` : `$${grouped(value, d)}`;
    case 3:
      return `${(value * 100).toFixed(d)}%`;
    case 4:
      return value < 0 ? `(${grouped(value, d)})` : grouped(value, d);
    default:
      return null;
  }
}
