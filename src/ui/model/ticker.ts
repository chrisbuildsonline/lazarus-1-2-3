// Magic UI's NumberTicker as a pure function: the figure shown t ms into a count from `from` to `to`,
// eased out and held to tenths, so it never passes the target and ends on it exactly.
export const TICK_MS = 900;

export function tickAt(from: number, to: number, t: number, ms = TICK_MS): number {
  if (t >= ms) return to;
  const p = Math.max(0, t) / ms;
  const eased = 1 - (1 - p) ** 3;
  const v = Math.floor((from + (to - from) * eased) * 10) / 10;
  return Math.min(Math.max(v, Math.min(from, to)), Math.max(from, to));
}
